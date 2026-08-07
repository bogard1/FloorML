import type { DeclarationCst } from '../dsl/parser/cst'
import type { Token } from '../dsl/lexer/tokens'
import type { Project } from '../domain/model'
import { buildEntityIndex } from '../domain/entity-index'
import type { TextEdit } from './command'

/** Generates the first `${prefix}N` (N starting at 1) not already used by any
 * entity in the project — ids are a flat, global namespace (see risk #2). */
export function generateUniqueId(project: Project, prefix: string): string {
  const { index } = buildEntityIndex(project)
  let n = 1
  let id = `${prefix}${n}`
  while (index.has(id)) {
    n += 1
    id = `${prefix}${n}`
  }
  return id
}

/** The indentation whitespace immediately before `token`, on its own line. */
function indentBeforeToken(token: Token): string {
  const last = token.leadingTrivia[token.leadingTrivia.length - 1]
  const text = last && last.kind === 'whitespace' ? last.text : ''
  const newlineIndex = text.lastIndexOf('\n')
  return newlineIndex === -1 ? '' : text.slice(newlineIndex + 1)
}

/** Indentation for direct children of `decl` — detected from its first
 * existing member (property or nested declaration) when there is one, or
 * derived from the declaration's own indent (plus two spaces) otherwise. */
export function deriveChildIndent(decl: DeclarationCst): string {
  const first = decl.members[0]
  if (first) {
    const token = first.kind === 'Property' ? first.nameToken : first.keywordToken
    const indent = indentBeforeToken(token)
    if (indent) return indent
  }
  return `${indentBeforeToken(decl.keywordToken)}  `
}

/**
 * Builds the insertion for a brand-new declaration as a child of `decl`
 * (e.g. a new door inside a room): a well-formatted block placed right
 * before the closing brace, blank-line-separated from the last existing
 * member (or directly after the opening brace, if `decl` has none yet).
 * `propertyLines` are plain "name: value" strings — this indents them.
 */
export function buildInsertionEdit(
  decl: DeclarationCst,
  keyword: string,
  id: string,
  propertyLines: string[],
): TextEdit {
  const childIndent = deriveChildIndent(decl)
  const propertyIndent = `${childIndent}  `
  const body = propertyLines.map((line) => `${propertyIndent}${line}`).join('\n')
  const hasMembers = decl.members.length > 0
  const from = hasMembers
    ? decl.members[decl.members.length - 1]!.range.end.index
    : decl.openBrace.range.end.index
  const separator = hasMembers ? '\n\n' : '\n'
  const insert = `${separator}${childIndent}${keyword} ${id} {\n${body}\n${childIndent}}`
  return { from, to: from, insert }
}
