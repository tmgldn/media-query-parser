import { deepStrictEqual } from "node:assert/strict";
import { test } from "node:test";
import { isParserError } from "../utils.ts";
import { readCodepoints } from "./codepoints.ts";
import { lexer } from "./lexer.ts";
import {
  consumeEscape,
  consumeIdent,
  consumeIdentLike,
  consumeIdentUnsafe,
  consumeNumber,
  consumeNumeric,
  consumeString,
  consumeUrl,
} from "./tokens.ts";

// codepoints
const c = (strings: TemplateStringsArray): number[] => readCodepoints(strings[0] ?? "");
// codepoints from a plain string (for inputs a template literal cannot express)
const cs = (str: string): number[] => readCodepoints(str);
// lexer without indexes
const l = (cssStr: string) => {
  const result = lexer(cssStr);
  return isParserError(result)
    ? result
    : result.map(({ start: _0, end: _1, isAfterSpace: _2, ...token }) => token);
};

test("consumeEscape", () => {
  deepStrictEqual(consumeEscape(c``, 0), null);
  deepStrictEqual(consumeEscape(c`"`, 0), null);
  // escape any
  deepStrictEqual(consumeEscape(c`\\'`, 0)?.[0], 1);
  deepStrictEqual(String.fromCharCode(consumeEscape(c`\\'`, 0)?.[1] ?? -1), "'");
  // escape hex
  deepStrictEqual(consumeEscape(c`\\0a`, 0)?.[0], 2);
  deepStrictEqual(String.fromCharCode(consumeEscape(c`\\0a`, 0)?.[1] ?? -1), "\n");
  // escape hex with trailing whitespace
  deepStrictEqual(consumeEscape(c`\\0a `, 0)?.[0], 3);
  deepStrictEqual(String.fromCharCode(consumeEscape(c`\\0a `, 0)?.[1] ?? -1), "\n");
  // escape hex with trailing whitespace + more
  deepStrictEqual(consumeEscape(c`\\0a hehe`, 0)?.[0], 3);
  deepStrictEqual(String.fromCharCode(consumeEscape(c`\\0a hehe`, 0)?.[1] ?? -1), "\n");
  // escape hex with no trailing whitespace
  deepStrictEqual(consumeEscape(c`\\0ahehe`, 0)?.[0], 2);
  deepStrictEqual(String.fromCharCode(consumeEscape(c`\\0ahehe`, 0)?.[1] ?? -1), "\n");

  deepStrictEqual(consumeEscape(c`\\0ahehe`, 1), null);
  deepStrictEqual(consumeEscape(c` \\0ahehe`, 0), null);
});

test("consumeString", () => {
  deepStrictEqual(consumeString(c`""`, 0), [1, ""]);
  deepStrictEqual(consumeString(c`"""`, 0), [1, ""]);
  deepStrictEqual(consumeString(c`'"'`, 0), [2, '"']);
  deepStrictEqual(consumeString(c`"\\""`, 0), [3, '"']);
  deepStrictEqual(consumeString(c`'"'`, 0), [2, '"']);
  // escape any
  deepStrictEqual(consumeString(c`"\\'"`, 0), [3, "'"]);
  // escape hex
  deepStrictEqual(consumeString(c`"\\0a"`, 0), [4, "\n"]);
  // escape hex with trailing whitespace
  deepStrictEqual(consumeString(c`"\\0a "`, 0), [5, "\n"]);
  // escape hex with trailing whitespace + more
  deepStrictEqual(consumeString(c`"\\0a hehe"`, 0), [9, "\nhehe"]);
  // escape hex with no trailing whitespace
  deepStrictEqual(consumeString(c`"\\0ahehe"`, 0), [8, "\nhehe"]);

  deepStrictEqual(consumeString(c`"typical string really"`, 0), [22, "typical string really"]);
  deepStrictEqual(consumeString(c`"allow stuff like \\"escapes\\""`, 0), [
    29,
    'allow stuff like "escapes"',
  ]);
  deepStrictEqual(consumeString(c`'Single quotes work too'`, 0), [23, "Single quotes work too"]);
  deepStrictEqual(consumeString(c`'Mixing quotes does not"`, 0), null);
  deepStrictEqual(consumeString(c`"\\a9"`, 0), [4, "©"]);
  deepStrictEqual(consumeString(c`"\\"`, 0), null);
  deepStrictEqual(consumeString(c`"\\\\"`, 0), [3, "\\"]);
  deepStrictEqual(consumeString(c`"\\\\\\"`, 0), null);
  deepStrictEqual(consumeString(c`"\\\\\\\\"`, 0), [5, "\\\\"]);

  deepStrictEqual(consumeString(c`"\n"`, 0), null);
  deepStrictEqual(consumeString(c`'\n'`, 0), null);
  deepStrictEqual(consumeString(c`''`, 0), [1, ""]);
  deepStrictEqual(consumeString(c``, 0), null);
  deepStrictEqual(consumeString(c`"\\\u000A"`, 0), null);
});

test("consumeNumeric", () => {
  deepStrictEqual(consumeNumeric(c``, 0), null);
  deepStrictEqual(consumeNumeric(c`-`, 0), null);
  deepStrictEqual(consumeNumeric(c`+`, 0), null);
  deepStrictEqual(consumeNumeric(c`.`, 0), null);
  deepStrictEqual(consumeNumeric(c`.5`, 0), [1, ["number", 0.5, "number"]]);
  deepStrictEqual(consumeNumeric(c`1`, 0), [0, ["number", 1, "integer"]]);
  deepStrictEqual(consumeNumeric(c`+3rem`, 0), [4, ["dimension", 3, "rem"]]);
  deepStrictEqual(consumeNumeric(c`-1ch`, 0), [3, ["dimension", -1, "ch"]]);
  deepStrictEqual(consumeNumeric(c` -.5`, 1), [3, ["number", -0.5, "number"]]);
  deepStrictEqual(consumeNumeric(c`  1e-1wow`, 2), [8, ["dimension", 1e-1, "wow"]]);
  deepStrictEqual(consumeNumeric(c`  1e-1wow`, 0), null);
  deepStrictEqual(consumeNumeric(c`3e+1`, 0), [3, ["number", 3e1, "number"]]);
  deepStrictEqual(consumeNumeric(c`.5e3% `, 0), [4, ["percentage", 0.5e3]]);
  deepStrictEqual(consumeNumeric(c`2e10`, 0), [3, ["number", 2e10, "number"]]);
  deepStrictEqual(consumeNumeric(c`1/2`, 0), [0, ["number", 1, "integer"]]);
});

test("consumeNumber", () => {
  deepStrictEqual(consumeNumber(c``, 0), null);
  deepStrictEqual(consumeNumber(c`-`, 0), null);
  deepStrictEqual(consumeNumber(c`+`, 0), null);
  deepStrictEqual(consumeNumber(c`.`, 0), null);
  deepStrictEqual(consumeNumber(c`.5`, 0), [1, 0.5, "number"]);
  deepStrictEqual(consumeNumber(c`1`, 0), [0, 1, "integer"]);
  deepStrictEqual(consumeNumber(c`+3`, 0), [1, 3, "integer"]);
  deepStrictEqual(consumeNumber(c`-1`, 0), [1, -1, "integer"]);
  deepStrictEqual(consumeNumber(c`-.5`, 0), [2, -0.5, "number"]);
  deepStrictEqual(consumeNumber(c`1e-1`, 0), [3, 1e-1, "number"]);
  deepStrictEqual(consumeNumber(c`3e+1`, 0), [3, 3e1, "number"]);
  deepStrictEqual(consumeNumber(c`.5e3`, 0), [3, 0.5e3, "number"]);
  deepStrictEqual(consumeNumber(c`2e10`, 0), [3, 2e10, "number"]);
  deepStrictEqual(consumeNumber(c`-10e+20`, 0), [6, -10e20, "number"]);
  deepStrictEqual(consumeNumber(c`8181818`, 0), [6, 8181818, "integer"]);
  deepStrictEqual(consumeNumber(c`-302.1010`, 0), [8, -302.101, "number"]);
  deepStrictEqual(consumeNumber(c` -302.1010`, 1), [9, -302.101, "number"]);
  deepStrictEqual(consumeNumber(c`1/2`, 0), [0, 1, "integer"]);
  deepStrictEqual(consumeNumber(c` -302.1010`, 0), null);
});

test("consumeIdent", () => {
  deepStrictEqual(consumeIdent(c``, 0), null);
  deepStrictEqual(consumeIdent(c`-`, 0), null);
  deepStrictEqual(consumeIdent(c`-0`, 0), null);
  deepStrictEqual(consumeIdent(c`-a`, 0), [1, "-a"]);
  deepStrictEqual(consumeIdent(c`--`, 0), [1, "--"]);
  deepStrictEqual(consumeIdent(c`-\\41`, 0), [3, "-A"]);
  deepStrictEqual(consumeIdent(c`_`, 0), [0, "_"]);

  deepStrictEqual(consumeIdent(c`\\31 a2b3c`, 0), [8, "1a2b3c"]);
  deepStrictEqual(consumeIdent(c`\\#fake-id`, 0), [8, "#fake-id"]);
  deepStrictEqual(consumeIdent(c`-a-b-c-`, 0), [6, "-a-b-c-"]);

  deepStrictEqual(consumeIdent(c`0`, 0), null);
  deepStrictEqual(consumeIdent(c`_a`, 0), [1, "_a"]);
  deepStrictEqual(consumeIdent(c` abc`, 0), null);
  deepStrictEqual(consumeIdent(c` abc`, 1), [3, "abc"]);
  deepStrictEqual(consumeIdent(c`url`, 0), [2, "url"]);
  deepStrictEqual(consumeIdent(c`url(http://something.com)`, 0), [2, "url"]);
});

test("consumeUrl", () => {
  deepStrictEqual(consumeUrl(c`url()`, 4), [4, ""]);
  deepStrictEqual(consumeUrl(c`url(-)`, 4), [5, "-"]);
  deepStrictEqual(consumeUrl(c`url(-0)`, 4), [6, "-0"]);
  deepStrictEqual(consumeUrl(c`url(-a)`, 4), [6, "-a"]);
  deepStrictEqual(consumeUrl(c`url( --)`, 4), [7, "--"]);
  deepStrictEqual(consumeUrl(c`url(-\\41 )`, 4), [9, "-A"]);
  deepStrictEqual(consumeUrl(c`url(_  )`, 4), [7, "_"]);
  deepStrictEqual(consumeUrl(c`url(\\31 a2b3c)`, 4), [13, "1a2b3c"]);
  deepStrictEqual(consumeUrl(c`url(\\#fake-id)`, 4), [13, "#fake-id"]);
  deepStrictEqual(consumeUrl(c`url(-a-b -c-)`, 4), null);
  deepStrictEqual(consumeUrl(c`url(0)`, 4), [5, "0"]);
  deepStrictEqual(consumeUrl(c`url(_a)`, 4), [6, "_a"]);
  deepStrictEqual(consumeUrl(c`url( abc)`, 4), [8, "abc"]);
  deepStrictEqual(consumeUrl(c`url( abc`, 4), null);
  deepStrictEqual(consumeUrl(c`url(abc)`, 3), null);
  deepStrictEqual(consumeUrl(c`url( url )`, 4), [9, "url"]);
  // escape after a finished word, or an unterminated escape, invalidates the url
  deepStrictEqual(consumeUrl(c`url(a \\ x)`, 4), null);
  deepStrictEqual(consumeUrl(cs("url(a\\"), 4), null);
});

test("consumeIdentLike", () => {
  deepStrictEqual(consumeIdentLike(c``, 0), null);
  deepStrictEqual(consumeIdentLike(c`-`, 0), null);
  deepStrictEqual(consumeIdentLike(c`-0`, 0), null);
  deepStrictEqual(consumeIdentLike(c`-a`, 0), [1, "-a", "ident"]);
  deepStrictEqual(consumeIdentLike(c`--`, 0), [1, "--", "ident"]);
  deepStrictEqual(consumeIdentLike(c`-\\41`, 0), [3, "-a", "ident"]);
  deepStrictEqual(consumeIdentLike(c`_`, 0), [0, "_", "ident"]);

  deepStrictEqual(consumeIdentLike(c`\\31 a2b3c`, 0), [8, "1a2b3c", "ident"]);
  deepStrictEqual(consumeIdentLike(c`\\#fake-id`, 0), [8, "#fake-id", "ident"]);
  deepStrictEqual(consumeIdentLike(c`-a-b-c-`, 0), [6, "-a-b-c-", "ident"]);

  deepStrictEqual(consumeIdentLike(c`0`, 0), null);
  deepStrictEqual(consumeIdentLike(c`_a`, 0), [1, "_a", "ident"]);
  deepStrictEqual(consumeIdentLike(c` abc`, 0), null);
  deepStrictEqual(consumeIdentLike(c` abc`, 1), [3, "abc", "ident"]);
  deepStrictEqual(consumeIdentLike(c`currentColor`, 0), [11, "currentcolor", "ident"]);

  deepStrictEqual(consumeIdentLike(c`0`, 0), null);
  deepStrictEqual(consumeIdentLike(c`_a`, 0), [1, "_a", "ident"]);
  deepStrictEqual(consumeIdentLike(c` abc`, 0), null);
  deepStrictEqual(consumeIdentLike(c` abc`, 1), [3, "abc", "ident"]);
  deepStrictEqual(consumeIdentLike(c` abc(`, 1), [4, "abc", "function"]);
  deepStrictEqual(consumeIdentLike(c`url(http://something.com)`, 0), [
    24,
    "http://something.com",
    "url",
  ]);
  deepStrictEqual(consumeIdentLike(c`Url(http://google.com/logo.png)`, 0), [
    30,
    "http://google.com/logo.png",
    "url",
  ]);
  deepStrictEqual(consumeIdentLike(c`url`, 0), [2, "url", "ident"]);
  deepStrictEqual(consumeIdentLike(c`abc(   )`, 0), [3, "abc", "function"]);
  deepStrictEqual(consumeIdentLike(c`abc(    `, 0), [3, "abc", "function"]);
  deepStrictEqual(consumeIdentLike(c`url(    `, 0), [3, "url", "function"]);
});

test("consumeIdentUnsafe", () => {
  deepStrictEqual(consumeIdentUnsafe(c``, 0), null);
  deepStrictEqual(consumeIdentUnsafe(c`-`, 0), [0, "-"]);
  deepStrictEqual(consumeIdentUnsafe(c`-0`, 0), [1, "-0"]);
  deepStrictEqual(consumeIdentUnsafe(c`-a`, 0), [1, "-a"]);
  deepStrictEqual(consumeIdentUnsafe(c`--`, 0), [1, "--"]);
  deepStrictEqual(consumeIdentUnsafe(c`-a-b-c-`, 0), [6, "-a-b-c-"]);

  deepStrictEqual(consumeIdentUnsafe(c`0`, 0), [0, "0"]);
  deepStrictEqual(consumeIdentUnsafe(c`_a`, 0), [1, "_a"]);
  deepStrictEqual(consumeIdentUnsafe(c`~a`, 0), null);
  deepStrictEqual(consumeIdentUnsafe(c` abc`, 0), null);
  deepStrictEqual(consumeIdentUnsafe(c` abc`, 1), [3, "abc"]);
  deepStrictEqual(consumeIdentUnsafe(c`##currentColor`, 0), null);
  deepStrictEqual(consumeIdentUnsafe(c`all\\0agood`, 0), [9, "all\ngood"]);
  deepStrictEqual(consumeIdentUnsafe(c`all\\`, 0), [2, "all"]);
  deepStrictEqual(consumeIdentUnsafe(c`all\\\n`, 0), [2, "all"]);
  deepStrictEqual(consumeIdentUnsafe(c`\\\n`, 0), null);
});

test("old bugs", () => {
  deepStrictEqual(l("(min-width: -100px)"), [
    { _t: "(" },
    { _t: "ident", value: "min-width" },
    { _t: "colon" },
    { flag: "number", _t: "dimension", unit: "px", value: -100 },
    { _t: ")" },
  ]);
  deepStrictEqual(lexer("(min-width: -100px)"), [
    { end: 0, start: 0, _t: "(", isAfterSpace: false },
    { end: 9, start: 1, _t: "ident", value: "min-width", isAfterSpace: false },
    { end: 10, start: 10, _t: "colon", isAfterSpace: false },
    {
      end: 17,
      flag: "number",
      start: 12,
      _t: "dimension",
      unit: "px",
      value: -100,
      isAfterSpace: true,
    },
    { end: 18, start: 18, _t: ")", isAfterSpace: false },
  ]);

  deepStrictEqual(l(".dropdown-item:hover{color:#1e2125;background-color:#e9ecef}"), {
    end: 20,
    _errid: "NO_LCURLY",
    start: 20,
  });
  deepStrictEqual(l("(1/2 < aspect-ratio < 1/1)"), [
    { _t: "(" },
    { flag: "integer", _t: "number", value: 1 },
    { _t: "delim", value: 47 },
    { flag: "integer", _t: "number", value: 2 },
    { _t: "delim", value: 60 },
    { _t: "ident", value: "aspect-ratio" },
    { _t: "delim", value: 60 },
    { flag: "integer", _t: "number", value: 1 },
    { _t: "delim", value: 47 },
    { flag: "integer", _t: "number", value: 1 },
    { _t: ")" },
  ]);
});

test("missing coverage", () => {
  deepStrictEqual(l('"\n"'), { end: 0, _errid: "INVALID_STRING", start: 0 });
  deepStrictEqual(l("'\n'"), { end: 0, _errid: "INVALID_STRING", start: 0 });
  deepStrictEqual(l("#"), [{ _t: "delim", value: 35 }]);
  deepStrictEqual(l("+3% +4 +2px"), [
    { flag: "number", _t: "percentage", value: 3 },
    { flag: "integer", _t: "number", value: 4 },
    { flag: "number", _t: "dimension", unit: "px", value: 2 },
  ]);
  deepStrictEqual(l("-3% -4 -2px"), [
    { flag: "number", _t: "percentage", value: -3 },
    { flag: "integer", _t: "number", value: -4 },
    { flag: "number", _t: "dimension", unit: "px", value: -2 },
  ]);
  deepStrictEqual(l(".3% .4 .2px"), [
    { flag: "number", _t: "percentage", value: 0.3 },
    { flag: "number", _t: "number", value: 0.4 },
    { flag: "number", _t: "dimension", unit: "px", value: 0.2 },
  ]);
  deepStrictEqual(l("+2."), [
    { flag: "integer", _t: "number", value: 2 },
    { _t: "delim", value: 46 },
  ]);
  deepStrictEqual(l("<!-- -->"), [{ _t: "CDO" }, { _t: "CDC" }]);
  deepStrictEqual(l("@"), [{ _t: "delim", value: 64 }]);
  deepStrictEqual(l("\\ \\\n"), [
    { _t: "ident", value: " " },
    { _t: "delim", value: 92 },
  ]);
  deepStrictEqual(l("a/**/b"), [
    { _t: "ident", value: "a" },
    { _t: "ident", value: "b" },
  ]);
  deepStrictEqual(l("a/*b"), [{ _t: "ident", value: "a" }]);
  deepStrictEqual(l("a/**b"), [{ _t: "ident", value: "a" }]);
  deepStrictEqual(l("/* * / * */b"), [{ _t: "ident", value: "b" }]);
});
