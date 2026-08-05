import { create } from 'zustand'
import type { EditorView } from '@codemirror/view'
import { cstToAst } from '../dsl/ast/cst-to-ast'
import type { ProjectAst } from '../dsl/ast/ast-types'
import type { Diagnostic } from '../dsl/lexer/tokens'
import { parse } from '../dsl/parser/parser'
import type { ProjectCst } from '../dsl/parser/cst'
import { loadDocument } from '../domain/load-document'
import type { Project } from '../domain/model'
import type { Command, TextEdit } from '../commands/command'
import { CommandBus } from '../commands/command-bus'
import { buildCstIndex } from '../commands/cst-utils'

const DEFAULT_SOURCE = 'project "Untitled" {\n}\n'

interface ParsedDocument {
  sourceText: string
  cst: ProjectCst
  ast: ProjectAst
  project: Project
  diagnostics: Diagnostic[]
}

function parseAll(source: string): ParsedDocument {
  const { project, ast, diagnostics } = loadDocument(source)
  return { sourceText: source, cst: ast.cst, ast, project, diagnostics }
}

export interface ProjectStoreState extends ParsedDocument {
  selectedId: string | undefined
  commandBus: CommandBus
  /** The live CodeMirror view, set by CodeMirrorEditor on mount. Lets code outside
   * the editor component (selection sync, drag handlers) dispatch transactions to it. */
  editorView: EditorView | undefined
  /** True while a user text edit is debounced and not yet reparsed. Graphical
   * interactions (drag) check this and refuse to start (riesgo #7: condición de
   * carrera entre edición gráfica y edición de texto). */
  pendingTextEdit: boolean

  /** Full reparse for user-originated text edits (flujo Texto -> Modelo). Always
   * replaces sourceText/cst/ast/diagnostics; `project` (and therefore the render)
   * is only replaced when the new text has no blocking syntax/semantic errors —
   * otherwise the last valid plan stays on screen (criterios de aceptación del MVP). */
  loadSource: (source: string) => void

  /** Silent reparse after an app-originated edit: refreshes sourceText/cst/ast only.
   * `project` is left untouched — the command that produced the edit already mutated
   * it directly, so re-deriving it here would be redundant (and could race). */
  refreshFromAppEdit: (source: string) => void

  select: (id: string | undefined) => void
  setEditorView: (view: EditorView | undefined) => void
  setPendingTextEdit: (pending: boolean) => void

  /** Runs a graphical command against the live project + cst index, mutating the
   * domain model in place and returning the text edits the editor layer must apply. */
  dispatch: (command: Command) => TextEdit[]

  undo: () => TextEdit[] | undefined
  redo: () => TextEdit[] | undefined
}

export const useProjectStore = create<ProjectStoreState>()((set, get) => ({
  ...parseAll(DEFAULT_SOURCE),
  selectedId: undefined,
  commandBus: new CommandBus(),
  editorView: undefined,
  pendingTextEdit: false,

  loadSource(source) {
    const parsed = parseAll(source)
    const hasBlockingErrors = parsed.diagnostics.some((d) => d.severity === 'error')
    if (hasBlockingErrors) {
      const { sourceText, cst, ast, diagnostics } = parsed
      set({ sourceText, cst, ast, diagnostics })
      return
    }
    set(parsed)
  },

  refreshFromAppEdit(source) {
    const { cst } = parse(source)
    const { ast } = cstToAst(cst)
    set({ sourceText: source, cst, ast })
  },

  select(id) {
    set({ selectedId: id })
  },

  setEditorView(view) {
    set({ editorView: view })
  },

  setPendingTextEdit(pending) {
    set({ pendingTextEdit: pending })
  },

  dispatch(command) {
    const { project, cst, commandBus } = get()
    const edits = commandBus.execute(command, { project, cstIndex: buildCstIndex(cst) })
    set({ project: { ...project } })
    return edits
  },

  undo() {
    const { project, cst, commandBus } = get()
    const edits = commandBus.undo({ project, cstIndex: buildCstIndex(cst) })
    if (edits) set({ project: { ...project } })
    return edits
  },

  redo() {
    const { project, cst, commandBus } = get()
    const edits = commandBus.redo({ project, cstIndex: buildCstIndex(cst) })
    if (edits) set({ project: { ...project } })
    return edits
  },
}))
