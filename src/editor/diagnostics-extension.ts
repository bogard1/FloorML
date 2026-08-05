import type { Diagnostic as CmDiagnostic } from '@codemirror/lint'
import { setDiagnostics } from '@codemirror/lint'
import type { Extension } from '@codemirror/state'
import { ViewPlugin } from '@codemirror/view'
import type { Diagnostic as FloorMLDiagnostic } from '../dsl/lexer/tokens'
import { useProjectStore } from '../store/project-store'

function toCmDiagnostics(
  docLength: number,
  diagnostics: FloorMLDiagnostic[],
): CmDiagnostic[] {
  return diagnostics.map((d) => {
    const from = Math.min(Math.max(d.range.start.index, 0), docLength)
    const rawTo = Math.min(Math.max(d.range.end.index, from), docLength)
    const to = rawTo > from ? rawTo : Math.min(from + 1, docLength)
    return {
      from,
      to,
      severity: d.severity === 'error' ? 'error' : 'warning',
      message: d.message,
    }
  })
}

/** Mirrors the store's diagnostics into CodeMirror's lint gutter/underlines,
 * with line/column-accurate ranges (see criterios de aceptación del MVP). */
export function createDiagnosticsExtension(): Extension {
  return ViewPlugin.define((view) => {
    const apply = (diagnostics: FloorMLDiagnostic[]): void => {
      view.dispatch(
        setDiagnostics(view.state, toCmDiagnostics(view.state.doc.length, diagnostics)),
      )
    }

    // Deferred: dispatching a transaction synchronously during plugin construction
    // (which itself runs as part of `new EditorView(...)`'s initial update) throws
    // "Calls to EditorView.update are not allowed while an update is in progress".
    queueMicrotask(() => apply(useProjectStore.getState().diagnostics))
    const unsubscribe = useProjectStore.subscribe((state) => apply(state.diagnostics))

    return {
      destroy() {
        unsubscribe()
      },
    }
  })
}
