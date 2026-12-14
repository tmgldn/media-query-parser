import { lexer } from "../lexer/lexer.js";
import { ParserToken } from "../utils.js";
import { matchQueryList } from "./ast.js";

const expectValid = (mq: string) => {
  expect(matchQueryList(lexer(mq) as ParserToken[]).nodes[0]).not.toBe(undefined);
};
const expectInvalid = (mq: string) => {
  expect(matchQueryList(lexer(mq) as ParserToken[]).nodes[0]).toBe(undefined);
};
const expectAll = (mq: string, expected: boolean[]) => {
  const tokens = lexer(mq) as ParserToken[];
  expect(matchQueryList(tokens).nodes.map((query) => query !== undefined)).toEqual(expected);
};

test("matchQueryList", async () => {
  expectInvalid(`only ((hover) or (color))`);
  expectValid(`((not (color))) or (hover)`);
  expectAll("", [true]);
  expectValid(``);
  expectValid(`screen and ((hover) or (color))`);
  expectInvalid(`screen and ((color) not (hover))`);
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
  expectInvalid(`(100px < width > 100px)`);
  expectInvalid(`(100px width)`);
  expectValid(`(200px >= width >= 100px)`);
  expectValid(`(200px = width)`);
  expectValid(`(width >= 200px)`);
  expectInvalid(`(1px @ width)`);
  expectInvalid(`(# < width < 3)`);
  expectInvalid(`(1px = width < 1)`);
  expectValid(`(width = 1px)`);
  expectValid(`(1px = width)`);
  expectInvalid(`(1px < width = infinite)`);
  expectInvalid(`(1px < width : infinite)`);
  expectInvalid(`(1px < width : )`);
  expectInvalid(`(1px < < 2px)`);
  expectInvalid(`(infinity < width < infinity)`);
  expectInvalid(`(infinite < width < infinity)`);
  expectInvalid(`(infinity < width < infinite)`);
  expectInvalid(`(infinite < width < infinite)`);
  expectInvalid(`(infinite < width < infinite any)`);
});

test("matchQuery", async () => {
  expectAll(`,`, [false, false]);
  expectAll(`all,`, [true, false]);
  expectAll(`all, all, all`, [true, true, true]);
  expectAll(`not print and (min-width: 10px)`, [true]);
  expectAll(`not print, screen, (max-width: 1000px)`, [true, true, true]);
  expectAll(`all,, all`, [true, false, true]);
  expectAll(`,all, all`, [false, true, true]);
  expectAll(`(all, all), all`, [false, true]);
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
  // https://www.w3.org/TR/2026/WD-mediaqueries-5-20260219/#changes-since-2021-12-12
  // disallowed `layer` as a media type; the other keywords were already excluded from
  // <media-type> in the 2021-12-18 Working Draft
  expectAll(`layer`, [false]);
  expectAll(`not layer`, [false]);
  expectAll(`only layer`, [false]);
  expectAll(`layer and (min-width: 100px)`, [false]);
  expectAll(`screen, layer`, [true, false]);
  expectAll(`not LAYER`, [false]);
  expectAll(`AND`, [false]);
  expectAll(`OR`, [false]);
  // unknown types are still valid, and keywords are fine as feature names
  expectValid(`vr`);
  expectValid(`(layer)`);
  expectValid(`(not: 10px)`);
});
