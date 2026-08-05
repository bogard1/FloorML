import { tokenize } from '../lexer/tokenizer'
import type { Diagnostic, SourceRange, Token, TokenKind } from '../lexer/tokens'
import type {
  AngleValueCst,
  CoordinateValueCst,
  DeclarationCst,
  DeclarationKind,
  EnumValueCst,
  LengthValueCst,
  MemberCst,
  ProjectCst,
  PropertyCst,
  SizeValueCst,
  StringValueCst,
  ValueCst,
} from './cst'

export interface ParseResult {
  cst: ProjectCst
  tokens: Token[]
  diagnostics: Diagnostic[]
}

/** What kind of value a given property name accepts, per declaration context. */
type ValueKind = 'length' | 'angle' | 'string' | 'enum' | 'coordinate' | 'size'

const PROJECT_PROPERTIES: Record<string, ValueKind> = {
  units: 'enum',
  wallThickness: 'length',
}

const ROOM_PROPERTIES: Record<string, ValueKind> = {
  at: 'coordinate',
  size: 'size',
  label: 'string',
  wallThickness: 'length',
}

const OPENING_PROPERTIES: Record<string, ValueKind> = {
  wall: 'enum',
  offset: 'length',
  width: 'length',
  height: 'length',
  sill: 'length',
  swing: 'enum',
}

const FURNITURE_PROPERTIES: Record<string, ValueKind> = {
  type: 'enum',
  at: 'coordinate',
  size: 'size',
  rotation: 'angle',
  label: 'string',
}

const LENGTH_UNITS = new Set(['', 'mm', 'cm', 'm'])
const ANGLE_UNITS = new Set(['', 'deg'])

function rangeFrom(
  start: { range: SourceRange },
  end: { range: SourceRange },
): SourceRange {
  return { start: start.range.start, end: end.range.end }
}

export function parse(source: string): ParseResult {
  const { tokens, diagnostics: lexDiagnostics } = tokenize(source)
  const parser = new Parser(tokens, lexDiagnostics)
  const cst = parser.parseProject()
  return { cst, tokens, diagnostics: parser.diagnostics }
}

class Parser {
  private pos = 0
  private readonly tokens: Token[]
  readonly diagnostics: Diagnostic[]

  constructor(tokens: Token[], lexDiagnostics: Diagnostic[]) {
    this.tokens = tokens
    this.diagnostics = [...lexDiagnostics]
  }

  private current(): Token {
    return this.tokens[this.pos]!
  }

  private advance(): Token {
    const token = this.tokens[this.pos]!
    if (token.kind !== 'eof') this.pos += 1
    return token
  }

  private atEnd(): boolean {
    return this.current().kind === 'eof'
  }

  private check(kind: TokenKind, text?: string): boolean {
    const cur = this.current()
    return cur.kind === kind && (text === undefined || cur.text === text)
  }

  private missingToken(kind: TokenKind): Token {
    const at = this.current().range.start
    return { kind, text: '', range: { start: at, end: at }, leadingTrivia: [] }
  }

  private describeKind(kind: TokenKind): string {
    switch (kind) {
      case 'identifier':
        return 'un identificador'
      case 'number':
        return 'un número'
      case 'string':
        return 'una cadena de texto'
      case 'punctuation':
        return 'un símbolo'
      case 'eof':
        return 'el fin del archivo'
    }
  }

  private expect(kind: TokenKind, text?: string, message?: string): Token {
    if (this.check(kind, text)) return this.advance()
    const cur = this.current()
    const expected = text ? `"${text}"` : this.describeKind(kind)
    const found = cur.kind === 'eof' ? 'el fin del archivo' : `"${cur.text}"`
    this.diagnostics.push({
      message: message ?? `Se esperaba ${expected} pero se encontró ${found}`,
      range: cur.range,
      severity: 'error',
    })
    return this.missingToken(kind)
  }

  private expectIdentifierName(contextLabel: string): Token {
    return this.expect(
      'identifier',
      undefined,
      `Se esperaba un identificador para ${contextLabel}`,
    )
  }

  /** Parses block members (properties and/or nested declarations); every member starts with an identifier. */
  private parseMembers<T>(parseOne: () => T): T[] {
    const members: T[] = []
    while (!this.atEnd() && !this.check('punctuation', '}')) {
      if (!this.check('identifier')) {
        const cur = this.current()
        this.diagnostics.push({
          message: `Token inesperado "${cur.text || cur.kind}"`,
          range: cur.range,
          severity: 'error',
        })
        this.advance()
        continue
      }
      members.push(parseOne())
    }
    return members
  }

  parseProject(): ProjectCst {
    const keywordToken = this.expect(
      'identifier',
      'project',
      'Se esperaba la palabra clave "project" al inicio del archivo',
    )
    const nameToken = this.check('string') ? this.advance() : undefined
    const openBrace = this.expect('punctuation', '{')
    const members = this.parseMembers(() => this.parseProjectMember())
    const closeBrace = this.expect('punctuation', '}')

    if (!this.atEnd()) {
      const cur = this.current()
      this.diagnostics.push({
        message: `Contenido inesperado después del cierre del proyecto: "${cur.text}"`,
        range: cur.range,
        severity: 'error',
      })
    }

    return {
      kind: 'Project',
      keywordToken,
      nameToken,
      openBrace,
      members,
      closeBrace,
      range: rangeFrom(keywordToken, closeBrace),
    }
  }

  private parseProjectMember(): MemberCst {
    if (this.check('identifier', 'room')) return this.parseRoom()
    return this.parseProperty(PROJECT_PROPERTIES, 'el proyecto')
  }

  private parseRoom(): DeclarationCst {
    const keywordToken = this.advance()
    const idToken = this.expectIdentifierName('una habitación')
    const openBrace = this.expect('punctuation', '{')
    const members = this.parseMembers(() => this.parseRoomMember())
    const closeBrace = this.expect('punctuation', '}')
    return {
      kind: 'Room',
      keywordToken,
      idToken,
      openBrace,
      members,
      closeBrace,
      range: rangeFrom(keywordToken, closeBrace),
    }
  }

  private parseRoomMember(): MemberCst {
    if (this.check('identifier', 'door'))
      return this.parseSimpleDeclaration('Door', OPENING_PROPERTIES, 'una puerta')
    if (this.check('identifier', 'window'))
      return this.parseSimpleDeclaration('Window', OPENING_PROPERTIES, 'una ventana')
    if (this.check('identifier', 'furniture'))
      return this.parseSimpleDeclaration('Furniture', FURNITURE_PROPERTIES, 'un mueble')
    if (this.check('identifier', 'closet'))
      return this.parseSimpleDeclaration('Closet', FURNITURE_PROPERTIES, 'un clóset')
    return this.parseProperty(ROOM_PROPERTIES, 'una habitación')
  }

  private parseSimpleDeclaration(
    kind: DeclarationKind,
    schema: Record<string, ValueKind>,
    contextLabel: string,
  ): DeclarationCst {
    const keywordToken = this.advance()
    const idToken = this.expectIdentifierName(contextLabel)
    const openBrace = this.expect('punctuation', '{')
    const members = this.parseMembers(() => this.parseProperty(schema, contextLabel))
    const closeBrace = this.expect('punctuation', '}')
    return {
      kind,
      keywordToken,
      idToken,
      openBrace,
      members,
      closeBrace,
      range: rangeFrom(keywordToken, closeBrace),
    }
  }

  private parseProperty(
    schema: Record<string, ValueKind>,
    contextLabel: string,
  ): PropertyCst {
    const nameToken = this.advance()
    const colonToken = this.expect('punctuation', ':')
    const valueKind = schema[nameToken.text]
    let value: ValueCst
    if (valueKind === undefined) {
      this.diagnostics.push({
        message: `La propiedad "${nameToken.text}" no es válida en ${contextLabel}`,
        range: nameToken.range,
        severity: 'error',
      })
      value = this.parseUnknownValue()
    } else {
      value = this.parseValueOfKind(valueKind)
    }
    return {
      kind: 'Property',
      nameToken,
      colonToken,
      value,
      range: rangeFrom(nameToken, value),
    }
  }

  private parseValueOfKind(kind: ValueKind): ValueCst {
    switch (kind) {
      case 'length':
        return this.parseLength()
      case 'angle':
        return this.parseAngle()
      case 'string':
        return this.parseStringValue()
      case 'enum':
        return this.parseEnumValue()
      case 'coordinate':
        return this.parseCoordinate()
      case 'size':
        return this.parseSize()
    }
  }

  private parseUnknownValue(): ValueCst {
    if (this.check('string')) return this.parseStringValue()
    if (this.check('number')) return this.parseLength()
    if (this.check('identifier')) return this.parseEnumValue()
    const cur = this.current()
    this.diagnostics.push({
      message: `Se esperaba un valor pero se encontró "${cur.text || cur.kind}"`,
      range: cur.range,
      severity: 'error',
    })
    return { kind: 'EnumValue', token: this.missingToken('identifier'), range: cur.range }
  }

  private parseNumberToken(unitLabel: string, allowedUnits: Set<string>): Token {
    if (!this.check('number')) {
      return this.expect('number', undefined, `Se esperaba un número (${unitLabel})`)
    }
    const token = this.advance()
    const match = /^(-?\d+(?:\.\d+)?)([A-Za-z]*)$/.exec(token.text)
    const unit = match?.[2] ?? ''
    if (!allowedUnits.has(unit)) {
      const allowedList = [...allowedUnits].filter(Boolean).join(', ')
      this.diagnostics.push({
        message: `Unidad "${unit}" no válida para ${unitLabel}; se esperaba una de: ${allowedList} o ninguna`,
        range: token.range,
        severity: 'error',
      })
    }
    return token
  }

  private parseLength(): LengthValueCst {
    const token = this.parseNumberToken('una longitud', LENGTH_UNITS)
    return { kind: 'LengthValue', token, range: token.range }
  }

  private parseAngle(): AngleValueCst {
    const token = this.parseNumberToken('un ángulo', ANGLE_UNITS)
    return { kind: 'AngleValue', token, range: token.range }
  }

  private parseStringValue(): StringValueCst {
    const token = this.expect('string')
    return { kind: 'StringValue', token, range: token.range }
  }

  private parseEnumValue(): EnumValueCst {
    const token = this.expect('identifier')
    return { kind: 'EnumValue', token, range: token.range }
  }

  private parseCoordinate(): CoordinateValueCst {
    const x = this.parseLength()
    const comma = this.expect('punctuation', ',')
    const y = this.parseLength()
    return { kind: 'CoordinateValue', x, comma, y, range: rangeFrom(x, y) }
  }

  private parseSize(): SizeValueCst {
    const width = this.parseLength()
    const separator = this.expect(
      'identifier',
      'x',
      'Se esperaba el separador "x" entre ancho y largo (ej. "5000mm x 4000mm")',
    )
    const height = this.parseLength()
    return {
      kind: 'SizeValue',
      width,
      separator,
      height,
      range: rangeFrom(width, height),
    }
  }
}
