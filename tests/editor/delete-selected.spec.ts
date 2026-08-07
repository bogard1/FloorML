import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { useProjectStore } from '@store/project-store'
import { deleteSelectedEntity } from '@editor/delete-selected'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n    }\n  }\n}\n`

let view: EditorView

beforeEach(() => {
  useProjectStore.getState().loadSource(SOURCE)
  view = new EditorView({ state: EditorState.create({ doc: SOURCE }) })
  useProjectStore.getState().setEditorView(view)
})

afterEach(() => {
  view.destroy()
  useProjectStore.getState().setEditorView(undefined)
})

describe('deleteSelectedEntity', () => {
  it('deletes the selected entity from the domain model and clears the selection', async () => {
    useProjectStore.getState().select('sofa1')
    const deleted = deleteSelectedEntity()
    expect(deleted).toBe(true)
    expect(useProjectStore.getState().selectedId).toBeUndefined()
    expect(useProjectStore.getState().project.rooms[0]!.furniture).toHaveLength(0)

    await Promise.resolve() // applyTextEdits defers its CM6 dispatch to a microtask
    expect(view.state.doc.toString()).not.toContain('sofa1')
  })

  it('is a no-op (returns false) when nothing is selected', () => {
    useProjectStore.getState().select(undefined)
    expect(deleteSelectedEntity()).toBe(false)
    expect(useProjectStore.getState().project.rooms[0]!.furniture).toHaveLength(1)
  })

  it('does not throw when no editor view is registered', () => {
    useProjectStore.getState().setEditorView(undefined)
    useProjectStore.getState().select('sofa1')
    expect(() => deleteSelectedEntity()).not.toThrow()
    expect(useProjectStore.getState().project.rooms[0]!.furniture).toHaveLength(0)
  })
})
