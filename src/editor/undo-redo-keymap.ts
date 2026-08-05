import type { KeyBinding } from '@codemirror/view'
import type { EditorView } from '@codemirror/view'
import { applyTextEdits } from './apply-edits'
import { useProjectStore } from '../store/project-store'

/** Mod-z / Mod-y route through the CommandBus — the single undo/redo source —
 * rather than CodeMirror's own history (which is not included; see riesgo #6). */
export const undoRedoKeymap: KeyBinding[] = [
  {
    key: 'Mod-z',
    run: (view: EditorView) => {
      const edits = useProjectStore.getState().undo()
      if (edits) applyTextEdits(view, edits)
      return true
    },
  },
  {
    key: 'Mod-y',
    run: (view: EditorView) => {
      const edits = useProjectStore.getState().redo()
      if (edits) applyTextEdits(view, edits)
      return true
    },
  },
]
