import { useEffect, useRef } from 'react'
import type { JSX } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, drawSelection, keymap, lineNumbers } from '@codemirror/view'
import { defaultKeymap, indentWithTab } from '@codemirror/commands'
import { lintGutter } from '@codemirror/lint'
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { floormlLanguage } from './floorml-language'
import { createDiagnosticsExtension } from './diagnostics-extension'
import { createSyncListener, originAnnotation } from './sync-listener'
import { createSelectionListener } from './selection-sync'
import { undoRedoKeymap } from './undo-redo-keymap'
import { useProjectStore } from '../store/project-store'

export interface CodeMirrorEditorProps {
  className?: string
}

/**
 * The `.floorml` text editor. Deliberately excludes CodeMirror's own
 * `history()` extension: the Command bus is the single undo/redo source (see
 * riesgo #6, dos historiales de undo compitiendo).
 */
export function CodeMirrorEditor({ className }: CodeMirrorEditorProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const { sourceText, setEditorView } = useProjectStore.getState()

    const view = new EditorView({
      state: EditorState.create({
        doc: sourceText,
        extensions: [
          lineNumbers(),
          drawSelection(),
          keymap.of([...undoRedoKeymap, ...defaultKeymap, indentWithTab]),
          floormlLanguage(),
          syntaxHighlighting(defaultHighlightStyle),
          lintGutter(),
          createDiagnosticsExtension(),
          createSyncListener({ debounceMs: 200 }),
          createSelectionListener(),
          EditorView.theme(
            {
              '&': {
                height: '100%',
                fontSize: '13px',
                backgroundColor: 'var(--floorplan-bg)',
                color: 'var(--floorplan-wall)',
              },
              '.cm-scroller': { overflow: 'auto', fontFamily: 'ui-monospace, monospace' },
              '.cm-content': { caretColor: 'var(--floorplan-selection)' },
              '.cm-cursor, .cm-cursor-primary': {
                borderLeftColor: 'var(--floorplan-selection)',
                borderLeftWidth: '2px',
              },
              '.cm-gutters': {
                backgroundColor: 'var(--floorplan-bg)',
                color: 'var(--floorplan-label)',
                border: 'none',
              },
              '.cm-activeLine': { backgroundColor: '#ffffff0d' },
              '.cm-activeLineGutter': { backgroundColor: '#ffffff0d' },
            },
            { dark: true },
          ),
        ],
      }),
      parent: container,
    })

    setEditorView(view)

    // Keeps the document in sync with sourceText changes that did not originate
    // from typing in this view (e.g. loading a different file into the store).
    const unsubscribe = useProjectStore.subscribe((state, prev) => {
      if (state.sourceText === prev.sourceText) return
      if (state.sourceText === view.state.doc.toString()) return
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: state.sourceText },
        annotations: originAnnotation.of('app'),
      })
    })

    return () => {
      unsubscribe()
      setEditorView(undefined)
      view.destroy()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ height: '100%', minHeight: 0 }}
    />
  )
}
