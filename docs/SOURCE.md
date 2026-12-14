# XZX_PACKAGE_NAME_ZXZ

XZX_BADGE_NPM_ZXZ XZX_BADGE_TYPES_ZXZ XZX_BADGE_DEPENDENCIES_ZXZ XZX_BADGE_SIZE_ZXZ
XZX_BADGE_LICENCE_ZXZ XZX_BADGE_COVERAGE_ZXZ

`XZX_PACKAGE_NAME_ZXZ` ...

- **Create a JS object from a CSS media query list**
- **Create a CSS media query list from a JS object**
- **Returns a ParserError for invalid CSS media queries**
- **Spec-compliant** - https://www.w3.org/TR/mediaqueries-5/
  - **All valid queries parsed
    e.g. `(100px < width < 200px)`**
- **Zero-dependencies**
- **Well tested** - every line and branch
- **TypeScript friendly**

[![demo](demo.png)](https://tbjgolden.github.io/media-query-parser/playground/)
[Try it!](https://tbjgolden.github.io/media-query-parser/playground/)

## Why?

Other CSS parsers (e.g. css-tree and postcss) do not support all media query syntax out of the box.

Further, the only other media query parser that I'm aware of is `postcss-media-query-parser` - which
is specific to postcss and doesn't parse newer syntax like range expressions (i.e.
`(width >= 768px)`).

This package is a spec-compliant media query parser that can be used in Node/Deno/etc, or on the
client that precisely matches the spec right down to the quirks.

These are media queries that this library can parse:

```css
@media (768px <= width < 1200px);
@media only print and (color);
@media not (not (not (((hover) or ((not (color)))))));
@media (🐈: 😸 /* if cat happy */) {
  /* this query has valid syntax, but isn't a current browser feature 😿 (yet) */
  /* see "Libraries that use this" at the bottom of this README */
}
```

These are unparseable media queries that this library can detect:

```css
@media (color) or (hover); /* or cannot be at top level */
@media not((color)); /* whitespace must follow `not` */
@media (768px < = width < 1200px); /* cannot have a space between `<` and `=` */
@media layer; /* `layer` is reserved by cascade layers, so is invalid as a media type */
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

## Install

```sh
npm add XZX_PACKAGE_NAME_ZXZ
```

### [**v3 (Current) Docs**](https://tbjgolden.github.io/media-query-parser/)

###### [_v2 API docs_](https://github.com/tbjgolden/media-query-parser/tree/v2.0.2/docs/api#functions)

## Libraries that use this

- [`media-query-solver`](https://github.com/tbjgolden/media-query-solver) - Solve media queries (and
  detect useless ones!)

## Node versions

This library supports `node >=16.6.0` via both `require()` and import. Below that, transpile the
shipped CommonJS code yourself.

## Contributing

- PRs welcome and accepted
- Issues also very welcome
- Treat others with common courtesy and respect 🤝

Dev environment (for contributing):

- node >= 20.11.0 (for the lib-easy toolchain and `node --test` on TypeScript sources)
- npm install, then `npm run test`, `npm run lint` and `npm run build`

## Licence

XZX_LICENCE_ZXZ
