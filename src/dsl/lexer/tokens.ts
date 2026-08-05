export interface Offset {
  index: number
  line: number // 1-based
  column: number // 1-based
}

export interface SourceRange {
  start: Offset
  end: Offset
}

export type TriviaKind = 'whitespace' | 'line-comment' | 'block-comment'

export interface Trivia {
  kind: TriviaKind
  text: string
  range: SourceRange
}

export type TokenKind = 'identifier' | 'number' | 'string' | 'punctuation' | 'eof'

export interface Token {
  kind: TokenKind
  text: string
  range: SourceRange
  /** Whitespace and comments since the end of the previous token (or start of file). */
  leadingTrivia: Trivia[]
}

export type DiagnosticSeverity = 'error' | 'warning'

export interface Diagnostic {
  message: string
  range: SourceRange
  severity: DiagnosticSeverity
}

export const PUNCTUATION_CHARS = ['{', '}', ':', ','] as const
