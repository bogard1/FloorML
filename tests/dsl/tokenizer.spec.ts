import { describe, expect, it } from 'vitest'
import { tokenize } from '@dsl/lexer/tokenizer'
import type { Token } from '@dsl/lexer/tokens'

function reconstruct(tokens: Token[]): string {
  return tokens
    .map((t) => t.leadingTrivia.map((tr) => tr.text).join('') + t.text)
    .join('')
}

describe('tokenize', () => {
  it('produces the expected token kinds/text for the canonical example', () => {
    const source = `project "Casa" {\n  units: mm\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n  }\n}\n`
    const { tokens, diagnostics } = tokenize(source)
    expect(diagnostics).toEqual([])

    const significant = tokens.filter((t) => t.kind !== 'eof')
    expect(significant.map((t) => [t.kind, t.text])).toEqual([
      ['identifier', 'project'],
      ['string', '"Casa"'],
      ['punctuation', '{'],
      ['identifier', 'units'],
      ['punctuation', ':'],
      ['identifier', 'mm'],
      ['identifier', 'room'],
      ['identifier', 'living'],
      ['punctuation', '{'],
      ['identifier', 'at'],
      ['punctuation', ':'],
      ['number', '0'],
      ['punctuation', ','],
      ['number', '0'],
      ['identifier', 'size'],
      ['punctuation', ':'],
      ['number', '5000'],
      ['identifier', 'x'],
      ['number', '4000'],
      ['punctuation', '}'],
      ['punctuation', '}'],
    ])
  })

  it('is lossless: reconstructing text from tokens + trivia equals the original source', () => {
    const source = `// comment\nproject "P" { // trailing\n  units: mm\n}\n`
    const { tokens } = tokenize(source)
    expect(reconstruct(tokens)).toBe(source)
  })

  it('lexes numbers with unit suffixes as a single token', () => {
    const { tokens } = tokenize('5000mm 90deg 1.5m')
    const significant = tokens.filter((t) => t.kind !== 'eof')
    expect(significant.map((t) => t.text)).toEqual(['5000mm', '90deg', '1.5m'])
    expect(significant.every((t) => t.kind === 'number')).toBe(true)
  })

  it('parses block comments spanning multiple lines', () => {
    const source = 'project /* a\nb */ "P" {}'
    const { tokens, diagnostics } = tokenize(source)
    expect(diagnostics).toEqual([])
    const stringToken = tokens.find((t) => t.kind === 'string')!
    const blockComment = stringToken.leadingTrivia.find((t) => t.kind === 'block-comment')
    expect(blockComment?.text).toBe('/* a\nb */')
  })

  it('reports an unterminated string with an error diagnostic', () => {
    const { diagnostics } = tokenize('label: "unterminated\n')
    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.severity).toBe('error')
    expect(diagnostics[0]?.message).toMatch(/Unterminated/)
  })

  it('reports an unterminated block comment with an error diagnostic', () => {
    const { diagnostics } = tokenize('/* never closed')
    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.message).toMatch(/Unterminated/)
  })

  it('reports unexpected characters but keeps tokenizing', () => {
    const { tokens, diagnostics } = tokenize('room @ living')
    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.message).toMatch(/Unexpected character/)
    const significant = tokens.filter((t) => t.kind !== 'eof')
    expect(significant.map((t) => t.text)).toEqual(['room', '@', 'living'])
  })

  it('tracks line/column numbers correctly across newlines', () => {
    const { tokens } = tokenize('room\n  living')
    const livingToken = tokens.find((t) => t.text === 'living')!
    expect(livingToken.range.start).toEqual({ index: 7, line: 2, column: 3 })
  })

  it('always terminates with an EOF token', () => {
    const { tokens } = tokenize('room living {}')
    expect(tokens.at(-1)?.kind).toBe('eof')
  })

  it('lexes negative numbers (with or without a unit suffix) as a single token', () => {
    const { tokens, diagnostics } = tokenize('-15300, -16950mm')
    expect(diagnostics).toEqual([])
    const significant = tokens.filter((t) => t.kind !== 'eof' && t.kind !== 'punctuation')
    expect(significant.map((t) => [t.kind, t.text])).toEqual([
      ['number', '-15300'],
      ['number', '-16950mm'],
    ])
  })

  it('does not treat a bare "-" (not followed by a digit) as part of a number', () => {
    const { tokens, diagnostics } = tokenize('- 5')
    expect(diagnostics).toHaveLength(1)
    expect(diagnostics[0]?.message).toMatch(/Unexpected character/)
    const significant = tokens.filter((t) => t.kind !== 'eof')
    expect(significant.map((t) => t.text)).toEqual(['-', '5'])
  })
})
