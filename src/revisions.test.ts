import { deepStrictEqual, ok, strictEqual, throws } from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  isParserError,
  type ParseOptions,
  type ParserError,
  parseMediaCondition,
  parseMediaFeature,
  parseMediaQuery,
  parseMediaQueryList,
  REVISIONS,
} from "./index.ts";

const MQ3 = "mq3@2012-06-19" as const;
const MQ3_PROPOSED_PC1 = "mq3@2022-04-05" as const;
const MQ3_PC1 = "mq3@2024-05-21" as const;
const MQ4_FPWD = "mq4@2014-06-05" as const;
const MQ4_NO_TOP_LEVEL_OR = "mq4@2016-01-26" as const;
const MQ4_NEGATIVE_RANGES = "mq4@2017-09-05" as const;
const MQ4_RATIOS_AND_BARE_VALUES = "mq4@2020-07-21" as const;
const MQ4_EMPTY_FUNCTIONS = "mq4@2021-12-25" as const;
const MQ4_LAYER = "mq4@2026-02-19" as const;
const MQ5_LAYER = "mq5@2026-02-19" as const;

const expectValid = <T>(result: T | ParserError): T => {
  if (isParserError(result)) {
    throw new Error(`Expected a valid parse, received ${JSON.stringify(result)}`);
  }
  return result;
};

const expectError = (result: unknown, errid: ParserError["_errid"]): ParserError => {
  ok(isParserError(result), `Expected a ParserError, received ${JSON.stringify(result)}`);
  strictEqual(result._errid, errid);
  return result;
};

const expectErrorSlice = (
  input: string,
  result: unknown,
  errid: ParserError["_errid"],
  expectedSlice: string,
): void => {
  const error = expectError(result, errid);
  strictEqual(input.slice(error.start, error.end + 1), expectedSlice);
};

const fingerprint = (inputs: string[], parse: (input: string) => unknown): string => {
  const hash = createHash("sha256");
  for (const input of inputs) {
    hash.update(JSON.stringify(input));
    hash.update("\0");
    hash.update(JSON.stringify(parse(input)));
    hash.update("\0");
  }
  return hash.digest("hex");
};

test("REVISIONS is ordered oldest to newest", () => {
  deepStrictEqual(REVISIONS, [
    "mq3@2012-06-19",
    "mq4@2014-06-05",
    "mq4@2016-01-26",
    "mq4@2017-09-05",
    "mq4@2020-07-21",
    "mq4@2021-12-25",
    "mq3@2022-04-05",
    "mq3@2024-05-21",
    "mq4@2026-02-19",
    "mq5@2026-02-19",
  ]);
});

test("all parse functions accept revisions and report construct-level errors", () => {
  const input = "(width > 100px)";
  expectErrorSlice(
    input,
    parseMediaQueryList(input, { revision: MQ3 }),
    "INVALID_QUERY",
    "width > 100px",
  );
  expectErrorSlice(
    input,
    parseMediaQuery(input, { revision: MQ3 }),
    "INVALID_QUERY",
    "width > 100px",
  );
  expectErrorSlice(
    input,
    parseMediaCondition(input, { revision: MQ3 }),
    "INVALID_CONDITION",
    "width > 100px",
  );
  expectErrorSlice(
    input,
    parseMediaFeature(input, { revision: MQ3 }),
    "INVALID_FEATURE",
    "width > 100px",
  );

  expectValid(parseMediaQueryList(input, { revision: MQ4_FPWD }));
  expectValid(parseMediaQuery(input, { revision: MQ4_FPWD }));
  expectValid(parseMediaCondition(input, { revision: MQ4_FPWD }));
  const feature = expectValid(parseMediaFeature(input, { revision: MQ4_FPWD }));
  strictEqual(feature.context, "range");
});

test("unknown revision keys throw at runtime for every parse function", () => {
  const parsers = [parseMediaQueryList, parseMediaQuery, parseMediaCondition, parseMediaFeature];
  for (const revision of ["mq4@1999-01-01", "toString", "__proto__"]) {
    const options = { revision } as unknown as ParseOptions;
    for (const parse of parsers) {
      throws(() => parse("screen", options), /Unknown revision/);
    }
  }
});

test("MQ3 supports prefixes, flat features, and pre-PC1 unknown media types", () => {
  for (const revision of [MQ3, MQ3_PROPOSED_PC1]) {
    expectValid(parseMediaQuery("not screen", { revision }));
    expectValid(parseMediaQuery("only screen", { revision }));
    expectValid(parseMediaQuery("screen and (min-width: 5px)", { revision }));
    expectValid(parseMediaQuery("not screen and (color)", { revision }));
    expectError(parseMediaQuery("screen and (width > 100px)", { revision }), "INVALID_QUERY");
    expectError(parseMediaQuery("not screen and (width > 100px)", { revision }), "INVALID_QUERY");
    expectValid(parseMediaQuery("(foo)", { revision }));
    expectValid(parseMediaQuery("(min-height: -100px)", { revision }));
    expectValid(parseMediaFeature("(aspect-ratio: 16/9)", { revision }));
    expectError(parseMediaFeature("(aspect-ratio: 1.5/2)", { revision }), "INVALID_FEATURE");
    expectValid(parseMediaQuery("and", { revision }));
    expectValid(parseMediaQuery("or", { revision }));
    expectValid(parseMediaQuery("layer and (color)", { revision }));
    expectError(parseMediaQuery("((a) or (b))", { revision }), "INVALID_QUERY");
    expectError(parseMediaQuery("(a) or (b)", { revision }), "INVALID_QUERY");
    expectError(parseMediaQuery("(foo())", { revision }), "INVALID_QUERY");
    expectError(parseMediaQuery("not (color)", { revision }), "INVALID_QUERY");
  }
});

test("MQ3 PC1 is normative in 2024 while PC2 remains ungated", () => {
  for (const keyword of ["and", "or", "not", "only"]) {
    expectErrorSlice(
      keyword,
      parseMediaQuery(keyword, { revision: MQ3_PC1 }),
      "INVALID_QUERY",
      keyword,
    );
  }
  expectValid(parseMediaQuery("not screen", { revision: MQ3_PC1 }));
  expectValid(parseMediaQuery("only screen", { revision: MQ3_PC1 }));
  expectValid(parseMediaQuery("layer and (color)", { revision: MQ3_PC1 }));
});

test("MQ4 2014 allows top-level or after a media type; 2016 rejects it", () => {
  const input = "screen and (a) or (b)";
  expectValid(parseMediaQuery(input, { revision: MQ4_FPWD }));
  expectError(parseMediaQuery(input, { revision: MQ4_NO_TOP_LEVEL_OR }), "INVALID_QUERY");
  expectError(
    parseMediaQuery("not screen and (a) or (b)", { revision: MQ4_NO_TOP_LEVEL_OR }),
    "INVALID_QUERY",
  );
  expectValid(parseMediaCondition("(a) or (b)", { revision: MQ4_NO_TOP_LEVEL_OR }));
});

test("negative range values are gated to 2017", () => {
  const input = "(width < -5px)";
  expectErrorSlice(input, parseMediaQuery(input, { revision: MQ4_FPWD }), "INVALID_QUERY", "-5px");
  expectValid(parseMediaQuery(input, { revision: MQ4_NEGATIVE_RANGES }));
  expectValid(parseMediaQuery("(min-height: -100px)", { revision: MQ4_FPWD }));
  expectErrorSlice(
    "(-5px < width < 100px)",
    parseMediaQuery("(-5px < width < 100px)", { revision: MQ4_FPWD }),
    "INVALID_QUERY",
    "-5px",
  );
  expectErrorSlice(
    "(0px < width < -5px)",
    parseMediaQuery("(0px < width < -5px)", { revision: MQ4_FPWD }),
    "INVALID_QUERY",
    "-5px",
  );
  expectValid(parseMediaQuery("(-5px < width < 100px)", { revision: MQ4_NEGATIVE_RANGES }));
  expectValid(parseMediaQuery("(0px < width < -5px)", { revision: MQ4_NEGATIVE_RANGES }));
});

test("speculative feature matches do not trigger revision gates", () => {
  expectValid(parseMediaQuery("(-5px)", { revision: MQ4_FPWD }));
  expectValid(parseMediaQuery("(1.5/2)", { revision: MQ4_FPWD }));

  const unclosedRange = expectValid(
    parseMediaQueryList("screen, (width > 100px", { revision: MQ3 }),
  );
  strictEqual(unclosedRange.nodes[1], undefined);
  const unclosedRatio = expectValid(
    parseMediaQueryList("screen, (aspect-ratio: 1.5/2", { revision: MQ4_FPWD }),
  );
  strictEqual(unclosedRatio.nodes[1], undefined);
});

test("bare feature values are rejected from 2020", () => {
  const input = "(width 500px)";
  expectValid(parseMediaQuery(input, { revision: MQ4_NEGATIVE_RANGES }));
  expectErrorSlice(
    input,
    parseMediaQuery(input, { revision: MQ4_RATIOS_AND_BARE_VALUES }),
    "INVALID_QUERY",
    "width 500px",
  );
  expectError(
    parseMediaQuery("(width foo)", { revision: MQ4_RATIOS_AND_BARE_VALUES }),
    "INVALID_QUERY",
  );
  expectError(
    parseMediaQuery("(width 500)", { revision: MQ4_RATIOS_AND_BARE_VALUES }),
    "INVALID_QUERY",
  );
  for (const bareRatio of ["(width 1/2)", "(width 1.5/2)"]) {
    expectValid(parseMediaQuery(bareRatio, { revision: MQ4_NEGATIVE_RANGES }));
    expectErrorSlice(
      bareRatio,
      parseMediaQuery(bareRatio, { revision: MQ4_RATIOS_AND_BARE_VALUES }),
      "INVALID_QUERY",
      bareRatio.slice(1, -1),
    );
  }
});

test("decimal ratios are gated to 2020 and optional denominators parse", () => {
  const input = "(aspect-ratio: 1.5/2)";
  expectErrorSlice(
    input,
    parseMediaFeature(input, { revision: MQ4_NEGATIVE_RANGES }),
    "INVALID_FEATURE",
    "1.5/2",
  );
  expectError(
    parseMediaFeature("(aspect-ratio: 1/2.5)", { revision: MQ4_NEGATIVE_RANGES }),
    "INVALID_FEATURE",
  );
  expectValid(parseMediaFeature("(aspect-ratio: 16/9)", { revision: MQ4_FPWD }));
  expectErrorSlice(
    "(1.5/2 < aspect-ratio)",
    parseMediaQuery("(1.5/2 < aspect-ratio)", { revision: MQ4_FPWD }),
    "INVALID_QUERY",
    "1.5/2",
  );
  expectValid(parseMediaQuery("(1.5/2 < aspect-ratio)", { revision: MQ4_RATIOS_AND_BARE_VALUES }));
  expectValid(parseMediaQuery("(1/2 < aspect-ratio < 2/1)", { revision: MQ4_FPWD }));
  const feature = expectValid(parseMediaFeature(input, { revision: MQ4_RATIOS_AND_BARE_VALUES }));
  strictEqual(feature.context, "value");
  if (feature.context === "value") {
    strictEqual(feature.value._t, "ratio");
    if (feature.value._t === "ratio") {
      strictEqual(feature.value.left, 1.5);
      strictEqual(feature.value.right, 2);
    }
  }
  expectValid(parseMediaFeature("(aspect-ratio: 1.5)", { revision: MQ4_RATIOS_AND_BARE_VALUES }));
});

test("empty functions are gated to 2021", () => {
  const input = "(foo())";
  expectErrorSlice(
    input,
    parseMediaQuery(input, { revision: MQ4_RATIOS_AND_BARE_VALUES }),
    "INVALID_QUERY",
    "foo()",
  );
  expectValid(parseMediaQuery(input, { revision: MQ4_EMPTY_FUNCTIONS }));
  expectError(parseMediaQuery("foo()", { revision: MQ4_RATIOS_AND_BARE_VALUES }), "INVALID_QUERY");
  expectValid(parseMediaQuery("foo()", { revision: MQ4_EMPTY_FUNCTIONS }));
});

test("layer is an unknown media type until the 2026 MQ4 and MQ5 revisions", () => {
  const input = "layer and (color)";
  expectValid(parseMediaQuery(input, { revision: MQ4_EMPTY_FUNCTIONS }));
  expectErrorSlice(
    input,
    parseMediaQuery(input, { revision: MQ4_LAYER }),
    "INVALID_QUERY",
    "layer",
  );
  expectErrorSlice(
    input,
    parseMediaQuery(input, { revision: MQ5_LAYER }),
    "INVALID_QUERY",
    "layer",
  );
});

test("dated modern grammars enforce combinator whitespace and reserved media types", () => {
  expectError(parseMediaQuery("(hover)and (color)", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectValid(parseMediaQuery("(hover)and (color)", { revision: MQ3 }));
  expectError(parseMediaQuery("(a)or (b)", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectError(parseMediaQuery("not(color)", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectError(parseMediaQuery("only(screen)", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectError(parseMediaQuery("not/**/(color)", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectError(parseMediaQuery("not/**/screen", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectError(parseMediaQuery("screen/**/and (color)", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectError(parseMediaQuery("screen and/**/(color)", { revision: MQ4_FPWD }), "INVALID_QUERY");
  expectError(
    parseMediaQuery("not screen/**/and (color)", { revision: MQ4_FPWD }),
    "INVALID_QUERY",
  );
  expectValid(parseMediaQuery("not (color)", { revision: MQ4_FPWD }));
  for (const keyword of ["and", "or", "not", "only"]) {
    expectError(parseMediaQuery(keyword, { revision: MQ4_FPWD }), "INVALID_QUERY");
  }
});

test("revision-gated list children fail the whole result", () => {
  const rangeInput = "screen, (width > 100px)";
  expectErrorSlice(
    rangeInput,
    parseMediaQueryList(rangeInput, { revision: MQ3 }),
    "INVALID_QUERY",
    "width > 100px",
  );
  const modern = expectValid(parseMediaQueryList(rangeInput, { revision: MQ4_FPWD }));
  strictEqual(modern.nodes[1]?._t, "query");

  const reservedInput = "screen, and";
  expectValid(parseMediaQueryList(reservedInput, { revision: MQ3_PROPOSED_PC1 }));
  expectErrorSlice(
    reservedInput,
    parseMediaQueryList(reservedInput, { revision: MQ3_PC1 }),
    "INVALID_QUERY",
    "and",
  );
});

test("reservation probes preserve independent revision errors", () => {
  const rangeInput = "and and (width > 100px)";
  expectErrorSlice(
    rangeInput,
    parseMediaQueryList(rangeInput, { revision: MQ3_PROPOSED_PC1 }),
    "INVALID_QUERY",
    "width > 100px",
  );
  expectErrorSlice(
    rangeInput,
    parseMediaQueryList(rangeInput, { revision: MQ3_PC1 }),
    "INVALID_QUERY",
    "width > 100px",
  );

  const whitespaceInput = "and/**/and (color)";
  expectValid(parseMediaQueryList(whitespaceInput, { revision: MQ3_PROPOSED_PC1 }));
  expectError(parseMediaQueryList(whitespaceInput, { revision: MQ4_FPWD }), "INVALID_QUERY");
});

test("malformed queries keep ordinary recovery at every revision", () => {
  const inputs = [
    "print and (a) or",
    "print and",
    "not print and (a) or",
    "not print and",
    "only (color)",
    "layer and",
  ];
  for (const revision of REVISIONS) {
    for (const input of inputs) {
      const result = expectValid(parseMediaQueryList(input, { revision }));
      strictEqual(result.nodes[0], undefined, `${input} at ${revision}`);
    }
  }
});

test("feature names, value idents, empty lists, and recovery are revision-independent", () => {
  for (const revision of REVISIONS) {
    expectValid(parseMediaQuery("(my-range: 100)", { revision }));
    expectValid(parseMediaQuery("(orientation: square)", { revision }));
    expectValid(parseMediaQueryList("", { revision }));

    const recovered = expectValid(parseMediaQueryList("screen, (unclosed", { revision }));
    strictEqual(recovered.nodes.length, 2);
    strictEqual(recovered.nodes[0]?._t, "query");
    strictEqual(recovered.nodes[1], undefined);

    expectError(parseMediaQueryList('"unterminated', { revision }), "INVALID_STRING");
    expectError(parseMediaQueryList("screen;", { revision }), "NO_SEMICOLON");
  }
});

test("all parse functions preserve default and latest behavior", () => {
  const parsers = [parseMediaQueryList, parseMediaQuery, parseMediaCondition, parseMediaFeature];
  const inputs = [
    "(hover)and (color)",
    "(width 500px)",
    "(foo())",
    "not(color)",
    "screen and (a) or (b)",
    "layer and (color)",
    "screen, (unclosed",
  ];
  for (const parse of parsers) {
    for (const input of inputs) {
      const expected = parse(input);
      deepStrictEqual(parse(input, {}), expected);
      deepStrictEqual(parse(input, { revision: "latest" }), expected);
    }
  }
});

test("MQ4 and MQ5 dated grammars are identical", () => {
  const parsers = [parseMediaQueryList, parseMediaQuery, parseMediaCondition, parseMediaFeature];
  const inputs = [
    "(width > 100px)",
    "(width < -5px)",
    "(aspect-ratio: 1.5/2)",
    "(width 1/2)",
    "(foo())",
    "(hover)and (color)",
    "layer and (color)",
    "and",
    "screen, (unclosed",
  ];
  for (const parse of parsers) {
    for (const input of inputs) {
      deepStrictEqual(parse(input, { revision: MQ4_LAYER }), parse(input, { revision: MQ5_LAYER }));
    }
  }
});

test("default, empty-options, and latest parsing match the v3.1.2 corpus fingerprint", () => {
  const inputs = JSON.parse(
    readFileSync(join(process.cwd(), "src/__fixtures__/raw.json"), "utf8"),
  ) as string[];
  const expected = "a689dfabf2f9df5a2770e174084b1933d789d9a2ce6afcb0e3db75ecd751d870";
  strictEqual(
    fingerprint(inputs, (input) => parseMediaQueryList(input)),
    expected,
  );
  strictEqual(
    fingerprint(inputs, (input) => parseMediaQueryList(input, {})),
    expected,
  );
  strictEqual(
    fingerprint(inputs, (input) => parseMediaQueryList(input, { revision: "latest" })),
    expected,
  );
});
