import { deepStrictEqual } from "node:assert/strict";
import { test } from "node:test";
import {
  type ConditionNode,
  type FeatureNode,
  isParserError,
  type ParserError,
  parseMediaCondition,
  parseMediaFeature,
  parseMediaQuery,
  parseMediaQueryList,
  type QueryListNode,
  type QueryNode,
  stringify,
  type ValueNode,
} from "./index.ts";

const s = (
  ast: QueryListNode | QueryNode | ConditionNode | FeatureNode | ValueNode | ParserError,
): string | false => {
  return isParserError(ast) ? false : stringify(ast);
};

test("parseMediaQueryList", () => {
  deepStrictEqual(s(parseMediaQueryList("[a, b], {c, d}")), false);
  deepStrictEqual(
    s(parseMediaQuery("screen\0 and (max-width:599px)")),
    "screen� and (max-width: 599px)",
  );
  deepStrictEqual(s(parseMediaQuery("screen\\0 and (max-width:599px)")), false);
  deepStrictEqual(
    s(parseMediaQueryList("(((((hover)) and (((color ) ) )  )))")),
    "(((((hover)) and (((color))))))",
  );
  deepStrictEqual(
    s(
      parseMediaQueryList(
        "not screen /* :D */ and ((not ((min-width: 1000px) and (orientation: landscape))) or (color))",
      ),
    ),
    "not screen and ((not ((min-width: 1000px) and (orientation: landscape))) or (color))",
  );
  deepStrictEqual(s(parseMediaQueryList("invalid (color-index <= 128)")), "not all");
  deepStrictEqual(
    s(parseMediaQueryList("not print and (110px <= width <= 220px)")),
    "not print and (110px <= width <= 220px)",
  );
  deepStrictEqual(
    s(parseMediaQueryList("not ((min-width: 100px) and (max-width: 200px))")),
    "not ((min-width: 100px) and (max-width: 200px))",
  );
  deepStrictEqual(
    s(parseMediaQueryList("not (min-width: 100px) and (max-width: 200px)")),
    "not all",
  );
  deepStrictEqual(s(parseMediaQueryList("not tty")), "not tty");
  deepStrictEqual(s(parseMediaQueryList("layer")), "not all");
  deepStrictEqual(s(parseMediaQueryList("not layer")), "not all");
  deepStrictEqual(s(parseMediaQueryList("screen, layer")), "screen, not all");
  deepStrictEqual(s(parseMediaQueryList("(min-height: -100px)")), "(min-height: -100px)");
});

test("parseMediaQuery", () => {
  deepStrictEqual(s(parseMediaQuery("layer")), false);
  deepStrictEqual(s(parseMediaQuery("only layer")), false);
  deepStrictEqual(
    s(parseMediaQuery("((monochrome) and (100px < width > 200px))")),
    "((monochrome) and (general enclosed))",
  );
  deepStrictEqual(s(parseMediaQuery("( width < 10px )")), "(width < 10px)");
  deepStrictEqual(
    s(parseMediaQuery("vr and (orientation: landscape)")),
    "vr and (orientation: landscape)",
  );
  deepStrictEqual(s(parseMediaQuery("vr and '\n")), false);
});

test("parseMediaCondition", () => {
  deepStrictEqual(s(parseMediaCondition("((hover) and (color))")), "((hover) and (color))");
  deepStrictEqual(s(parseMediaCondition("(width: 100px) not (monochrome)")), false);
  deepStrictEqual(s(parseMediaCondition("vr and '\n")), false);
});

test("parseMediaFeature", () => {
  deepStrictEqual(s(parseMediaFeature("(hover)")), "(hover)");
  deepStrictEqual(s(parseMediaFeature("(1px < 0)")), false);
  deepStrictEqual(s(parseMediaFeature("vr and '\n")), false);
  deepStrictEqual(s(parseMediaFeature("vr")), false);
  deepStrictEqual(s(parseMediaFeature("(vr")), false);
});

test("stringify", () => {
  deepStrictEqual(s(parseMediaQueryList("(hover)and (color)")), "(hover) and (color)");
  deepStrictEqual(s(parseMediaQueryList("( width < 10px )")), "(width < 10px)");
  deepStrictEqual(s(parseMediaQuery("( width < 10px )")), "(width < 10px)");
  deepStrictEqual(s(parseMediaCondition("( width < 10px )")), "(width < 10px)");
  deepStrictEqual(s(parseMediaFeature("( width < 10px )")), "(width < 10px)");
  deepStrictEqual(s({ _t: "number", value: 1, flag: "integer", start: 0, end: 0 }), "1");
  deepStrictEqual(s({ _t: "dimension", value: 2, unit: "px", start: 0, end: 0 }), "2px");
  deepStrictEqual(s({ _t: "ratio", left: 3, right: 4, start: 0, end: 0 }), "3/4");
  deepStrictEqual(s({ _t: "ident", value: "five", start: 0, end: 0 }), "five");
});

test("coverage", () => {
  deepStrictEqual(s(parseMediaQuery(`\\\n`)), false);
  deepStrictEqual(
    s(parseMediaQueryList("(((((hover))and\n(((color))))))")),
    "(((((hover)) and (((color))))))",
  );
  deepStrictEqual(s(parseMediaQueryList("[,], {")), false);
  deepStrictEqual(s(parseMediaQuery("not ( width <  )")), "not (general enclosed)");
  deepStrictEqual(s(parseMediaQuery("only #")), false);
  deepStrictEqual(
    s(parseMediaQuery("((orientation) and (width < 100px) or (monochrome))")),
    "(general enclosed)",
  );
  deepStrictEqual(s(parseMediaQuery("(width > 100px)")), "(width > 100px)");
  deepStrictEqual(s(parseMediaQuery("(100px > width)")), "(width < 100px)");
  deepStrictEqual(s(parseMediaQuery("(width >= 100px)")), "(width >= 100px)");
  deepStrictEqual(s(parseMediaQuery("(100px >= width)")), "(width <= 100px)");
  deepStrictEqual(s(parseMediaQuery("(200px > width > 100px)")), "(100px < width < 200px)");
  deepStrictEqual(s(parseMediaQuery("(50px < width <= 100px)")), "(50px < width <= 100px)");
  deepStrictEqual(s(parseMediaQuery("(100px <= width < 200px)")), "(100px <= width < 200px)");
  deepStrictEqual(s(parseMediaCondition("width: 100px")), false);
  // a hash is not a valid feature value, so this is a general-enclosed instead
  deepStrictEqual(s(parseMediaQuery("(boaty: #mcboatface)")), "(general enclosed)");
  deepStrictEqual(s(parseMediaFeature("")), false);
  deepStrictEqual(s(parseMediaQuery("\u0000")), "�");
  deepStrictEqual(
    s(parseMediaQuery("(\r\n  max-width:\r\n    1000px\r\n)")),
    "(max-width: 1000px)",
  );
  deepStrictEqual(s(parseMediaQuery("(\r  max-width:\r    1000px\r)")), "(max-width: 1000px)");
  deepStrictEqual(s(parseMediaQuery("\u000C")), false);
  deepStrictEqual(s(parseMediaQuery("(£: true)")), "(£: true)");
  deepStrictEqual(s(parseMediaQuery("(€: false)")), "(€: false)");
  deepStrictEqual(s(parseMediaQuery("(𐍈:𐍈)")), "(𐍈: 𐍈)");
  deepStrictEqual(s(parseMediaQuery("(𐍈;𐍈)")), false);
  deepStrictEqual(s(parseMediaQuery("(𐍈: /**/ /**/ 𐍈)")), "(𐍈: 𐍈)");
  deepStrictEqual(s(parseMediaQuery(`"string" + --x - @val 0% 'string' url("") _`)), false);
  deepStrictEqual(s(parseMediaQuery(`screen and (hover) or (color)`)), false);
  deepStrictEqual(s(parseMediaQuery(`(hover) or (color)`)), "(hover) or (color)");
  deepStrictEqual(s(parseMediaQuery(`screen and not (color)`)), "screen and not (color)");
  deepStrictEqual(s(parseMediaQuery(`SCREEN AND NOT (COLOR)`)), "screen and not (color)");
  deepStrictEqual(
    s(parseMediaQuery(`screen and (hover) and (color)`)),
    "screen and (hover) and (color)",
  );
});
