import { EditorSelection } from '@codemirror/state'
import type { Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { ViewUpdate } from '@codemirror/view'
import { buildCstIndex, findEntityAtPosition } from '../commands/cst-utils'
import { useProjectStore } from '../store/project-store'

/** Cursor -> plan: selects whichever entity's declaration block contains the cursor. */
export function createSelectionListener(): Extension {
  return EditorView.updateListener.of((update: ViewUpdate) => {
    if (!update.selectionSet) return
    const pos = update.state.selection.main.head
    const { cst, select, selectedId } = useProjectStore.getState()
    const id = findEntityAtPosition(cst, pos)
    if (id !== selectedId) select(id)
  })
}

/** Plan -> cursor: moves the editor's selection to the clicked entity's id token,
 * so the corresponding declaration is highlighted in the text. */
export function selectEntityInEditor(id: string): void {
  const { editorView, cst } = useProjectStore.getState()
  if (!editorView) return
  const decl = buildCstIndex(cst).get(id)
  if (!decl) return
  const { start, end } = decl.idToken.range
  editorView.dispatch({
    selection: EditorSelection.single(start.index, end.index),
    scrollIntoView: true,
  })
}
