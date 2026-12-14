import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { matchCondition, matchFeature, matchQueryList } from "../ast/ast.ts";
import {
  generateCondition,
  generateFeature,
  generateQuery,
  generateQueryList,
} from "../generator/generator.ts";
import { lexer } from "../lexer/lexer.ts";
import type { ConditionNode, ParserToken, QueryNode } from "../utils.ts";

const expectIdentity = (str: string) => {
  const ast = matchQueryList(lexer(str) as ParserToken[]);
  strictEqual(generateQueryList(ast), str);
};
const expectToBecome = (input: string, output: string) => {
  const ast = matchQueryList(lexer(input) as ParserToken[]);
  strictEqual(generateQueryList(ast), output);
};

test("ensure generator regenerates same query", () => {
  const a = matchFeature(lexer("(width:100px)") as ParserToken[])?.t;
  if (a) {
    deepStrictEqual(generateFeature(a), "(width: 100px)");
  }
  const b = matchCondition(lexer("(width:100px)") as ParserToken[])?.t;
  if (b) {
    deepStrictEqual(generateCondition(b), "(width: 100px)");
  }
  const c = matchCondition(lexer("(width:100px) and (orientation)") as ParserToken[])?.t;
  if (c) {
    deepStrictEqual(generateCondition(c), "(width: 100px) and (orientation)");
  }
  const d = matchCondition(lexer("((width:100px) and (orientation))") as ParserToken[])?.t;
  if (d) {
    deepStrictEqual(generateCondition(d), "((width: 100px) and (orientation))");
  }

  expectIdentity(`screen and (100px <= width <= 200px)`);
  expectIdentity(`all`);
  expectIdentity(`all, all, all`);
  expectIdentity(`only screen and (color)`);
  expectIdentity(`not print and (min-width: 10px)`);
  expectIdentity(`not print, screen, (max-width: 1000px)`);
  expectIdentity(`(min-width: -100px)`);
  expectIdentity(`(max-width: 1199.98px)`);
  expectIdentity(`(max-width: 1399.98px)`);
  expectIdentity(`(max-width: 575.98px)`);
  expectIdentity(`(max-width: 767.98px)`);
  expectIdentity(`(max-width: 991.98px)`);
  expectIdentity(`(min-width: 1200px)`);
  expectIdentity(`(min-width: 1400px)`);
  expectIdentity(`(min-width: 576px)`);
  expectIdentity(`(min-width: 768px)`);
  expectIdentity(`(min-width: 992px)`);
  expectIdentity(`(prefers-reduced-motion: no-preference)`);
  expectIdentity(`(any-hover: hover)`);
  expectIdentity(`(any-hover: none)`);
  expectIdentity(`(any-hover: anything)`);
  expectIdentity(`(grid: 0)`);
  expectIdentity(`(aspect-ratio: 16/9)`);
  expectIdentity(`(prefers-reduced-motion: reduce)`);
  expectIdentity(`print`);
  expectIdentity(`(height > 600px)`);
  expectToBecome(`(600px < height)`, "(height > 600px)");
  expectToBecome(`(600px > width)`, "(width < 600px)");
  expectIdentity(`(width < 600px)`);
  expectToBecome(`(100px <= width) and (width <= 200px)`, "(width >= 100px) and (width <= 200px)");
  expectIdentity(`(1/2 < aspect-ratio < 1/1)`);
  expectIdentity(`(100px <= width <= 200px)`);
  expectIdentity(`only screen and (color)`);
  expectIdentity(`not (hover)`);
  expectIdentity(`not ((hover) or (color))`);
  expectIdentity(`not ((color) and (hover) and (min-width: 1px))`);
});

test("generator defensive branches", () => {
  // a query node without prefix/type/condition generates "all"
  strictEqual(generateQuery({ _t: "query", start: 0, end: 0 } as unknown as QueryNode), "all");
  // a condition node without nodes generates an empty string
  strictEqual(
    generateCondition({ _t: "condition", op: "and", nodes: undefined } as unknown as ConditionNode),
    "",
  );
  // a general-enclosed node in a query generates a placeholder
  strictEqual(
    generateQueryList(matchQueryList(lexer("(foo[bar])") as ParserToken[])),
    "(general enclosed)",
  );
});
