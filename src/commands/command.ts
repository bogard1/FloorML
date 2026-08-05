import type { DeclarationCst } from '../dsl/parser/cst'
import type { Project } from '../domain/model'

/** A minimal textual patch, in character offsets into the current source text. */
export interface TextEdit {
  from: number
  to: number
  insert: string
}

export interface CommandContext {
  /** The live domain model. Commands mutate it in place (see riesgo #6: it is the
   * single source of truth alongside the text — there is no separate copy to sync). */
  project: Project
  /** id -> declaration CST node, used to locate the exact text range to patch. */
  cstIndex: Map<string, DeclarationCst>
}

/** A reversible graphical edit. The only path allowed to mutate the domain model. */
export interface Command {
  readonly description: string
  do(ctx: CommandContext): TextEdit[]
  undo(ctx: CommandContext): TextEdit[]
}
