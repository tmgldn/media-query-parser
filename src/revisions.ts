import type { ParserErrId, ParserError } from "./utils.ts";

/** A dated grammar revision in `mq${level}@${YYYY-MM-DD}` format. */
export type DatedRevision =
  | "mq3@2012-06-19"
  | "mq4@2014-06-05"
  | "mq4@2016-01-26"
  | "mq4@2017-09-05"
  | "mq4@2020-07-21"
  | "mq4@2021-12-25"
  | "mq3@2022-04-05"
  | "mq3@2024-05-21"
  | "mq4@2026-02-19"
  | "mq5@2026-02-19";

/** A supported grammar revision, or `"latest"` for the current parser behaviour. */
export type Revision = "latest" | DatedRevision;

export interface Grammar {
  modern: boolean;
  allowOrAfterType: boolean;
  allowNegativeRange: boolean;
  allowBareValue: boolean;
  allowDecimalRatio: boolean;
  allowEmptyFunction: boolean;
  requireWhitespace: boolean;
  reservedMediaTypes: ReadonlySet<string>;
}

const GRAMMARS = {
  "mq3@2012-06-19": {
    modern: false,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: true,
    allowDecimalRatio: false,
    allowEmptyFunction: true,
    requireWhitespace: false,
    reservedMediaTypes: new Set<string>(),
  },
  "mq4@2014-06-05": {
    modern: true,
    allowOrAfterType: true,
    allowNegativeRange: false,
    allowBareValue: true,
    allowDecimalRatio: false,
    allowEmptyFunction: false,
    requireWhitespace: true,
    reservedMediaTypes: new Set(["only", "not", "and", "or"]),
  },
  "mq4@2016-01-26": {
    modern: true,
    allowOrAfterType: false,
    allowNegativeRange: false,
    allowBareValue: true,
    allowDecimalRatio: false,
    allowEmptyFunction: false,
    requireWhitespace: true,
    reservedMediaTypes: new Set(["only", "not", "and", "or"]),
  },
  "mq4@2017-09-05": {
    modern: true,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: true,
    allowDecimalRatio: false,
    allowEmptyFunction: false,
    requireWhitespace: true,
    reservedMediaTypes: new Set(["only", "not", "and", "or"]),
  },
  "mq4@2020-07-21": {
    modern: true,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: false,
    allowDecimalRatio: true,
    allowEmptyFunction: false,
    requireWhitespace: true,
    reservedMediaTypes: new Set(["only", "not", "and", "or"]),
  },
  "mq4@2021-12-25": {
    modern: true,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: false,
    allowDecimalRatio: true,
    allowEmptyFunction: true,
    requireWhitespace: true,
    reservedMediaTypes: new Set(["only", "not", "and", "or"]),
  },
  "mq3@2022-04-05": {
    modern: false,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: true,
    allowDecimalRatio: false,
    allowEmptyFunction: true,
    requireWhitespace: false,
    reservedMediaTypes: new Set<string>(),
  },
  "mq3@2024-05-21": {
    modern: false,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: true,
    allowDecimalRatio: false,
    allowEmptyFunction: true,
    requireWhitespace: false,
    reservedMediaTypes: new Set(["only", "not", "and", "or"]),
  },
  "mq4@2026-02-19": {
    modern: true,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: false,
    allowDecimalRatio: true,
    allowEmptyFunction: true,
    requireWhitespace: true,
    reservedMediaTypes: new Set(["only", "not", "and", "or", "layer"]),
  },
  "mq5@2026-02-19": {
    modern: true,
    allowOrAfterType: false,
    allowNegativeRange: true,
    allowBareValue: false,
    allowDecimalRatio: true,
    allowEmptyFunction: true,
    requireWhitespace: true,
    reservedMediaTypes: new Set(["only", "not", "and", "or", "layer"]),
  },
} satisfies Record<DatedRevision, Grammar>;

/** Supported dated revisions, ordered from oldest to newest by publication date. */
export const REVISIONS: readonly DatedRevision[] = Object.keys(GRAMMARS) as DatedRevision[];

/** Options shared by all four parse functions. */
export interface ParseOptions {
  /**
   * Grammar revision to apply. Defaults to `"latest"`. Unknown keys throw at runtime.
   * Dated revisions use normative grammar, not merely proposed corrections.
   */
  revision?: Revision;
}

export type RevisionErrId = Extract<
  ParserErrId,
  "INVALID_QUERY" | "INVALID_CONDITION" | "INVALID_FEATURE"
>;

export interface ParseContext {
  grammar: Grammar;
  errid: RevisionErrId;
  error?: ParserError;
}

export const createParseContext = (
  options: ParseOptions | undefined,
  errid: RevisionErrId,
): ParseContext | undefined => {
  const revision = options?.revision === undefined ? "latest" : options.revision;
  if (revision === "latest") return undefined;

  // biome-ignore lint/suspicious/noPrototypeBuiltins: Object.hasOwn is unavailable in Node 11.
  if (!Object.prototype.hasOwnProperty.call(GRAMMARS, revision)) {
    throw new Error(`Unknown revision: ${String(revision)}`);
  }
  return { grammar: GRAMMARS[revision], errid };
};

export const recordRevisionError = (
  context: ParseContext | undefined,
  start: number,
  end: number,
): void => {
  if (context && !context.error) {
    context.error = { _errid: context.errid, start, end };
  }
};
