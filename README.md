# FloorML

FloorML is a web app for designing simple architectural floor plans (homes, offices) from a custom declarative text language (`.floorml`), with **bidirectional synchronization** between the text and a 2D graphical editor: editing the code updates the plan, and dragging elements in the plan rewrites the code — preserving comments and formatting.

This repository contains the working MVP prototype ("vertical slice"): a code editor, a room with a door, a window, and pieces of furniture, SVG rendering, selection synchronized in both directions, and graphical add/move/resize/delete with automatic file updates, undo/redo, and localStorage persistence of the last plan.

## Architecture

```
DSL (text)
  │ tokenize()          src/dsl/lexer
  ▼
Tokens (lossless, with trivia)
  │ parse()             src/dsl/parser
  ▼
CST (Concrete Syntax Tree, with source ranges)
  │ cstToAst()          src/dsl/ast
  ▼
AST (values normalized to millimeters)
  │ astToDomain()        src/domain
  ▼
Domain Model (Project, Room, Wall, Door, Window, Furniture)
  │
  ├─► validateProject()  src/domain/validation.ts   → Diagnostic[]
  └─► render             src/canvas (SVG)
```

- **`src/dsl/`** — hand-written recursive-descent parser. `lexer/` tokenizes while preserving all trivia (whitespace and comments) attached to each token; `parser/` builds a CST with exact source ranges; `ast/` resolves units and builds the AST; `printer/` reconstructs text losslessly from tokens (used to verify round-tripping).
- **`src/geometry/`** — pure geometric primitives (Point, Vector, Size, Rect, Segment, Polygon, Matrix2D), collision detection (AABB, SAT for convex polygons, point-in-polygon), grid snapping, projection of openings onto a wall, and coordinate transforms. No dependency on React or the domain model.
- **`src/domain/`** — domain model (independent of the parser), AST-to-domain-model derivation (walls, outlines, and furniture OBBs computed with the geometry engine), entity index (flat id namespace), and semantic validation.
- **`src/commands/`** — the only path for mutating the domain model. Each `Command` mutates the model and generates a minimal text patch (`{from, to, insert}`) by locating the corresponding CST node via an `id → CstNode` index. `CommandBus` maintains the undo/redo history.
- **`src/store/`** — a Zustand store (`useProjectStore`) holding `sourceText`, `cst`, `ast`, `project`, `diagnostics`, the active selection, the active language, and the `CommandBus`.
- **`src/editor/`** — CodeMirror 6 integration: syntax highlighting (a custom `StreamLanguage`, independent of the semantic parser), gutter diagnostics, and the sync loop-prevention mechanism (`sync-listener.ts`).
- **`src/canvas/`** — SVG rendering of the plan, drag-to-move, and resize handles.
- **`src/i18n/`** — translation dictionaries (English/Spanish) and the active-language state, read by the DSL/domain layers (diagnostic messages) and by the UI.

### Loop-free bidirectional synchronization

- **Text → Model**: every editor change is debounced (200ms) and triggers a full reparse that replaces `sourceText`/`cst`/`ast`/`project`/`diagnostics`. If the new text has blocking errors, **`project` is not replaced** — the plan keeps showing the last valid state while the user fixes the error (with diagnostics already updated).
- **Model → Text**: a `Command` (e.g. `MoveElementCommand`) mutates `project` directly and generates a text patch. That patch is applied to the editor as a CodeMirror transaction **tagged with `origin: 'app'`**. The sync listener detects that tag and, instead of triggering a full reparse, only refreshes the `id → CstNode` index (a silent reparse) — the domain model was already mutated directly by the command and is not re-derived from the text, avoiding an update cycle.
- **Stable ids**: every entity (`room`, `door`, `window`, `furniture`, `closet`) uses the identifier the user writes in the DSL as its stable id, in a flat namespace global to the project. That same id links the CST node, the domain model node, the SVG element (`data-entity-id`), and the selection.

## Installation

Requires Node.js 20+ and npm.

```bash
npm install
```

## Commands

| Command                | Description                               |
| ---------------------- | ----------------------------------------- |
| `npm run dev`          | Development server with HMR               |
| `npm run build`        | Typecheck + production build to `dist/`   |
| `npm run preview`      | Serve the production build locally        |
| `npm run test`         | Run the test suite (Vitest) once          |
| `npm run test:watch`   | Tests in watch mode                       |
| `npm run typecheck`    | Strict-mode TypeScript typecheck, no emit |
| `npm run lint`         | ESLint                                    |
| `npm run format`       | Format the code with Prettier             |
| `npm run format:check` | Check formatting without modifying files  |

## DSL example

```floorml
project "Example House" {
  units: mm
  wallThickness: 150mm

  room living {
    at: 0, 0
    size: 5000 x 4000
    label: "Living Room"

    door mainDoor {
      wall: south
      offset: 1200mm
      width: 900mm
      swing: in-left
    }

    window win1 {
      wall: north
      offset: 800mm
      width: 1200mm
      height: 1000mm
      sill: 900mm
    }

    furniture sofa1 {
      type: sofa
      at: 500, 300
      size: 2000 x 900
      rotation: 0deg
    }
  }
}
```

The full example lives in `src/examples/starter.floorml` and loads automatically when the app opens (use the **"Reset example"** button in the top toolbar to restore it).

## Internationalization

The UI and every diagnostic message (lexer, parser, validation) are available in English and Spanish. The language toggle (EN/ES) sits at the right end of the toolbar; the choice persists across reloads via `localStorage`. Diagnostics are generated in the active language by a plain, non-React language store (`src/i18n/language.ts`) so that pure DSL/domain code can read it without depending on React or Zustand; switching languages re-runs the current parse so on-screen diagnostics update immediately.

## Key decisions

- **Custom recursive-descent parser** (not Chevrotain/Peggy/Lezer): full control over error messages, and required for the lossless CST that incremental patching depends on.
- **CodeMirror 6** over Monaco: its `ChangeSet`/`Transaction` model maps directly onto minimal-patch generation and automatically preserves cursor/selection/scroll. The native `history()` extension is deliberately excluded — `CommandBus` is the single source of undo/redo.
- **SVG** for rendering: native per-element interactivity (selection, clicks), good export quality. The geometry engine exposes `Polygon` (not just `Rect`) so that adding irregular rooms in the future won't require rewriting rendering or collision detection.
- **Integer millimeters** as the single internal unit: avoids floating-point rounding errors in geometric comparisons. The UI can display cm/m as a presentation-layer conversion.
- **Flat, global id namespace**: moving an entity between rooms doesn't require renaming it.
- **Dictionary-based i18n with no runtime templating**: parameterized messages are plain TypeScript functions (e.g. `duplicateId: (id: string) => ...`) checked against a shared `Dictionary` interface, so a missing or mistyped translation key is a compile-time error rather than a runtime gap.

The full technical proposal (technology comparison, EBNF grammar, AST/domain model, format-preservation strategy, technical risks) was written up as a plan prior to implementation.

## Current limitations

- Rectangular rooms only (the model already uses `Polygon` internally, but the DSL doesn't yet support arbitrary vertices).
- No zoom/pan or visual grid on the plan (50mm grid snapping is active while dragging).
- No graphical rotation of furniture (move and resize are supported via drag; rotation is only settable in the text).
- Rooms and closets can't be added or duplicated from the graphical interface — only doors, windows, and furniture can be added there, and any element can be deleted; adding rooms/closets or duplicating elements still requires editing the text.
- No export to SVG/PNG/PDF, and no saving/opening `.floorml` files from disk (only the last plan is autosaved to `localStorage`).
- Full reparse (not incremental) on every patch — fine at this scale, but not optimized for very large files.
- Furniture-to-furniture collision doesn't block editing (only overlap with room bounds is flagged as a visual warning).

## Roadmap

1. Graphical rotation of furniture.
2. Add/duplicate rooms and closets from the plan.
3. Zoom, pan, and a visual grid with configurable snapping.
4. Save/open `.floorml` files (File System Access API / download-upload) and richer persistence (IndexedDB).
5. Export to SVG, PNG, and PDF.
6. Non-rectangular rooms (arbitrary polygons).
7. Spatial relationships in the DSL (`eastOf`, `sharesWallWith`, etc.) as an alternative to absolute coordinates.
8. Performance optimization at 100+ rooms / 1000+ objects (viewport virtualization, possible Canvas fallback).
