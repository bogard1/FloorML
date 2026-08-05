import type { Token } from '../lexer/tokens'

/**
 * Reconstructs the exact original source text from a token stream — the
 * lossless round-trip invariant ("cstToText(cst) === originalText") the
 * patching strategy depends on. Every token carries its own leading trivia
 * (whitespace + comments), so concatenating them in order recovers the
 * original bytes exactly, including trailing trivia captured by the EOF token.
 */
export function tokensToText(tokens: Token[]): string {
  return tokens
    .map(
      (token) => token.leadingTrivia.map((trivia) => trivia.text).join('') + token.text,
    )
    .join('')
}
