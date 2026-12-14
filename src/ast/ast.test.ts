import { deepStrictEqual, notStrictEqual, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { lexer } from "../lexer/lexer.ts";
import type { ParserToken } from "../utils.ts";
import { matchQueryList, splitMediaQueryList } from "./ast.ts";

const expectValid = (mq: string) => {
  notStrictEqual(matchQueryList(lexer(mq) as ParserToken[]).nodes[0], undefined);
};
const expectInvalid = (mq: string) => {
  strictEqual(matchQueryList(lexer(mq) as ParserToken[]).nodes[0], undefined);
};
const expectAll = (mq: string, expected: boolean[]) => {
  const tokens = lexer(mq) as ParserToken[];
  deepStrictEqual(
    matchQueryList(tokens).nodes.map((query) => query !== undefined),
    expected,
  );
};

test("matchQueryList", async () => {
  expectInvalid(`only ((hover) or (color))`);
  expectValid(`((not (color))) or (hover)`);
  expectAll("", [true]);
  expectValid(``);
  expectValid(`screen and ((hover) or (color))`);
  // the outer parens form a general-enclosed, which is syntactically valid
  expectValid(`screen and ((color) not (hover))`);
  expectValid(`only tty`);
  expectValid(`not tty`);
  expectInvalid(`not`);
  expectValid(`not mediatype`);
  expectInvalid(`not layer`);
  expectInvalid(`only layer`);
  expectInvalid(`layer`);
  expectInvalid(`layer and (min-width: 100px)`);
  expectValid(`(layer)`);
  expectInvalid(`not print or (hover)`);
  expectInvalid(`print or`);
  expectInvalid(`not print and`);
  expectInvalid(`(monochrome) | (hover)`);
  expectInvalid(`*`);
  // mixed < and > is not a valid range, so this is a general-enclosed instead
  expectValid(`(100px < width > 100px)`);
  // two values without a comparison form a general-enclosed, which is syntactically valid
  expectValid(`(100px width)`);
  expectValid(`(200px >= width >= 100px)`);
  expectValid(`(200px = width)`);
  expectValid(`(width >= 200px)`);
  // these fail feature/range matching but are balanced parens, so they are
  // syntactically valid general-enclosed queries (which evaluate false)
  expectValid(`(1px @ width)`);
  expectValid(`(# < width < 3)`);
  expectValid(`(1px = width < 1)`);
  expectValid(`(width = 1px)`);
  expectValid(`(1px = width)`);
  expectValid(`(1px < width = infinite)`);
  expectValid(`(1px < width : infinite)`);
  expectValid(`(1px < width : )`);
  expectValid(`(1px < < 2px)`);
  expectValid(`(infinity < width < infinity)`);
  expectValid(`(infinite < width < infinity)`);
  expectValid(`(infinity < width < infinite)`);
  expectValid(`(infinite < width < infinite)`);
  expectValid(`(infinite < width < infinite any)`);
});

test("matchQuery", async () => {
  expectAll(`,`, [false, false]);
  expectAll(`all,`, [true, false]);
  expectAll(`all, all, all`, [true, true, true]);
  expectAll(`not print and (min-width: 10px)`, [true]);
  expectAll(`not print, screen, (max-width: 1000px)`, [true, true, true]);
  expectAll(`all,, all`, [true, false, true]);
  expectAll(`,all, all`, [false, true, true]);
  // "(all, all)" is a valid general-enclosed (the inner comma does not split the list)
  expectAll(`(all, all), all`, [true, true]);
  expectAll(`((min-width: -100px)`, [false]);
  expectAll(`(min-width: -100px)`, [true]);
  expectAll(`(max-width:1199.98px)`, [true]);
  expectAll(`(max-width:1399.98px)`, [true]);
  expectAll(`(max-width:575.98px)`, [true]);
  expectAll(`(max-width:767.98px)`, [true]);
  expectAll(`(max-width:991.98px)`, [true]);
  expectAll(`(min-width:1200px)`, [true]);
  expectAll(`(min-width:1400px)`, [true]);
  expectAll(`(min-width:576px)`, [true]);
  expectAll(`(min-width:768px)`, [true]);
  expectAll(`(min-width:992px)`, [true]);
  expectAll(`(prefers-reduced-motion:no-preference)`, [true]);
  expectAll(`(any-hover:hover)`, [true]);
  expectAll(`(any-hover:none)`, [true]);
  expectAll(`(any-hover:anything)`, [true]);
  expectAll(`(grid:0)`, [true]);
  expectAll(`(aspect-ratio:16/9)`, [true]);
  expectAll(`(prefers-reduced-motion:reduce)`, [true]);
  expectAll(`print`, [true]);
  expectAll(`(height > 600px)`, [true]);
  expectAll(`only screen and (color)`, [true]);
  expectAll(`(600px < height)`, [true]);
  expectAll(`(600px > width)`, [true]);
  expectAll(`(width < 600px)`, [true]);
  expectAll(`screen and (100px <= width <= 200px)`, [true]);
  expectAll(`(100px <= width) and (width <= 200px)`, [true]);
  expectAll(`(1/2 < aspect-ratio < 1/1)`, [true]);
  expectAll(`(100px <= width <= 200px)`, [true]);
  expectAll(`only screen and (color)`, [true]);
  expectAll(`not ((color) and (hover) and (min-width: 1px))`, [true]);
  expectAll(`not (hover)`, [true]);
  expectAll(`not ((hover) or (color))`, [true]);
});

test("reserved media type keywords", async () => {
  expectAll(`layer`, [false]);
  expectAll(`not layer`, [false]);
  expectAll(`only layer`, [false]);
  expectAll(`layer and (min-width: 100px)`, [false]);
  expectAll(`screen, layer`, [true, false]);
  expectAll(`not LAYER`, [false]);
  expectAll(`AND`, [false]);
  expectAll(`OR`, [false]);
  // unknown types are still valid
  expectValid(`vr`);
  // keywords are fine as feature names
  expectValid(`(layer)`);
  expectValid(`(not: 10px)`);
});

test("splitMediaQueryList brace handling", () => {
  // the lexer errors on "{", so brace tokens are only reachable via direct calls
  const tokens = [
    { _t: "(", start: 0, end: 0, isAfterSpace: false },
    { _t: "{", start: 1, end: 1, isAfterSpace: false },
    { _t: "}", start: 2, end: 2, isAfterSpace: false },
    { _t: ")", start: 3, end: 3, isAfterSpace: false },
  ] as unknown as ParserToken[];
  deepStrictEqual(
    splitMediaQueryList(tokens).map((group) => group.length),
    [4],
  );
});
