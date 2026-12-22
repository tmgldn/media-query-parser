import type { ParserErrId, ParserError } from "./utils.ts";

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

export type Revision = "latest" | DatedRevision;

export const REVISIONS: readonly DatedRevision[] = [
  "mq3@2012-06-19",
  "mq4@2014-06-05",
  "mq4@2016-01-26",
  "mq4@2017-09-05",
  "mq4@2020-07-21",
  "mq4@2021-12-25",
  "mq3@2022-04-05",
  "mq3@2024-05-21",
  "mq4@2026-02-19",
  "mq5@2026-02-19",
];

export interface ParseOptions {
  revision?: Revision;
}

export type RevisionErrId = Extract<
  ParserErrId,
  "INVALID_QUERY" | "INVALID_CONDITION" | "INVALID_FEATURE"
>;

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

export interface ParseContext {
  grammar: Grammar;
  errid: RevisionErrId;
  error?: ParserError;
}

const NO_RESERVED_MEDIA_TYPES: ReadonlySet<string> = new Set();
const MQ3_PC1_MEDIA_TYPES: ReadonlySet<string> = new Set(["only", "not", "and", "or"]);
const MQ4_MEDIA_TYPES: ReadonlySet<string> = new Set(["only", "not", "and", "or"]);
const LAYER_MEDIA_TYPES: ReadonlySet<string> = new Set(["only", "not", "and", "or", "layer"]);

const MQ3_GRAMMAR: Grammar = {
  modern: false,
  allowOrAfterType: false,
  allowNegativeRange: true,
  allowBareValue: true,
  allowDecimalRatio: false,
  allowEmptyFunction: true,
  requireWhitespace: false,
  reservedMediaTypes: NO_RESERVED_MEDIA_TYPES,
};

const MQ4_FPWD_GRAMMAR: Grammar = {
  modern: true,
  allowOrAfterType: true,
  allowNegativeRange: false,
  allowBareValue: true,
  allowDecimalRatio: false,
  allowEmptyFunction: false,
  requireWhitespace: true,
  reservedMediaTypes: MQ4_MEDIA_TYPES,
};

const MQ4_2016_GRAMMAR: Grammar = { ...MQ4_FPWD_GRAMMAR, allowOrAfterType: false };
const MQ4_2017_GRAMMAR: Grammar = { ...MQ4_2016_GRAMMAR, allowNegativeRange: true };
const MQ4_2020_GRAMMAR: Grammar = {
  ...MQ4_2017_GRAMMAR,
  allowBareValue: false,
  allowDecimalRatio: true,
};
const MQ4_2021_GRAMMAR: Grammar = { ...MQ4_2020_GRAMMAR, allowEmptyFunction: true };
const MQ4_2026_GRAMMAR: Grammar = { ...MQ4_2021_GRAMMAR, reservedMediaTypes: LAYER_MEDIA_TYPES };

const GRAMMARS: ReadonlyMap<string, Grammar> = new Map([
  ["mq3@2012-06-19", MQ3_GRAMMAR],
  ["mq4@2014-06-05", MQ4_FPWD_GRAMMAR],
  ["mq4@2016-01-26", MQ4_2016_GRAMMAR],
  ["mq4@2017-09-05", MQ4_2017_GRAMMAR],
  ["mq4@2020-07-21", MQ4_2020_GRAMMAR],
  ["mq4@2021-12-25", MQ4_2021_GRAMMAR],
  ["mq3@2022-04-05", MQ3_GRAMMAR],
  ["mq3@2024-05-21", { ...MQ3_GRAMMAR, reservedMediaTypes: MQ3_PC1_MEDIA_TYPES }],
  ["mq4@2026-02-19", MQ4_2026_GRAMMAR],
  ["mq5@2026-02-19", MQ4_2026_GRAMMAR],
]);

export const createParseContext = (
  options: ParseOptions | undefined,
  errid: RevisionErrId,
): ParseContext | undefined => {
  const revision = options?.revision === undefined ? "latest" : options.revision;
  if (revision === "latest") return undefined;

  const grammar = GRAMMARS.get(revision);
  if (grammar === undefined) {
    throw new Error(`Unknown revision: ${String(revision)}`);
  }
  return { grammar, errid };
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
