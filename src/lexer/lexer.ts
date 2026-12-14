import { isParserError, type ParserError, type ParserToken } from "../utils.ts";
import { readCodepoints } from "./codepoints.ts";
import { convertToParserTokens } from "./process.ts";
import { codepointsToTokens } from "./tokens.ts";

export const lexer = (cssStr: string): ParserToken[] | ParserError => {
  const cssTokens = codepointsToTokens(readCodepoints(cssStr));
  return isParserError(cssTokens) ? cssTokens : convertToParserTokens(cssTokens);
};
