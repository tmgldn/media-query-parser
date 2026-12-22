# Changelog

## Unreleased

### Feature updates

- add revision-scoped parsing to all four parse functions, with ten dated grammar keys
- export `Revision`, `DatedRevision`, `REVISIONS` and `ParseOptions`
- organise grammar definitions in one object keyed by exact revision string

### Compatibility notes

- typed `QueryNode.condition` now uses `ConditionNode` so MQ4-2014 can represent top-level `or`; TypeScript consumers that relied on `ConditionWithoutOrNode` for every typed query may need to update their narrowing
- default, empty-options and `"latest"` parsing remain byte-identical to v3.1.2
- dated revisions apply normative grammar only; proposed corrections are applied after normative adoption
- unknown revision keys throw at runtime

## v3.1.2

### Feature updates

- feat: cjs build supports node >= 11 via at ponyfill
- feat: vibe attempt at spec update

### Fixes and internal changes

- chore: clean up formatting for release
- chore: bump version to 3.1.0
- docs: pin typedoc source links to main
- docs: update typedoc gen
- docs: add licence comment
- docs: update docs to reflect min version 11.0.0
- chore: cleaned up lint warnings, update playground
- docs: clean up docs
- build: move to lib-easy as lib dev toolchain
- fix: fixed gen enclosed never closing, incr covrg
- docs: remove verbose ai comments
- docs: updated readme with link to media-query-solver
- fix: better order of keys on Query
- docs: fix playground package embedding

## v3.1.2

### Feature updates

- feat: cjs build supports node >= 11 via at ponyfill

- add standalone at() ponyfill to utils (no Array.prototype patching) and
  convert all src call sites; ast.ts local helper now delegates to it
- tsconfig.cjs.json: target/lib es2019 (downlevels ?. and ?? for node 11),
  built by the regular TS7 toolchain instead of the typescript@6 es5 dance
- rewrite .ts specifiers in emitted cjs d.ts files (TS7 leaves them unrewritten)
- tsconfig.esm.json: align lib with target (es2019)
- runtime floor for require() is node 11.0.0, the oldest node with the global
  TextEncoder used by the lexer; ESM floor unchanged (>= 16.6.0)
- verified: byte-identical parse+stringify output for 28k+ fixtures and edge
  cases (layer, unicode, escapes) between node 11.0.0 and node 26
- commit typedoc.json and regenerated docs/api
- feat: vibe attempt at spec update

### Fixes and internal changes

- chore: bump version to 3.1.0
- docs: pin typedoc source links to main
- docs: update typedoc gen
- docs: add licence comment
- docs: update docs to reflect min version 11.0.0
- chore: cleaned up lint warnings, update playground
- docs: clean up docs
- build: move to lib-easy as lib dev toolchain
- fix: fixed gen enclosed never closing, incr covrg
- docs: remove verbose ai comments
- docs: updated readme with link to media-query-solver
- fix: better order of keys on Query
- docs: fix playground package embedding
