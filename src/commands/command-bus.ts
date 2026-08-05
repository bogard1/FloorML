import type { Command, CommandContext, TextEdit } from './command'

/**
 * The single undo/redo history for the document, shared by every graphical
 * command. `ctx` (the live project + cst index) is passed in per call rather
 * than captured at construction, so the bus never operates on stale state.
 */
export class CommandBus {
  private readonly undoStack: Command[] = []
  private readonly redoStack: Command[] = []

  execute(command: Command, ctx: CommandContext): TextEdit[] {
    const edits = command.do(ctx)
    this.undoStack.push(command)
    this.redoStack.length = 0
    return edits
  }

  undo(ctx: CommandContext): TextEdit[] | undefined {
    const command = this.undoStack.pop()
    if (!command) return undefined
    const edits = command.undo(ctx)
    this.redoStack.push(command)
    return edits
  }

  redo(ctx: CommandContext): TextEdit[] | undefined {
    const command = this.redoStack.pop()
    if (!command) return undefined
    const edits = command.do(ctx)
    this.undoStack.push(command)
    return edits
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }
}
