import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { useProjectStore } from '@store/project-store'
import { createSyncListener, originAnnotation } from '@editor/sync-listener'
import { applyTextEdits } from '@editor/apply-edits'
import { buildCstIndex, findMemberProperty } from '@commands/cst-utils'
import { MoveElementCommand } from '@commands/move-element.command'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n      rotation: 0deg\n    }\n  }\n}\n`

let view: EditorView

beforeEach(() => {
  useProjectStore.getState().loadSource(SOURCE)
  view = new EditorView({
    state: EditorState.create({
      doc: SOURCE,
      extensions: [createSyncListener({ debounceMs: 200 })],
    }),
  })
  useProjectStore.getState().setEditorView(view)
})

afterEach(() => {
  view.destroy()
  useProjectStore.getState().setEditorView(undefined)
  vi.restoreAllMocks()
})

/** Simulates the exact commit performed by drag-handlers.ts's pointerup handler,
 * without needing a real pointer/SVG CTM (unavailable in jsdom). Awaits a
 * microtask flush since applyTextEdits defers its CM6 dispatch (see its
 * doc comment: avoids nesting a store update inside React's render). */
async function dragFurnitureTo(id: string, at: { x: number; y: number }) {
  const edits = useProjectStore.getState().dispatch(new MoveElementCommand(id, at))
  applyTextEdits(view, edits)
  await Promise.resolve()
  return edits
}

describe('bidirectional sync: dragging a furniture item', () => {
  it('patches only the "at:" value in the text, in sync with the mutated domain model', async () => {
    const edits = await dragFurnitureTo('sofa1', { x: 1200, y: 800 })

    expect(edits).toHaveLength(1)
    const newText = view.state.doc.toString()
    expect(newText).toContain('at: 1200, 800')
    expect(useProjectStore.getState().sourceText).toBe(newText)
    expect(useProjectStore.getState().project.rooms[0]!.furniture[0]!.at).toEqual({
      x: 1200,
      y: 800,
    })
  })

  it('produces text that reparses to a domain model matching the mutated one exactly', async () => {
    await dragFurnitureTo('sofa1', { x: 1200, y: 800 })
    const newText = view.state.doc.toString()

    const { cst } = parse(newText)
    const { ast } = cstToAst(cst)
    const reparsedProject = astToDomain(ast)
    const reparsedSofa = reparsedProject.rooms[0]!.furniture.find(
      (f) => f.id === 'sofa1',
    )!

    expect(reparsedSofa.at).toEqual({ x: 1200, y: 800 })
    expect(reparsedSofa.obb).toEqual(
      useProjectStore.getState().project.rooms[0]!.furniture[0]!.obb,
    )
  })

  it('never triggers a normal (debounced) reparse — only the silent one runs', async () => {
    const loadSourceSpy = vi.spyOn(useProjectStore.getState(), 'loadSource')

    await dragFurnitureTo('sofa1', { x: 1200, y: 800 })

    expect(loadSourceSpy).not.toHaveBeenCalled()
    // The silent reparse did run: the CST index reflects the new range/text.
    const decl = buildCstIndex(useProjectStore.getState().cst).get('sofa1')!
    const atProp = findMemberProperty(decl, 'at')!
    expect(atProp.value.range.end.index - atProp.value.range.start.index).toBe(
      '1200, 800'.length,
    )
  })

  it('preserves comments and formatting elsewhere in the file', async () => {
    const commented = `// a comment\nproject "P" {\n  room living { // trailing\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n    }\n  }\n}\n`
    useProjectStore.getState().loadSource(commented)
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: commented },
      annotations: originAnnotation.of('app'),
    })

    await dragFurnitureTo('sofa1', { x: 900, y: 400 })

    const newText = view.state.doc.toString()
    expect(newText).toContain('// a comment')
    expect(newText).toContain('// trailing')
    expect(newText).toContain('at: 900, 400')
  })
})
