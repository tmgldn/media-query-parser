import { deepStrictEqual, fail } from "node:assert/strict";
import { test } from "node:test";
import { isParserError, parseMediaCondition, parseMediaFeature, parseMediaQuery } from "./index.ts";

test("location (start, end) validation", () => {
  const mqStr = "only screen and (a: 1.3)";
  const mq = parseMediaQuery(mqStr);
  if (isParserError(mq)) {
    fail("unexpected parser error");
  } else {
    deepStrictEqual(mqStr.slice(mq.start, mq.end + 1), "only screen and (a: 1.3)");
  }

  const mqcStr = "not (a: 1.3)";
  const mqc = parseMediaCondition(mqcStr);
  if (isParserError(mqc)) {
    fail("unexpected parser error");
  } else {
    deepStrictEqual(mqcStr.slice(mqc.start, mqc.end + 1), "not (a: 1.3)");
  }

  const mqfStr = "(a: 1.3)";
  const mqf = parseMediaFeature(mqfStr);
  if (isParserError(mqf)) {
    fail("unexpected parser error");
  } else {
    deepStrictEqual(mqfStr.slice(mqf.start, mqf.end + 1), "a: 1.3");
  }
});
