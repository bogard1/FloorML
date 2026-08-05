import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { useProjectStore } from '@store/project-store'
import { createSelectionListener, selectEntityInEditor } from '@editor/selection-sync'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n    }\n  }\n}\n`

let view: EditorView

beforeEach(() => {
  useProjectStore.getState().loadSource(SOURCE)
  view = new EditorView({
    state: EditorState.create({ doc: SOURCE, extensions: [createSelectionListener()] }),
  })
  useProjectStore.getState().setEditorView(view)
})

afterEach(() => {
  view.destroy()
  useProjectStore.getState().setEditorView(undefined)
})

describe('selection sync: cursor -> plan', () => {
  it('selects the entity whose declaration contains the new cursor position', () => {
    const sofaIdIndex = SOURCE.indexOf('sofa1')
    view.dispatch({ selection: { anchor: sofaIdIndex + 2 } })
    expect(useProjectStore.getState().selectedId).toBe('sofa1')
  })

  it('updates the selection again when the cursor moves to a different declaration', () => {
    const sofaIdIndex = SOURCE.indexOf('sofa1')
    view.dispatch({ selection: { anchor: sofaIdIndex + 2 } })
    expect(useProjectStore.getState().selectedId).toBe('sofa1')

    const atIndex = SOURCE.indexOf('at: 0, 0')
    view.dispatch({ selection: { anchor: atIndex } })
    expect(useProjectStore.getState().selectedId).toBe('living')
  })
})

describe('selection sync: plan -> cursor', () => {
  it('moves the editor selection to the entity id token', () => {
    selectEntityInEditor('sofa1')
    const sel = view.state.selection.main
    expect(view.state.doc.sliceString(sel.from, sel.to)).toBe('sofa1')
  })

  it('is a no-op when the entity id does not exist', () => {
    const before = view.state.selection
    selectEntityInEditor('does-not-exist')
    expect(view.state.selection).toBe(before)
  })

  it('is a no-op when no editor view is registered', () => {
    useProjectStore.getState().setEditorView(undefined)
    expect(() => selectEntityInEditor('sofa1')).not.toThrow()
  })
})
