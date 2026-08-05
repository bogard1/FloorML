import { beforeEach, describe, expect, it } from 'vitest'
import { useProjectStore } from '@store/project-store'
import { MoveElementCommand } from '@commands/move-element.command'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n      rotation: 0deg\n    }\n  }\n}\n`

beforeEach(() => {
  useProjectStore.getState().loadSource(SOURCE)
})

describe('useProjectStore', () => {
  it('loadSource parses the project and exposes it in the store', () => {
    const state = useProjectStore.getState()
    expect(state.diagnostics).toEqual([])
    expect(state.project.rooms[0]!.furniture[0]!.id).toBe('sofa1')
  })

  it('dispatch mutates the project and returns a text edit', () => {
    const edits = useProjectStore
      .getState()
      .dispatch(new MoveElementCommand('sofa1', { x: 900, y: 400 }))
    expect(edits).toHaveLength(1)
    const state = useProjectStore.getState()
    expect(state.project.rooms[0]!.furniture[0]!.at).toEqual({ x: 900, y: 400 })
  })

  it('undo reverts the last dispatched command', () => {
    useProjectStore
      .getState()
      .dispatch(new MoveElementCommand('sofa1', { x: 900, y: 400 }))
    useProjectStore.getState().undo()
    const state = useProjectStore.getState()
    expect(state.project.rooms[0]!.furniture[0]!.at).toEqual({ x: 500, y: 300 })
  })

  it('redo reapplies an undone command', () => {
    useProjectStore
      .getState()
      .dispatch(new MoveElementCommand('sofa1', { x: 900, y: 400 }))
    useProjectStore.getState().undo()
    useProjectStore.getState().redo()
    const state = useProjectStore.getState()
    expect(state.project.rooms[0]!.furniture[0]!.at).toEqual({ x: 900, y: 400 })
  })

  it('select updates selectedId', () => {
    useProjectStore.getState().select('sofa1')
    expect(useProjectStore.getState().selectedId).toBe('sofa1')
  })

  it('loadSource with a syntax error keeps the last valid project but updates diagnostics', () => {
    const broken = `project "P" {\n  room living {\n    at 0, 0\n`
    useProjectStore.getState().loadSource(broken)
    const state = useProjectStore.getState()

    expect(state.diagnostics.length).toBeGreaterThan(0)
    expect(state.sourceText).toBe(broken)
    // The plan render is untouched — still the last valid project.
    expect(state.project.rooms[0]!.furniture[0]!.id).toBe('sofa1')
  })

  it('loadSource recovers the render once the error is fixed', () => {
    useProjectStore.getState().loadSource(`project "P" {\n  room living {\n    at 0, 0\n`)
    useProjectStore.getState().loadSource(SOURCE)
    const state = useProjectStore.getState()

    expect(state.diagnostics).toEqual([])
    expect(state.project.rooms[0]!.furniture[0]!.at).toEqual({ x: 500, y: 300 })
  })
})
