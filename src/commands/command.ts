import type { DeclarationCst, ProjectCst } from '../dsl/parser/cst'
import type { Project } from '../domain/model'

/** A minimal textual patch, in character offsets into the current source text. */
export interface TextEdit {
  from: number
  to: number
  insert: string
}

export interface CommandContext {
  /** The live domain model. Commands mutate it in place (see risk #6: it is the
   * single source of truth alongside the text — there is no separate copy to sync). */
  project: Project
  /** id -> declaration CST node, used to locate the exact text range to patch. */
  cstIndex: Map<string, DeclarationCst>
  /** The full CST, for commands that need parent/sibling structure (e.g. deleting
   * a declaration cleanly requires knowing its position among its siblings). */
  cst: ProjectCst
  /** The current source text, for commands that need to capture an exact
   * substring (e.g. DeleteElementCommand saves the deleted text for undo). */
  sourceText: string
}

/** A reversible graphical edit. The only path allowed to mutate the domain model. */
export interface Command {
  readonly description: string
  do(ctx: CommandContext): TextEdit[]
  undo(ctx: CommandContext): TextEdit[]
}
