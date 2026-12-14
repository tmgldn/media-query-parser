/**
 * Smoke test that both published module formats (ESM + CJS) of dist/ parse and
 * stringify identically. Run via `npm run checkBuild` (wired into `le build`).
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

console.log(`checkDist: ${inputs.length} inputs OK in both dist formats`);
