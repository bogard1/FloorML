import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { applyTextEdits } from '@editor/apply-edits'

function createView(doc: string): EditorView {
  return new EditorView({ state: EditorState.create({ doc }) })
}

describe('applyTextEdits', () => {
  it('applies a single edit correctly', async () => {
    const view = createView('at: 500, 300\nsize: 2000 x 900\n')
    applyTextEdits(view, [{ from: 4, to: 12, insert: '900, 400' }])
    await Promise.resolve()
    expect(view.state.doc.toString()).toBe('at: 900, 400\nsize: 2000 x 900\n')
    view.destroy()
  })

  it('applies multiple edits given in ascending document order', async () => {
    const doc = 'at: 500, 300\nsize: 2000 x 900\n'
    const view = createView(doc)
    applyTextEdits(view, [
      { from: 4, to: 12, insert: '900, 400' },
      { from: 19, to: 29, insert: '2500 x 1200' },
    ])
    await Promise.resolve()
    expect(view.state.doc.toString()).toBe('at: 900, 400\nsize: 2500 x 1200\n')
    view.destroy()
  })

  it('applies multiple edits given out of document order without corruption', async () => {
    // Regression test: a command may build its edits in a different order
    // than the properties appear in the text (e.g. ResizeElementCommand
    // checks "size:" before "at:", but "at:" comes first in the source).
    // Passing them to CodeMirror unsorted used to corrupt the document
    // instead of applying both edits correctly.
    const doc = 'at: 500, 300\nsize: 2000 x 900\n'
    const view = createView(doc)
    applyTextEdits(view, [
      { from: 19, to: 29, insert: '2500 x 1200' }, // "size:" value — later in the doc
      { from: 4, to: 12, insert: '900, 400' }, // "at:" value — earlier in the doc
    ])
    await Promise.resolve()
    expect(view.state.doc.toString()).toBe('at: 900, 400\nsize: 2500 x 1200\n')
    view.destroy()
  })

  it('is a no-op for an empty edits array', async () => {
    const doc = 'at: 500, 300\n'
    const view = createView(doc)
    applyTextEdits(view, [])
    await Promise.resolve()
    expect(view.state.doc.toString()).toBe(doc)
    view.destroy()
  })
})
