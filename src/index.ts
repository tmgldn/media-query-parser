/**!
 * media-query-parser: parse CSS media queries (spec-compliant).
 *
 * Create a JS object from a CSS media query list, and a CSS media query list
 * from a JS object. Invalid queries come back as a ParserError.
 *
 * @example
 *
 * ```ts
 * import { parseMediaQuery, isParserError } from "media-query-parser";
 *
 * const mq = parseMediaQuery("screen and (min-width: 768px)");
 * console.log(isParserError(mq) ? mq : stringify(mq));
 * // > screen and (min-width: 768px)
 * ```
 *
 * Tom Golden <oss@tmgldn.com> (https://tmgldn.com) | @license MIT
 */
import { matchCondition, matchFeature, matchQuery, matchQueryList } from "./ast/ast.ts";
import {
  generateCondition,
  generateFeature,
  generateQuery,
  generateQueryList,
  generateValue,
} from "./generator/generator.ts";
import { lexer } from "./lexer/lexer.ts";
import { createParseContext, type ParseOptions } from "./revisions.ts";
import {
  at,
  type ConditionNode,
  type FeatureNode,
  isParserError,
  type ParserError,
  type QueryListNode,
  type QueryNode,
  type ValueNode,
} from "./utils.ts";

/**
 * creates an AST from a **media-query-list** string; parses comma-separated media queries correctly
 *
 * Important:
 *
 * - Invalid children are replaced with `undefined`, except that a construct excluded by `options.revision` returns a `ParserError` for the whole list
 * - CSS syntax errors, such as an unterminated string, also return a `ParserError`
 *
 * @param options - Optional parsing options; `revision` defaults to `"latest"`.
 * @example
 * ```ts
 * console.log(parseMediaQueryList(`print, #invalid, (min-width: 1000px)`));
 * // {
 * //   _t: "query-list",
 * //   nodes: [
 * //     { _t: "query", type: "print", start: 0, end: 4 },
 * //     undefined,
 * //     {
 * //       _t: "query",
 * //       condition: {
 * //         _t: "condition",
 * //         op: "and",
 * //         nodes: [
 * //           {
 * //             _t: "in-parens",
 * //             node: {
 * //               _t: "feature",
 * //               context: "value",
 * //               feature: "min-width",
 * //               value: { _t: "dimension", value: 1000, unit: "px", start: 29, end: 34 },
 * //               start: 18,
 * //               end: 34,
 * //             },
 * //           },
 * //         ],
 * //         start: 17,
 * //         end: 35,
 * //       },
 * //       start: 0,
 * //       end: 35,
 * //     },
 * //   ],
 * // }
 * ```
 */
export const parseMediaQueryList = (
  str: string,
  options?: ParseOptions,
): QueryListNode | ParserError => {
  const context = createParseContext(options, "INVALID_QUERY");
  const tokens = lexer(str);
  if (isParserError(tokens)) return tokens;

  const result = matchQueryList(tokens, context);
  return context?.error ?? result;
};

/**
 * creates an AST from a **media-query** string
 *
 * @param options - Optional parsing options; `revision` defaults to `"latest"`.
 * @example
 * ```ts
 * console.log(parseMediaQuery(`screen and (monochrome)`));
 * // {
 * //   _t: "query",
 * //   condition: {
 * //     _t: "condition",
 * //     op: "and",
 * //     nodes: [
 * //       {
 * //         _t: "in-parens",
 * //         node: { _t: "feature", context: "boolean", feature: "monochrome", start: 12, end: 21 },
 * //       },
 * //     ],
 * //     start: 11,
 * //     end: 22,
 * //   },
 * //   type: "screen",
 * //   start: 0,
 * //   end: 22,
 * // }
 * ```
 */
export const parseMediaQuery = (str: string, options?: ParseOptions): QueryNode | ParserError => {
  const context = createParseContext(options, "INVALID_QUERY");
  const tokens = lexer(str);
  if (isParserError(tokens)) {
    return tokens;
  } else {
    const query = matchQuery(tokens, context);
    if (context?.error) return context.error;
    return query && query.i === tokens.length
      ? query.t
      : {
          _errid: "INVALID_QUERY",
          start: at(tokens, 0)?.start ?? 0,
          end: at(tokens, -1)?.end ?? 0,
        };
  }
};

/**
 * creates an AST from a **media-condition** string
 *
 * @param options - Optional parsing options; `revision` defaults to `"latest"`.
 * @example
 * ```ts
 * console.log(parseMediaCondition(`((aspect-ratio > 1/2) or (monochrome))`));
 * // {
 * //   _t: "condition",
 * //   op: "and",
 * //   nodes: [
 * //     {
 * //       _t: "in-parens",
 * //       node: {
 * //         _t: "condition",
 * //         op: "or",
 * //         nodes: [
 * //           {
 * //             _t: "in-parens",
 * //             node: {
 * //               _t: "feature",
 * //               context: "range",
 * //               feature: "aspect-ratio",
 * //               ops: 1,
 * //               op: ">",
 * //               value: { _t: "ratio", left: 1, right: 2, start: 17, end: 19 },
 * //               start: 2,
 * //               end: 19,
 * //             },
 * //           },
 * //           {
 * //             _t: "in-parens",
 * //             node: { _t: "feature", context: "boolean", feature: "monochrome", start: 26, end: 35 },
 * //           },
 * //         ],
 * //         start: 1,
 * //         end: 36,
 * //       },
 * //     },
 * //   ],
 * //   start: 0,
 * //   end: 37,
 * // }
 * ```
 */
export const parseMediaCondition = (
  str: string,
  options?: ParseOptions,
): ConditionNode | ParserError => {
  const context = createParseContext(options, "INVALID_CONDITION");
  const tokens = lexer(str);
  if (isParserError(tokens)) {
    return tokens;
  } else {
    const condition = matchCondition(tokens, 0, context);
    if (context?.error) return context.error;
    return condition && condition.i === tokens.length
      ? condition.t
      : {
          _errid: "INVALID_CONDITION",
          start: at(tokens, 0)?.start ?? 0,
          end: at(tokens, -1)?.end ?? 0,
        };
  }
};

/**
 * creates an AST from a **media-feature** string - including parentheses
 *
 * @param options - Optional parsing options; `revision` defaults to `"latest"`.
 * @example
 * ```ts
 * console.log(parseMediaFeature(`(min-width: 768px)`));
 * // {
 * //   _t: "feature",
 * //   context: "value",
 * //   feature: "min-width",
 * //   value: { _t: "dimension", value: 768, unit: "px", start: 12, end: 16 },
 * //   start: 1,
 * //   end: 16,
 * // }
 * ```
 */
export const parseMediaFeature = (
  str: string,
  options?: ParseOptions,
): FeatureNode | ParserError => {
  const context = createParseContext(options, "INVALID_FEATURE");
  const tokens = lexer(str);
  if (isParserError(tokens)) {
    return tokens;
  } else {
    const feature = matchFeature(tokens, 0, context);
    if (context?.error) return context.error;
    return feature && feature.i === tokens.length
      ? feature.t
      : {
          _errid: "INVALID_FEATURE",
          start: at(tokens, 0)?.start ?? 0,
          end: at(tokens, -1)?.end ?? 0,
        };
  }
};

/**
 * turns an AST into an equivalent string
 *
 * @example
 * ```ts
 * console.log(
 *   stringify({
 *     "_t": "query",
 *     "condition": {
 *       "_t": "condition",
 *       "op": "and",
 *       "nodes": [
 *         {
 *           "_t": "in-parens",
 *           "node": {
 *             "_t": "feature",
 *             "context": "boolean",
 *             "feature": "monochrome",
 *           }
 *         }
 *       ],
 *     },
 *     "type": "screen",
 *   })
 * );
 * // 'screen and (monochrome)'
 * ```
 */
export const stringify = (
  node: QueryListNode | QueryNode | ConditionNode | FeatureNode | ValueNode,
) => {
  switch (node._t) {
    case "query-list": {
      return generateQueryList(node);
    }
    case "query": {
      return generateQuery(node);
    }
    case "condition": {
      return generateCondition(node);
    }
    case "feature": {
      return generateFeature(node);
    }
    default: {
      return generateValue(node);
    }
  }
};

export type { DatedRevision, ParseOptions, Revision } from "./revisions.ts";
export { REVISIONS } from "./revisions.ts";
export * from "./utils.ts";
