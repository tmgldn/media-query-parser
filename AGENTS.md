# AGENTS.md

## What this package is

`media-query-parser` parses CSS media query lists into JS objects (and back to strings),
spec-compliant with https://www.w3.org/TR/mediaqueries-5/.

## Toolchain

This repo is built on [`lib-easy`](https://github.com/tmgldn/lib-easy), consumed as a single
devDependency alongside typescript (needed directly for the CommonJS compat build).

Hard constraint: **TypeScript and Biome are the only tools used to build this package.** No ESLint,
no Prettier, no Babel, no bundler, no Jest ecosystem. Tests run on `node --test` with the TypeScript
sources directly.

Commands (npm scripts wrap the lib-easy CLI):

- `npm run test` — run all tests (`le test`)
- `npm run lint` — biome + knip checks (`le lint`)
- `npm run fix` — auto-fix formatting and safe lint issues (`le fix`)
- `npm run build` — builds `dist/` (ESM) and `dist/cjs/` (CommonJS), then smoke-tests both formats
  (`prebuild` + `le build`, whose post-build `checkBuild` hook runs the CJS compat build and
  `checkDist.mjs`)
- `npm publish` — `prepublishOnly` runs the full `le prePublish` release flow

## Behaviour notes

- `src/__fixtures__/errors.json` pins, per real-world query fixture, which query list entries are
  syntactically invalid ("never queries"). If parse behaviour changes, regenerate it with the same
  logic used in `src/raw.test.ts`.
- The `<media-type>` production excludes the keywords `only`, `not`, `and`, `or` and `layer`
  (layer since the 2026-02-19 WD, for compatibility with cascade layers).
- The lexer rejects `{` and `;` outright (NO_LCURLY / NO_SEMICOLON), so some brace handling in the
  AST layer is defensive-only and covered by synthetic-token unit tests.
