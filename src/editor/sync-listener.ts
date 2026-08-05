import { Annotation } from '@codemirror/state'
import type { Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { ViewUpdate } from '@codemirror/view'
import { useProjectStore } from '../store/project-store'

/**
 * Tags transactions produced by a Command's text patch, as opposed to the
 * user typing. The listener below uses it to avoid a sync loop: an
 * app-originated edit only refreshes the CST index (silent reparse), it
 * never re-derives the domain model or diagnostics from the new text (see
 * estrategia de sincronización bidireccional, "Prevención de loops").
 */
export const originAnnotation = Annotation.define<'app'>()

export interface SyncListenerOptions {
  debounceMs?: number
}

/** Wires the editor's text back into the store: user edits (debounced) trigger a
 * full reparse; app-originated edits (from graphical commands) only refresh the
 * CST index used to locate the next patch. */
export function createSyncListener(options: SyncListenerOptions = {}): Extension {
  const debounceMs = options.debounceMs ?? 200
  let timer: ReturnType<typeof setTimeout> | undefined

  return EditorView.updateListener.of((update: ViewUpdate) => {
    if (!update.docChanged) return

    const isAppOrigin = update.transactions.every(
      (tr) => tr.annotation(originAnnotation) === 'app',
    )
    const newText = update.state.doc.toString()

    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }

    if (isAppOrigin) {
      useProjectStore.getState().setPendingTextEdit(false)
      useProjectStore.getState().refreshFromAppEdit(newText)
      return
    }

    useProjectStore.getState().setPendingTextEdit(true)
    timer = setTimeout(() => {
      timer = undefined
      useProjectStore.getState().setPendingTextEdit(false)
      useProjectStore.getState().loadSource(newText)
    }, debounceMs)
  })
}
