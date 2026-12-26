# DYN_PACKAGE_NAME_DYN

DYN_BADGE_NPM_DYN DYN_BADGE_TYPES_DYN DYN_BADGE_DEPENDENCIES_DYN DYN_BADGE_SIZE_DYN
DYN_BADGE_LICENCE_DYN DYN_BADGE_COVERAGE_DYN

- **Create a JS object from a CSS media query list**
- **Create a CSS media query list from a JS object**
- **Returns a ParserError for invalid CSS media queries**
- **Spec-compliant** - https://www.w3.org/TR/mediaqueries-5/
  - **All valid queries parsed
    e.g. `(100px < width < 200px)`**
- **Zero-dependencies**
- **Well tested** - every line and branch
- **TypeScript friendly**

[![demo](demo.png)](https://tmgldn.github.io/media-query-parser/playground/)

[Try it!](https://tmgldn.github.io/media-query-parser/playground/)

## Why?

Other CSS parsers (e.g. css-tree and postcss) do not support all media query syntax out of the box.

Further, the only other media query parser that I'm aware of is `postcss-media-query-parser` - which
is specific to postcss and doesn't parse newer syntax like range expressions (i.e.
`(width >= 768px)`).

This package is a spec-compliant media query parser that can be used in Node/Deno/etc, or on the
client that precisely matches the spec right down to the quirks.

Examples of awkward media queries that this library can parse:

```css
@media (768px <= width < 1200px);
@media only print and (monochrome);
@media not (not (not (((hover) or ((not (monochrome)))))));
@media (🐈: 😸 /* if cat happy */) {
  /* this query has valid syntax, but isn't a current browser feature 😿 (yet) */
  /* see "Libraries that use this" at the bottom of this README */
}
```

These are examples of broken media queries that this library can detect:

```css
@media (color) or (hover); /* or cannot be at top level */
@media not((color)); /* whitespace must follow `not` */
@media (768px < = width < 1200px); /* cannot have a space between `<` and `=` */
```

## Example

```ts
import { parseMediaQuery, stringify } from "media-query-parser";

const mediaQuery = parseMediaQuery("screen and (min-width: 768px)");
if (!isParserError(mediaQuery)) {
  console.log(mediaQuery);
  // {
  //   _t: "query",
  //   type: "screen",
  //   condition: {
  //     _t: "condition",
  //     op: "and",
  //     nodes: [
  //       {
  //         _t: "in-parens",
  //         node: {
  //           _t: "feature",
  //           context: "value",
  //           feature: "min-width",
  //           value: {
  //             _t: "dimension",
  //             value: 768,
  //             unit: "px",
  //           },
  //         },
  //       },
  //     ],
  //   },
  // }
  // // start/end omitted for brevity

  console.log(stringify(mediaQuery.condition));
  // "(min-width: 768px)"
}
```

Can also be imported via `require("media-query-parser")`.

## Revision-scoped parsing

All four parse functions accept an optional revision. Revisions are identified by the specification level and publication date that introduced a grammar change. `REVISIONS` lists the supported dates from oldest to newest.

```ts
import { isParserError, parseMediaQuery, REVISIONS } from "media-query-parser";

const oldResult = parseMediaQuery("(width > 100px)", {
  revision: "mq3@2012-06-19",
});
const modernResult = parseMediaQuery("(width > 100px)", {
  revision: "mq4@2014-06-05",
});

console.log(isParserError(oldResult)); // true
console.log(isParserError(modernResult)); // false
console.log(REVISIONS[0]); // "mq3@2012-06-19"
```

Omitting `options`, passing `{}`, or passing `{ revision: "latest" }` preserves the current parser behaviour. Dated revisions use the normative grammar for their publication; proposed corrections are applied only after normative adoption. Unknown revision keys throw an error at runtime.

Consumers can extend `Revision` with their own keys and translate them to the appropriate parser revision.

A construct excluded by the selected revision produces a `ParserError` for the whole result, including within a media query list. Other malformed queries in a list retain the usual per-query recovery.

## Install

```sh
npm add DYN_PACKAGE_NAME_DYN
```

### [**v3 (Current) Docs**](https://tmgldn.github.io/media-query-parser/)

###### [_v2 API docs_](https://github.com/tmgldn/media-query-parser/tree/v2.0.2/docs/api#functions)

## Libraries that use this

- [`vanilla extract`](https://github.com/vanilla-extract-css/vanilla-extract) - Zero-runtime stylesheets-in-TypeScript
- [`media-query-evaluator`](https://github.com/tmgldn/media-query-evaluator) - Evaluates media queries

## Node versions

Minimum version support: `node >=11.0.0` (for `TextEncoder`).

## Contributing

- PRs welcome and accepted
- Issues also very welcome
- Treat others with common courtesy and respect 🤝

Dev environment (for contributing):

- node >= 20.11.0 (for the lib-easy toolchain and `node --test` on TypeScript sources)
- npm install, then `npm run test`, `npm run lint` and `npm run build`

## Licence

DYN_LICENCE_DYN
