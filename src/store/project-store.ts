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
import type { Language } from '../i18n/language'
import { DEFAULT_LANGUAGE, setLanguage as setActiveLanguage } from '../i18n/language'
import { saveLanguage } from '../persistence/local-storage'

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
  /** The live plan `<svg>` element, set by FloorPlanSvg on mount. Lets the
   * toolbar's "Export SVG" button serialize the current render without the
   * canvas component needing to know anything about file downloads. */
  svgElement: SVGSVGElement | undefined
  /** True while a user text edit is debounced and not yet reparsed. Graphical
   * interactions (drag) check this and refuse to start (risk #7: race condition
   * between graphical editing and text editing). */
  pendingTextEdit: boolean
  /** The active UI language. Diagnostic messages (from the lexer/parser/validator)
   * and UI strings are both derived from this — see src/i18n/. */
  language: Language

  /** Full reparse for user-originated text edits (Text -> Model flow). Always
   * replaces sourceText/cst/ast/diagnostics; `project` (and therefore the render)
   * is only replaced when the new text has no blocking syntax/semantic errors —
   * otherwise the last valid plan stays on screen (MVP acceptance criteria). */
  loadSource: (source: string) => void

  /** Silent reparse after an app-originated edit: refreshes sourceText/cst/ast only.
   * `project` is left untouched — the command that produced the edit already mutated
   * it directly, so re-deriving it here would be redundant (and could race). */
  refreshFromAppEdit: (source: string) => void

  select: (id: string | undefined) => void
  setEditorView: (view: EditorView | undefined) => void
  setSvgElement: (element: SVGSVGElement | undefined) => void
  setPendingTextEdit: (pending: boolean) => void
  /** Switches the UI language and immediately re-derives `diagnostics` in it
   * (diagnostic messages are generated fresh on every parse, reading whatever
   * language src/i18n/language.ts currently holds) — without this, a language
   * switch with no follow-up edit would leave stale messages on screen. */
  setLanguage: (language: Language) => void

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
  svgElement: undefined,
  pendingTextEdit: false,
  language: DEFAULT_LANGUAGE,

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

  setSvgElement(element) {
    set({ svgElement: element })
  },

  setPendingTextEdit(pending) {
    set({ pendingTextEdit: pending })
  },

  setLanguage(language) {
    setActiveLanguage(language)
    saveLanguage(language)
    set({ language })
    // Reuses loadSource's own logic (rather than reparsing inline) so an
    // invalid-but-unsaved edit's last-valid `project` fallback is preserved
    // exactly as it would be for any other reparse — only `diagnostics` (and
    // sourceText/cst/ast) are guaranteed to refresh in the new language.
    get().loadSource(get().sourceText)
  },

  dispatch(command) {
    const { project, cst, sourceText, commandBus } = get()
    const edits = commandBus.execute(command, {
      project,
      cst,
      sourceText,
      cstIndex: buildCstIndex(cst),
    })
    set({ project: { ...project } })
    return edits
  },

  undo() {
    const { project, cst, sourceText, commandBus } = get()
    const edits = commandBus.undo({
      project,
      cst,
      sourceText,
      cstIndex: buildCstIndex(cst),
    })
    if (edits) set({ project: { ...project } })
    return edits
  },

  redo() {
    const { project, cst, sourceText, commandBus } = get()
    const edits = commandBus.redo({
      project,
      cst,
      sourceText,
      cstIndex: buildCstIndex(cst),
    })
    if (edits) set({ project: { ...project } })
    return edits
  },
}))
