import type { Diagnostic } from '../lexer/tokens'

/** Formats a diagnostic as "line:column: message", the shape editors expect. */
export function formatDiagnostic(diagnostic: Diagnostic): string {
  const { line, column } = diagnostic.range.start
  return `${line}:${column}: ${diagnostic.message}`
}

export type { Diagnostic }
