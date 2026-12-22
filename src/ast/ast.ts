import { type ParseContext, recordRevisionError } from "../revisions.ts";
import type {
  BooleanFeatureNode,
  ConditionNode,
  ConditionWithoutOrNode,
  DoubleRangeFeatureNode,
  FeatureNode,
  GeneralEnclosedNode,
  InParensNode,
  NumericValueNode,
  ParserToken,
  PlainFeatureNode,
  QueryListNode,
  QueryNode,
  RatioNode,
  SingleRangeFeatureNode,
  ValueNode,
} from "../utils.ts";
import { at as atPonyfill } from "../utils.ts";

/**
 * indexes into tokens when a successful match guarantees the token exists
 * (noUncheckedIndexedAccess otherwise types index access as possibly-undefined)
 *
 * delegates to the `at` ponyfill from utils, so the CommonJS build can support
 * runtimes that predate `Array.prototype.at`
 */
const at = <T>(ts: T[], index: number): T => atPonyfill(ts, index) as T;

export type Match<T> = { t: T; i: number } | undefined;

const LT = "<".codePointAt(0);
const GT = ">".codePointAt(0);
const EQ = "=".codePointAt(0);
const SLASH = "/".codePointAt(0);

type Eq = { t: "eq" };
const matchEq = (ts: ParserToken[], i = 0): Match<Eq> => {
  const a = at(ts, i);
  if (a?._t === "delim" && a.value === EQ) {
    return { t: { t: "eq" }, i: i + 1 };
  }
};

type Lt = { t: "lt"; isIncl: boolean };
const matchLt = (ts: ParserToken[], i = 0): Match<Lt> => {
  const a = at(ts, i);
  if (a?._t === "delim" && a.value === LT) {
    const b = at(ts, i + 1);
    const isIncl = b?._t === "delim" && b.value === EQ && !b.isAfterSpace;
    return { t: { t: "lt", isIncl }, i: i + (isIncl ? 2 : 1) };
  }
};

type Gt = { t: "gt"; isIncl: boolean };
const matchGt = (ts: ParserToken[], i = 0): Match<Gt> => {
  const a = at(ts, i);
  if (a?._t === "delim" && a.value === GT) {
    const b = at(ts, i + 1);
    const isIncl = b?._t === "delim" && b.value === EQ && !b.isAfterSpace;
    return { t: { t: "gt", isIncl }, i: i + (isIncl ? 2 : 1) };
  }
};

const matchComparison = (ts: ParserToken[], i = 0): Match<Lt | Gt | Eq> =>
  matchLt(ts, i) ?? matchGt(ts, i) ?? matchEq(ts, i);

const matchRatio = (ts: ParserToken[], i = 0): Match<RatioNode> => {
  const a = at(ts, i);
  if (a?._t === "number" && a.value >= 0) {
    const b = at(ts, i + 1);
    if (b?._t === "delim" && b.value === SLASH) {
      const c = at(ts, i + 2);
      if (c?._t === "number" && c.value >= 0) {
        return {
          t: { _t: "ratio", left: a.value, right: c.value, start: a.start, end: c.end },
          i: i + 3,
        };
      }
    }
  }
};

const matchNumericValue = (ts: ParserToken[], i = 0): Match<NumericValueNode> => {
  const a = matchRatio(ts, i);
  if (a) return a;

  const b = at(ts, i);
  if (b && (b._t === "number" || b._t === "dimension")) {
    const n: NumericValueNode =
      b._t === "number"
        ? { _t: "number", value: b.value, flag: b.flag, start: b.start, end: b.end }
        : { _t: "dimension", value: b.value, unit: b.unit, start: b.start, end: b.end };

    return { t: n, i: i + 1 };
  }
};

const matchValue = (ts: ParserToken[], i = 0): Match<ValueNode> => {
  const a = matchNumericValue(ts, i);
  if (a) return a;

  const b = at(ts, i);
  if (b?._t === "ident") {
    return { t: { _t: "ident", value: b.value, start: b.start, end: b.end }, i: i + 1 };
  }
};

const matchRange = (
  ts: ParserToken[],
  i = 0,
): Match<SingleRangeFeatureNode | DoubleRangeFeatureNode> => {
  const a = matchValue(ts, i);
  if (a) {
    const b = matchComparison(ts, a.i);
    if (b) {
      const c = matchValue(ts, b.i);
      if (c) {
        const d = matchLt(ts, c.i) ?? matchGt(ts, c.i);
        if (d) {
          const e = matchValue(ts, d.i);
          if (e && c.t._t === "ident" && a.t._t !== "ident" && e.t._t !== "ident") {
            if (b.t.t === "lt" && d.t.t === "lt") {
              return {
                t: {
                  _t: "feature",
                  context: "range",
                  ops: 2,
                  feature: c.t.value,
                  minValue: a.t,
                  minOp: b.t.isIncl ? "<=" : "<",
                  maxOp: d.t.isIncl ? "<=" : "<",
                  maxValue: e.t,
                  start: a.t.start,
                  end: e.t.end,
                },
                i: e.i,
              };
            }
            if (b.t.t === "gt" && d.t.t === "gt") {
              return {
                t: {
                  _t: "feature",
                  context: "range",
                  ops: 2,
                  feature: c.t.value,
                  minValue: e.t,
                  minOp: d.t.isIncl ? "<=" : "<",
                  maxOp: b.t.isIncl ? "<=" : "<",
                  maxValue: a.t,
                  start: a.t.start,
                  end: e.t.end,
                },
                i: e.i,
              };
            }
          }
        }

        let op: "=" | "<" | "<=" | ">" | ">=" = "=";
        if (b.t.t === "lt") {
          op = b.t.isIncl ? "<=" : "<";
        } else if (b.t.t === "gt") {
          op = b.t.isIncl ? ">=" : ">";
        }

        if (a.t._t === "ident" && c.t._t !== "ident") {
          return {
            t: {
              _t: "feature",
              context: "range",
              feature: a.t.value,
              ops: 1,
              op,
              value: c.t,
              start: a.t.start,
              end: c.t.end,
            },
            i: c.i,
          };
        }
        if (c.t._t === "ident" && a.t._t !== "ident") {
          let flippedOp: typeof op = "=";
          if (op === "<") flippedOp = ">";
          else if (op === "<=") flippedOp = ">=";
          else if (op === ">") flippedOp = "<";
          else if (op === ">=") flippedOp = "<=";

          return {
            t: {
              _t: "feature",
              context: "range",
              feature: c.t.value,
              ops: 1,
              op: flippedOp,
              value: a.t,
              start: a.t.start,
              end: c.t.end,
            },
            i: c.i,
          };
        }
      }
    }
  }
};

export const matchPlain = (ts: ParserToken[], i = 0): Match<PlainFeatureNode> => {
  const a = at(ts, i);
  if (a?._t === "ident") {
    const b = at(ts, i + 1);
    if (b?._t === "colon") {
      const c = matchValue(ts, i + 2);
      if (c) {
        return {
          t: {
            _t: "feature",
            context: "value",
            feature: a.value,
            value: c.t,
            start: a.start,
            end: c.t.end,
          },
          i: c.i,
        };
      }
    }
  }
};

export const matchBoolean = (ts: ParserToken[], i = 0): Match<BooleanFeatureNode> => {
  const a = at(ts, i);
  if (a?._t === "ident") {
    return {
      t: { _t: "feature", context: "boolean", feature: a.value, start: a.start, end: a.end },
      i: i + 1,
    };
  }
};

const getFeatureValues = (feature: FeatureNode): ValueNode[] => {
  if (feature.context === "boolean") return [];
  if (feature.context === "value") return [feature.value];
  return feature.ops === 1 ? [feature.value] : [feature.minValue, feature.maxValue];
};

const recordFeatureRevisionError = (
  ts: ParserToken[],
  tokenStart: number,
  tokenEnd: number,
  feature: FeatureNode,
  context: ParseContext | undefined,
): boolean => {
  if (!context) return false;
  if (!context.grammar.modern && feature.context === "range") {
    recordRevisionError(context, feature.start, feature.end);
    return true;
  }

  for (const value of getFeatureValues(feature)) {
    if (
      feature.context === "range" &&
      !context.grammar.allowNegativeRange &&
      (value._t === "number" || value._t === "dimension") &&
      value.value < 0
    ) {
      recordRevisionError(context, value.start, value.end);
      return true;
    }
    if (value._t === "ratio" && !context.grammar.allowDecimalRatio) {
      for (let tokenIndex = tokenStart + 1; tokenIndex < tokenEnd; tokenIndex += 1) {
        const token = at(ts, tokenIndex);
        if (
          token._t === "number" &&
          token.flag === "number" &&
          token.start >= value.start &&
          token.end <= value.end
        ) {
          recordRevisionError(context, value.start, value.end);
          return true;
        }
      }
    }
  }
  return false;
};

export const matchFeature = (
  ts: ParserToken[],
  i = 0,
  context?: ParseContext,
): Match<FeatureNode> => {
  const a = at(ts, i);
  if (a?._t === "(") {
    const b = matchPlain(ts, i + 1) ?? matchRange(ts, i + 1) ?? matchBoolean(ts, i + 1);
    if (b) {
      const c = at(ts, b.i);
      if (c?._t === ")") {
        if (recordFeatureRevisionError(ts, i, b.i, b.t, context)) return undefined;
        return { t: b.t, i: b.i + 1 };
      }
    }
  }
};

export const matchGeneralEnclosed = (
  ts: ParserToken[],
  i = 0,
  context?: ParseContext,
): Match<GeneralEnclosedNode> => {
  const a = at(ts, i);
  if (a && (a._t === "function" || a._t === "(")) {
    const stack: Array<"(" | "[" | "{"> = ["("];
    let emptyFunction: { start: number; end: number } | undefined;
    if (context && a._t === "function" && !context.grammar.allowEmptyFunction) {
      const close = at(ts, i + 1);
      if (close?._t === ")") emptyFunction = { start: a.start, end: close.end };
    }
    let j = i + 1;
    let b = at(ts, j);
    cycle: while (b) {
      switch (b._t) {
        case "function":
        case "(": {
          if (b._t === "function" && context && !context.grammar.allowEmptyFunction) {
            const close = at(ts, j + 1);
            if (close?._t === ")") emptyFunction = { start: b.start, end: close.end };
          }
          stack.push("(");
          break;
        }
        case "{":
        case "[": {
          stack.push(b._t);
          break;
        }
        case ")": {
          if (at(stack, -1) === "(") {
            stack.pop();
          }
          if (stack.length === 0) {
            break cycle;
          }
          break;
        }
        case "]": {
          if (at(stack, -1) === "[") {
            stack.pop();
          }
          break;
        }
        case "}": {
          if (at(stack, -1) === "{") {
            stack.pop();
          }
          break;
        }
      }
      b = at(ts, ++j);
    }
    if (stack.length === 0) {
      const end = at(ts, j).end;
      if (
        context &&
        a._t === "function" &&
        context.grammar.requireWhitespace &&
        (a.value === "not" || a.value === "only")
      ) {
        recordRevisionError(context, a.start, end);
        return undefined;
      }
      if (emptyFunction) {
        recordRevisionError(context, emptyFunction.start, emptyFunction.end);
        return undefined;
      }
      if (context && !context.grammar.allowBareValue && a._t === "(") {
        const name = at(ts, i + 1);
        if (name?._t === "ident") {
          const value = matchValue(ts, i + 2);
          if (value && value.i === j) {
            recordRevisionError(context, name.start, at(ts, value.i - 1).end);
            return undefined;
          }
        }
      }
      return {
        t: {
          _t: "general-enclosed",
          tokens: ts.slice(i, j + 1),
          start: a.start,
          end,
        },
        i: j + 1,
      };
    }
  }
};

export const matchInParens = (
  ts: ParserToken[],
  i = 0,
  context?: ParseContext,
): Match<InParensNode> => {
  const a = matchFeature(ts, i, context);
  if (context?.error) return undefined;
  if (a) {
    return { t: { _t: "in-parens", node: a.t }, i: a.i };
  }

  const b = at(ts, i);
  if (context && !context.grammar.modern) {
    const enclosed = matchGeneralEnclosed(ts, i);
    if (enclosed) recordRevisionError(context, enclosed.t.start, enclosed.t.end);
    return undefined;
  }

  if (b?._t === "(") {
    const c = matchCondition(ts, i + 1, context);
    if (c) {
      const d = at(ts, c.i);
      if (d?._t === ")") {
        return { t: { _t: "in-parens", node: c.t }, i: c.i + 1 };
      }
    }
  }

  if (context?.error) return undefined;
  const e = matchGeneralEnclosed(ts, i, context);
  if (e) {
    return { t: { _t: "in-parens", node: e.t }, i: e.i };
  }
};

export const matchOr = (ts: ParserToken[], i = 0, context?: ParseContext): Match<InParensNode> => {
  const a = at(ts, i);
  if (a?._t === "ident" && a.value === "or") {
    const next = at(ts, i + 1);
    const b = matchInParens(ts, i + 1, context);
    if (b) {
      if (context && !context.grammar.modern) {
        recordRevisionError(context, a.start, at(ts, b.i - 1).end);
        return undefined;
      }
      if (context?.grammar.requireWhitespace && (!a.isAfterSpace || !next?.isAfterSpace)) {
        recordRevisionError(context, a.start, a.end);
        return undefined;
      }
      return { t: b.t, i: b.i };
    }
  }
};
export const matchAnd = (ts: ParserToken[], i = 0, context?: ParseContext): Match<InParensNode> => {
  const a = at(ts, i);
  if (a?._t === "ident" && a.value === "and") {
    const next = at(ts, i + 1);
    const b = matchInParens(ts, i + 1, context);
    if (b) {
      if (context?.grammar.requireWhitespace && (!a.isAfterSpace || !next?.isAfterSpace)) {
        recordRevisionError(context, a.start, a.end);
        return undefined;
      }
      return { t: b.t, i: b.i };
    }
  }
};
export const matchNot = (ts: ParserToken[], i = 0, context?: ParseContext): Match<InParensNode> => {
  const a = at(ts, i);
  if (a?._t === "ident" && a.value === "not") {
    const next = at(ts, i + 1);
    const b = matchInParens(ts, i + 1, context);
    if (b) {
      if (context && !context.grammar.modern) {
        recordRevisionError(context, a.start, at(ts, b.i - 1).end);
        return undefined;
      }
      if (context?.grammar.requireWhitespace && !next?.isAfterSpace) {
        recordRevisionError(context, a.start, a.end);
        return undefined;
      }
      return { t: b.t, i: b.i };
    }
  }
};

export const matchCondition = (
  ts: ParserToken[],
  i = 0,
  context?: ParseContext,
): Match<ConditionNode> => {
  const a = matchNot(ts, i, context);
  if (a) {
    return {
      t: {
        _t: "condition",
        op: "not",
        nodes: [a.t],
        start: at(ts, i).start,
        end: at(ts, a.i - 1).end,
      },
      i: a.i,
    };
  } else {
    const b = matchInParens(ts, i, context);
    if (b) {
      const c = matchAnd(ts, b.i, context);
      if (c) {
        const expressions: InParensNode[] = [c.t];
        let lastI = c.i;
        let next = matchAnd(ts, c.i, context);
        while (next) {
          expressions.push(next.t);
          lastI = next.i;
          next = matchAnd(ts, next.i, context);
        }
        return {
          t: {
            _t: "condition",
            op: "and",
            nodes: [b.t, ...expressions],
            start: at(ts, i).start,
            end: at(ts, lastI - 1).end,
          },
          i: lastI,
        };
      }
      const d = matchOr(ts, b.i, context);
      if (d) {
        const expressions: InParensNode[] = [d.t];
        let lastI = d.i;
        let next = matchOr(ts, d.i, context);
        while (next) {
          expressions.push(next.t);
          lastI = next.i;
          next = matchOr(ts, next.i, context);
        }
        return {
          t: {
            _t: "condition",
            op: "or",
            nodes: [b.t, ...expressions],
            start: at(ts, i).start,
            end: at(ts, lastI - 1).end,
          },
          i: lastI,
        };
      }
      return {
        t: {
          _t: "condition",
          op: "and",
          nodes: [b.t],
          start: at(ts, i).start,
          end: at(ts, b.i - 1).end,
        },
        i: b.i,
      };
    }
  }
};

export const matchConditionWithoutOr = (
  ts: ParserToken[],
  i = 0,
  context?: ParseContext,
): Match<ConditionWithoutOrNode> => {
  const a = matchNot(ts, i, context);
  if (a) {
    return {
      t: {
        _t: "condition",
        op: "not",
        nodes: [a.t],
        start: at(ts, i).start,
        end: at(ts, a.i - 1).end,
      },
      i: a.i,
    };
  } else {
    const b = matchInParens(ts, i, context);
    if (b) {
      const c = matchAnd(ts, b.i, context);
      if (c) {
        const expressions: InParensNode[] = [c.t];
        let lastI = c.i;
        let next = matchAnd(ts, c.i, context);
        while (next) {
          expressions.push(next.t);
          lastI = next.i;
          next = matchAnd(ts, next.i, context);
        }
        return {
          t: {
            _t: "condition",
            op: "and",
            nodes: [b.t, ...expressions],
            start: at(ts, i).start,
            end: at(ts, lastI - 1).end,
          },
          i: lastI,
        };
      }
      return {
        t: {
          _t: "condition",
          op: "and",
          nodes: [b.t],
          start: at(ts, i).start,
          end: at(ts, b.i - 1).end,
        },
        i: b.i,
      };
    }
  }
};

/** https://www.w3.org/TR/2026/WD-mediaqueries-5-20260219/#ref-for-typedef-media-type%E2%91%A0 */
const RESERVED_MEDIA_TYPE_KEYWORDS = new Set(["only", "not", "and", "or", "layer"]);

const matchTypeCondition = (
  ts: ParserToken[],
  i: number,
  context: ParseContext | undefined,
): Match<ConditionNode> =>
  context?.grammar.allowOrAfterType
    ? matchCondition(ts, i, context)
    : matchConditionWithoutOr(ts, i, context);

const hasTrailingOr = (
  ts: ParserToken[],
  i: number,
  context: ParseContext | undefined,
): boolean => {
  if (!context || context.grammar.allowOrAfterType) return false;
  const token = at(ts, i);
  if (token?._t === "ident" && token.value === "or") {
    const operand = matchOr(ts, i, context);
    if (operand || context.error) {
      if (!context.error) recordRevisionError(context, token.start, token.end);
      return true;
    }
  }
  return false;
};

const hasValidQueryAndWhitespace = (
  and: ParserToken,
  next: ParserToken | undefined,
  context: ParseContext | undefined,
): boolean => {
  if (context?.grammar.requireWhitespace && (!and.isAfterSpace || !next?.isAfterSpace)) {
    recordRevisionError(context, and.start, and.end);
    return false;
  }
  return true;
};

function isCompleteQueryWithoutReserved(ts: ParserToken[], context: ParseContext): boolean {
  const probeContext: ParseContext = {
    grammar: { ...context.grammar, reservedMediaTypes: new Set<string>() },
    errid: context.errid,
  };
  const probe = matchQuery(ts, probeContext);
  if (probeContext.error) {
    recordRevisionError(context, probeContext.error.start, probeContext.error.end);
  }
  return probe !== undefined && probe.i === ts.length && !probeContext.error;
}

export const matchQuery = (ts: ParserToken[], context?: ParseContext): Match<QueryNode> => {
  const a = matchCondition(ts, 0, context);
  if (context?.error) return undefined;
  if (a) {
    return { t: { _t: "query", condition: a.t, start: 0, end: at(ts, a.i - 1).end }, i: a.i };
  } else {
    const b = at(ts, 0);
    if (b?._t === "ident") {
      const reserved = context ? context.grammar.reservedMediaTypes : RESERVED_MEDIA_TYPE_KEYWORDS;
      if (b.value === "not" || b.value === "only") {
        const c = at(ts, 1);
        if (c?._t === "ident") {
          if (reserved.has(c.value)) {
            if (context && isCompleteQueryWithoutReserved(ts, context)) {
              recordRevisionError(context, c.start, c.end);
            }
            return undefined;
          }
          if (context?.grammar.requireWhitespace && !c.isAfterSpace) {
            recordRevisionError(context, b.start, b.end);
            return undefined;
          }
          const d = at(ts, 2);
          if (d?._t === "ident" && d.value === "and") {
            const e = matchTypeCondition(ts, 3, context);
            if (context?.error) return undefined;
            if (e) {
              if (!hasValidQueryAndWhitespace(d, at(ts, 3), context)) return undefined;
              if (hasTrailingOr(ts, e.i, context)) return undefined;
              return {
                t: {
                  _t: "query",
                  prefix: b.value,
                  type: c.value,
                  condition: e.t,
                  start: 0,
                  end: at(ts, e.i - 1).end,
                },
                i: e.i,
              };
            }
          }
          return { t: { _t: "query", type: c.value, prefix: b.value, start: 0, end: c.end }, i: 2 };
        }
      }

      if (reserved.has(b.value)) {
        if (context && isCompleteQueryWithoutReserved(ts, context)) {
          recordRevisionError(context, b.start, b.end);
        }
        return undefined;
      }
      const f = at(ts, 1);
      if (f?._t === "ident" && f.value === "and") {
        const g = matchTypeCondition(ts, 2, context);
        if (context?.error) return undefined;
        if (g) {
          if (!hasValidQueryAndWhitespace(f, at(ts, 2), context)) return undefined;
          if (hasTrailingOr(ts, g.i, context)) return undefined;
          return {
            t: { _t: "query", condition: g.t, type: b.value, start: 0, end: at(ts, g.i - 1).end },
            i: g.i,
          };
        }
      }
      return { t: { _t: "query", type: b.value, start: 0, end: b.end }, i: 1 };
    }
  }
};

export const matchQueryList = (
  parsingTokens: ParserToken[],
  context?: ParseContext,
): QueryListNode => {
  const mediaQueriesParserTokens = splitMediaQueryList(parsingTokens);

  if (mediaQueriesParserTokens.length === 1 && mediaQueriesParserTokens[0]?.length === 0) {
    // '@media {' is fine, treat as all
    return { _t: "query-list", nodes: [{ _t: "query", type: "all", start: 0, end: 0 }] };
  } else {
    const qs: Array<QueryNode | undefined> = [];
    for (const mediaQueryParserTokens of mediaQueriesParserTokens) {
      const a = matchQuery(mediaQueryParserTokens, context);
      if (a && a.i === mediaQueryParserTokens.length) {
        qs.push(a.t);
      } else {
        qs.push(undefined);
      }
    }

    return { _t: "query-list", nodes: qs };
  }
};

export const splitMediaQueryList = (tokens: ParserToken[]): Array<ParserToken[]> => {
  const mediaQueriesParserTokens: ParserToken[][] = [[]];
  const stack: Array<")" | "]" | "}"> = [];
  for (const token of tokens) {
    if (token._t === "comma" && stack.length === 0) {
      mediaQueriesParserTokens.push([]);
    } else {
      switch (token._t) {
        case "function":
        case "(": {
          stack.push(")");
          break;
        }
        case "[": {
          stack.push("]");
          break;
        }
        case "{": {
          stack.push("}");
          break;
        }
        case ")":
        case "]":
        case "}": {
          const topOfStack = at(stack, -1);
          if (topOfStack === token._t) {
            stack.pop();
          }
          break;
        }
      }
      at(mediaQueriesParserTokens, -1).push(token);
    }
  }
  return mediaQueriesParserTokens;
};
