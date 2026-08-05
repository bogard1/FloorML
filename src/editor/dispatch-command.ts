import type { Command } from '../commands/command'
import { useProjectStore } from '../store/project-store'
import { applyTextEdits } from './apply-edits'

/** Runs a command through the store and applies its resulting text edits to
 * the live editor — the single commit path every graphical interaction
 * (drag, resize, toolbar "add" buttons) funnels through. */
export function dispatchAndApply(command: Command): void {
  const { dispatch, editorView } = useProjectStore.getState()
  const edits = dispatch(command)
  if (editorView) applyTextEdits(editorView, edits)
}
