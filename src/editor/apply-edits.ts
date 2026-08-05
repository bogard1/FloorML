import type { EditorView } from '@codemirror/view'
import type { TextEdit } from '../commands/command'
import { originAnnotation } from './sync-listener'

/**
 * Applies a Command's text edits to the live editor as a single transaction
 * tagged `origin: 'app'`, so the sync listener treats it as a silent reparse
 * instead of a normal user edit.
 *
 * Deferred to a microtask: callers (drag commit, undo/redo) invoke this right
 * after their own `store.set()`, both from a native DOM event handler outside
 * React's synthetic event system. Dispatching synchronously here would nest a
 * second store update inside the render React schedules for the first one,
 * triggering "Cannot update a component while rendering a different
 * component". Deferring lets that render finish first.
 */
export function applyTextEdits(view: EditorView, edits: TextEdit[]): void {
  if (edits.length === 0) return
  // CodeMirror's multi-change transactions require entries in ascending
  // document-position order — commands build each edit independently (e.g.
  // ResizeElementCommand checks "size:" before "at:"), so their array order
  // doesn't necessarily match where those properties actually sit in the
  // text. Passing them out of order corrupts the document instead of erroring.
  const ordered = [...edits].sort((a, b) => a.from - b.from)
  queueMicrotask(() => {
    view.dispatch({
      changes: ordered.map((edit) => ({
        from: edit.from,
        to: edit.to,
        insert: edit.insert,
      })),
      annotations: originAnnotation.of('app'),
    })
  })
}
