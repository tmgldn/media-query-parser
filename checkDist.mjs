/**
 * Smoke test that both published module formats (ESM + CJS) of dist/ parse and
 * stringify identically. Run via `npm run build-check` (invoked by `le build` after
 * `build-post` and export validation).
 * @license MIT
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

import * as esm from "./dist/index.js";

const requireCjs = createRequire(import.meta.url);
const cjs = requireCjs("./dist/cjs/index.js");

const inputs = [
  "screen",
  "not screen and ((min-width: 100px) or (hover))",
  "(400px <= width <= 1280px)",
  "layer",
  "screen, layer",
];

for (const input of inputs) {
  const esmResult = esm.parseMediaQueryList(input);
  const cjsResult = cjs.parseMediaQueryList(input);
  assert.deepEqual(esmResult, cjsResult, `mismatch for ${JSON.stringify(input)}`);
  if (esm.stringify(esmResult) !== cjs.stringify(cjsResult)) {
    throw new Error(`stringify mismatch for ${JSON.stringify(input)}`);
  }
}

const layerQuery = esm.parseMediaQueryList("layer");
assert.equal(layerQuery.nodes[0], undefined, "reserved media type must be invalid");

assert.deepEqual(esm.REVISIONS, cjs.REVISIONS);
assert.equal(esm.REVISIONS.length, 10);

const revisionCases = [
  ["(width > 100px)", "mq3@2012-06-19", true],
  ["(width > 100px)", "mq4@2014-06-05", false],
  ["layer and (color)", "mq4@2021-12-25", false],
  ["layer and (color)", "mq5@2026-02-19", true],
];
for (const [input, revision, expectedError] of revisionCases) {
  const esmResult = esm.parseMediaQuery(input, { revision });
  const cjsResult = cjs.parseMediaQuery(input, { revision });
  assert.deepEqual(esmResult, cjsResult, `revision mismatch for ${input} at ${revision}`);
  assert.equal(esm.isParserError(esmResult), expectedError);
}

for (const module of [esm, cjs]) {
  assert.throws(
    () => module.parseMediaQuery("screen", { revision: "mq4@1999-01-01" }),
    /Unknown revision/,
  );
}

console.log(`checkDist: ${inputs.length} inputs and ${revisionCases.length} revision cases OK`);
