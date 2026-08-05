import type { SourceRange, Token } from '../lexer/tokens'

export interface StringValueCst {
  kind: 'StringValue'
  token: Token
  range: SourceRange
}

export interface LengthValueCst {
  kind: 'LengthValue'
  token: Token
  range: SourceRange
}

export interface AngleValueCst {
  kind: 'AngleValue'
  token: Token
  range: SourceRange
}

/** A bare identifier used as a value: enum member (north, mm, in-left, ...) or a free-form type name. */
export interface EnumValueCst {
  kind: 'EnumValue'
  token: Token
  range: SourceRange
}

export interface CoordinateValueCst {
  kind: 'CoordinateValue'
  x: LengthValueCst
  comma: Token
  y: LengthValueCst
  range: SourceRange
}

export interface SizeValueCst {
  kind: 'SizeValue'
  width: LengthValueCst
  separator: Token // the "x" identifier token between width and height
  height: LengthValueCst
  range: SourceRange
}

export type ValueCst =
  | StringValueCst
  | LengthValueCst
  | AngleValueCst
  | EnumValueCst
  | CoordinateValueCst
  | SizeValueCst

export interface PropertyCst {
  kind: 'Property'
  nameToken: Token
  colonToken: Token
  value: ValueCst
  range: SourceRange
}

export type DeclarationKind = 'Room' | 'Door' | 'Window' | 'Furniture' | 'Closet'

export interface DeclarationCst {
  kind: DeclarationKind
  keywordToken: Token
  idToken: Token
  openBrace: Token
  members: MemberCst[]
  closeBrace: Token
  range: SourceRange
}

export type MemberCst = PropertyCst | DeclarationCst

export interface ProjectCst {
  kind: 'Project'
  keywordToken: Token
  nameToken: Token | undefined
  openBrace: Token
  members: MemberCst[]
  closeBrace: Token
  range: SourceRange
}

export type CstNode = ProjectCst | DeclarationCst | PropertyCst | ValueCst
