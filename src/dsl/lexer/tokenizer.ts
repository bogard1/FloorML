import { getDictionary } from '../../i18n/i18n'
import type { Diagnostic, Offset, SourceRange, Token, Trivia } from './tokens'
import { PUNCTUATION_CHARS } from './tokens'

export interface TokenizeResult {
  tokens: Token[]
  diagnostics: Diagnostic[]
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9'
}

function isIdentifierStart(ch: string): boolean {
  return /[A-Za-z_]/.test(ch)
}

function isIdentifierPart(ch: string): boolean {
  // Hyphens are allowed mid-identifier so enum values like "in-left" lex as one token.
  return /[A-Za-z0-9_-]/.test(ch)
}

class Cursor {
  index = 0
  line = 1
  column = 1
  private readonly source: string

  constructor(source: string) {
    this.source = source
  }

  get length(): number {
    return this.source.length
  }

  peek(lookahead = 0): string {
    const i = this.index + lookahead
    return i < this.source.length ? this.source[i]! : ''
  }

  atEnd(): boolean {
    return this.index >= this.source.length
  }

  offset(): Offset {
    return { index: this.index, line: this.line, column: this.column }
  }

  advance(): string {
    const ch = this.source[this.index]!
    this.index += 1
    if (ch === '\n') {
      this.line += 1
      this.column = 1
    } else {
      this.column += 1
    }
    return ch
  }

  rangeFrom(start: Offset): SourceRange {
    return { start, end: this.offset() }
  }
}

/** Tokenizes FloorML source into a flat, lossless token stream. */
export function tokenize(source: string): TokenizeResult {
  const t = getDictionary()
  const cursor = new Cursor(source)
  const tokens: Token[] = []
  const diagnostics: Diagnostic[] = []

  function collectTrivia(): Trivia[] {
    const trivia: Trivia[] = []
    for (;;) {
      if (cursor.atEnd()) break
      const ch = cursor.peek()

      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        const start = cursor.offset()
        let text = ''
        while (!cursor.atEnd()) {
          const c = cursor.peek()
          if (c !== ' ' && c !== '\t' && c !== '\r' && c !== '\n') break
          text += cursor.advance()
        }
        trivia.push({ kind: 'whitespace', text, range: cursor.rangeFrom(start) })
        continue
      }

      if (ch === '/' && cursor.peek(1) === '/') {
        const start = cursor.offset()
        let text = ''
        while (!cursor.atEnd() && cursor.peek() !== '\n') {
          text += cursor.advance()
        }
        trivia.push({ kind: 'line-comment', text, range: cursor.rangeFrom(start) })
        continue
      }

      if (ch === '/' && cursor.peek(1) === '*') {
        const start = cursor.offset()
        let text = ''
        text += cursor.advance() // '/'
        text += cursor.advance() // '*'
        let closed = false
        while (!cursor.atEnd()) {
          if (cursor.peek() === '*' && cursor.peek(1) === '/') {
            text += cursor.advance()
            text += cursor.advance()
            closed = true
            break
          }
          text += cursor.advance()
        }
        const range = cursor.rangeFrom(start)
        trivia.push({ kind: 'block-comment', text, range })
        if (!closed) {
          diagnostics.push({
            message: t.unterminatedBlockComment(),
            range,
            severity: 'error',
          })
        }
        continue
      }

      break
    }
    return trivia
  }

  function readString(): Token {
    const start = cursor.offset()
    let text = cursor.advance() // opening quote
    let closed = false
    while (!cursor.atEnd()) {
      const ch = cursor.peek()
      if (ch === '\n') break
      if (ch === '"') {
        text += cursor.advance()
        closed = true
        break
      }
      if (ch === '\\' && cursor.peek(1) !== '') {
        text += cursor.advance()
        text += cursor.advance()
        continue
      }
      text += cursor.advance()
    }
    const range = cursor.rangeFrom(start)
    if (!closed) {
      diagnostics.push({
        message: t.unterminatedString(),
        range,
        severity: 'error',
      })
    }
    return { kind: 'string', text, range, leadingTrivia: [] }
  }

  function readNumber(): Token {
    const start = cursor.offset()
    let text = ''
    // Coordinates (at:) may be negative; dimensions never are, but that's a
    // semantic rule (see domain/validation.ts), not a lexical one.
    if (cursor.peek() === '-') text += cursor.advance()
    while (!cursor.atEnd() && isDigit(cursor.peek())) text += cursor.advance()
    if (cursor.peek() === '.' && isDigit(cursor.peek(1))) {
      text += cursor.advance() // '.'
      while (!cursor.atEnd() && isDigit(cursor.peek())) text += cursor.advance()
    }
    // Optional trailing unit suffix (mm, cm, m, deg, ...), consumed as part of the
    // same token so the parser can validate/interpret it with a precise range.
    while (!cursor.atEnd() && /[A-Za-z]/.test(cursor.peek())) text += cursor.advance()
    return { kind: 'number', text, range: cursor.rangeFrom(start), leadingTrivia: [] }
  }

  function readIdentifier(): Token {
    const start = cursor.offset()
    let text = ''
    while (!cursor.atEnd() && isIdentifierPart(cursor.peek())) text += cursor.advance()
    return { kind: 'identifier', text, range: cursor.rangeFrom(start), leadingTrivia: [] }
  }

  function readPunctuation(): Token {
    const start = cursor.offset()
    const text = cursor.advance()
    return {
      kind: 'punctuation',
      text,
      range: cursor.rangeFrom(start),
      leadingTrivia: [],
    }
  }

  for (;;) {
    const leadingTrivia = collectTrivia()

    if (cursor.atEnd()) {
      const at = cursor.offset()
      tokens.push({
        kind: 'eof',
        text: '',
        range: { start: at, end: at },
        leadingTrivia,
      })
      break
    }

    const ch = cursor.peek()
    let token: Token

    if (isIdentifierStart(ch)) {
      token = readIdentifier()
    } else if (isDigit(ch) || (ch === '-' && isDigit(cursor.peek(1)))) {
      token = readNumber()
    } else if (ch === '"') {
      token = readString()
    } else if ((PUNCTUATION_CHARS as readonly string[]).includes(ch)) {
      token = readPunctuation()
    } else {
      const start = cursor.offset()
      const text = cursor.advance()
      const range = cursor.rangeFrom(start)
      diagnostics.push({
        message: t.unexpectedCharacter(text),
        range,
        severity: 'error',
      })
      token = { kind: 'punctuation', text, range, leadingTrivia: [] }
    }

    token.leadingTrivia = leadingTrivia
    tokens.push(token)
  }

  return { tokens, diagnostics }
}
