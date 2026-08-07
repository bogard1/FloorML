import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import App from '../../src/App'
import { useProjectStore } from '@store/project-store'
import { applyTextEdits } from '@editor/apply-edits'
import { loadLastPlan } from '@persistence/local-storage'

beforeEach(() => {
  // jsdom has no SVG geometry engine (getScreenCTM/createSVGPoint are missing),
  // so provide an identity-scale mock: client px map 1:1 to plan mm, making the
  // drag delta computed by drag-handlers.ts deterministic in tests.
  Object.defineProperty(SVGSVGElement.prototype, 'createSVGPoint', {
    configurable: true,
    value: function createSVGPoint() {
      const point = {
        x: 0,
        y: 0,
        matrixTransform() {
          return { x: point.x, y: point.y }
        },
      }
      return point
    },
  })
  Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', {
    configurable: true,
    value: () => ({ inverse: () => ({}) }),
  })
})

afterEach(() => {
  cleanup()
})

describe('App smoke test', () => {
  it('loads the starter example, drags a furniture item, and the editor text updates', async () => {
    render(<App />)

    await waitFor(() => {
      expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    })

    const sofa = document.querySelector('[data-entity-id="sofa1"]')
    expect(sofa).toBeTruthy()

    const before = useProjectStore.getState().sourceText
    expect(before).toContain('at: 500, 300')

    fireEvent.mouseDown(sofa!, { clientX: 100, clientY: 100, button: 0 })
    fireEvent.mouseMove(window, { clientX: 400, clientY: 350 })
    fireEvent.mouseUp(window, { clientX: 400, clientY: 350 })

    await waitFor(() => {
      expect(useProjectStore.getState().sourceText).not.toBe(before)
    })

    expect(useProjectStore.getState().sourceText).not.toContain('at: 500, 300')
    expect(useProjectStore.getState().project.rooms[0]!.furniture[0]!.at).not.toEqual({
      x: 500,
      y: 300,
    })
  })

  it('renders the diagnostics-free starter example with no lint markers', async () => {
    render(<App />)

    await waitFor(() => {
      expect(useProjectStore.getState().diagnostics).toEqual([])
    })
  })

  it('undo after a drag does not trigger a React setState-during-render warning', async () => {
    // Regression test: undo()/redo() call store.set() and then, via the CM6
    // transaction dispatched by applyTextEdits, a second store.set() nested in
    // the same call stack. Both used to fire synchronously, which could land
    // in the middle of the render the first set() scheduled.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(<App />)
    await waitFor(() => {
      expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    })

    const sofa = document.querySelector('[data-entity-id="sofa1"]')!
    fireEvent.mouseDown(sofa, { clientX: 100, clientY: 100, button: 0 })
    fireEvent.mouseMove(window, { clientX: 400, clientY: 350 })
    fireEvent.mouseUp(window, { clientX: 400, clientY: 350 })
    await waitFor(() => {
      expect(useProjectStore.getState().sourceText).not.toContain('at: 500, 300')
    })

    // Mirrors undo-redo-keymap.ts: the store's undo() only mutates the domain
    // model and returns edits — applying them to the editor is the caller's job.
    const edits = useProjectStore.getState().undo()
    expect(edits).toBeDefined()
    applyTextEdits(useProjectStore.getState().editorView!, edits!)
    await waitFor(() => {
      expect(useProjectStore.getState().sourceText).toContain('at: 500, 300')
    })

    const reactWarnings = consoleError.mock.calls.filter((args) =>
      String(args[0]).includes('Cannot update a component'),
    )
    expect(reactWarnings).toEqual([])
    consoleError.mockRestore()
  })

  it('under StrictMode, a single drag commits exactly once (no doubled/corrupted patch)', async () => {
    // Regression test: drag-handlers.ts used to read the final drag position
    // via setLiveAt's functional-updater form and call commitMove (a side
    // effect: store dispatch + text patch) from inside it. React may invoke
    // updater functions more than once — StrictMode's purity check in
    // particular, which this test renders under — so that side effect ran
    // twice, corrupting the patched text (e.g. "2400, 1850" -> "2400, 185050").
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    await waitFor(() => {
      expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    })

    const sofa = document.querySelector('[data-entity-id="sofa1"]')!
    fireEvent.mouseDown(sofa, { clientX: 100, clientY: 100, button: 0 })
    fireEvent.mouseMove(window, { clientX: 400, clientY: 350 })
    fireEvent.mouseUp(window, { clientX: 400, clientY: 350 })

    await waitFor(() => {
      expect(useProjectStore.getState().sourceText).not.toContain('at: 500, 300')
    })

    const match = useProjectStore
      .getState()
      .sourceText.match(/furniture sofa1[^}]*at: ([^\n]*)/)
    expect(match).not.toBeNull()
    // A well-formed "N, N" pair — not a doubled/concatenated value.
    expect(match![1]).toMatch(/^-?\d+, -?\d+$/)
  })

  it('persists edits to localStorage and restores them on the next mount (page reload)', async () => {
    const first = render(<App />)
    await waitFor(() => {
      expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    })
    // The starter itself gets autosaved on first load, before any edit.
    await waitFor(() => {
      expect(loadLastPlan()).toContain('at: 500, 300')
    })

    const sofa = document.querySelector('[data-entity-id="sofa1"]')!
    fireEvent.mouseDown(sofa, { clientX: 100, clientY: 100, button: 0 })
    fireEvent.mouseMove(window, { clientX: 400, clientY: 350 })
    fireEvent.mouseUp(window, { clientX: 400, clientY: 350 })

    await waitFor(() => {
      expect(useProjectStore.getState().sourceText).not.toContain('at: 500, 300')
    })
    const draggedSource = useProjectStore.getState().sourceText
    await waitFor(() => {
      expect(loadLastPlan()).toBe(draggedSource)
    })

    first.unmount()

    // Simulates reopening the site: a brand-new mount should restore the
    // saved plan instead of falling back to the starter example.
    render(<App />)
    await waitFor(() => {
      expect(useProjectStore.getState().sourceText).toBe(draggedSource)
    })
    expect(useProjectStore.getState().sourceText).not.toContain('at: 500, 300')
  })
})
