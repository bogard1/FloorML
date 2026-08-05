import { cstToAst } from '../dsl/ast/cst-to-ast'
import type { Diagnostic } from '../dsl/lexer/tokens'
import { parse } from '../dsl/parser/parser'
import type { ProjectAst } from '../dsl/ast/ast-types'
import { astToDomain } from './ast-to-domain'
import type { Project } from './model'
import { validateProject } from './validation'

export interface LoadDocumentResult {
  project: Project
  ast: ProjectAst
  diagnostics: Diagnostic[]
}

/** Full pipeline: source text -> CST -> AST -> domain model, with all diagnostics merged. */
export function loadDocument(source: string): LoadDocumentResult {
  const { cst, diagnostics: parseDiagnostics } = parse(source)
  const { ast, diagnostics: astDiagnostics } = cstToAst(cst)
  const project = astToDomain(ast)
  const semanticDiagnostics = validateProject(project, ast)

  return {
    project,
    ast,
    diagnostics: [...parseDiagnostics, ...astDiagnostics, ...semanticDiagnostics],
  }
}
