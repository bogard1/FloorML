<p align="center">
  <img src="logo.png" alt="FloorML logo" width="120" />
</p>

# FloorML

**[Open the live app →](https://bogard1.github.io/FloorML/)**

FloorML is a web app for designing simple architectural floor plans (homes, offices) from a custom declarative text language (`.floorml`), with **bidirectional synchronization** between the text and a 2D graphical editor: editing the code updates the plan, and dragging elements in the plan rewrites the code — preserving comments and formatting.

Everything runs in the browser — there's no server, no account, and no install required. Your plan is autosaved to `localStorage` as you work, so it's still there the next time you open the page.

## Making your own plan

Open the [live app](https://bogard1.github.io/FloorML/) and it loads with a small example plan already on screen — a living room with a door, a window, and two pieces of furniture. From there you can either edit the text on the left, or interact with the drawing on the right; each stays in sync with the other.

### The two ways to edit

- **Text**: type in the editor. As soon as you stop typing, the plan on the right updates. If there's a syntax or validation error, it's shown inline (with line/column) and the drawing keeps showing your last valid plan until you fix it.
- **Graphically**: click a room, door, window, or piece of furniture to select it (this also jumps the text cursor to the matching block). Drag it to move it; drag its corner handles to resize it; for furniture and closets, drag the handle above it to rotate it around its own center (snaps to 15° steps). Use **+ Door**, **+ Window**, **+ Furniture** in the toolbar to add a new one to the selected (or first) room, and **Delete** to remove the current selection. Every graphical action rewrites only the exact line it affects — your comments and formatting elsewhere are left untouched.

Undo (`Ctrl+Z` / `Cmd+Z`) and redo (`Ctrl+Y` / `Cmd+Y`) work for both kinds of edits through a single shared history.

### Saving, opening, and exporting

Everything happens locally in your browser — there's no account and no server involved:

- **Open .floorml**: pick a `.floorml` file from your computer and load it into the editor, replacing the current plan.
- **Download .floorml**: save the current plan's exact text (comments and formatting included) as a `.floorml` file, named after the project.
- **Export SVG**: save the current drawing as a standalone `.svg` file — a clean snapshot with the selection outline and resize/rotate handles left out, ready to open in an image viewer, editor, or browser.

The current plan is also autosaved to `localStorage` as you work, independent of these buttons, so it's still there the next time you open the page even if you never explicitly downloaded it.

### Anatomy of a `.floorml` file

A file is one `project`, containing one or more `room` blocks. Positions and sizes are numbers in millimeters by default (override the project's default unit per-value with `mm`, `cm`, or `m`, e.g. `3.5m`). `//` starts a line comment; `/* ... */` a block comment.

```floorml
// A comment describing the plan
project "My House" {
  units: mm             // default unit for values that omit one — mm | cm | m
  wallThickness: 150mm  // default wall thickness for every room below

  room living {
    at: 0, 0             // top-left corner, in project coordinates
    size: 5000 x 4000     // width x height
    label: "Living Room"  // optional, shown on the drawing

    door mainDoor {
      wall: south          // north | south | east | west
      offset: 1200mm       // distance from the wall's left/top corner
      width: 900mm
      swing: in-left        // optional: in-left | in-right | out-left | out-right | sliding | none
    }

    window win1 {
      wall: north
      offset: 800mm
      width: 1200mm
      height: 1000mm  // optional
      sill: 900mm      // optional: height of the sill off the floor
    }

    furniture sofa1 {
      type: sofa       // optional, free text — just used as a fallback label
      at: 500, 300      // position local to the room, top-left corner
      size: 2000 x 900
      rotation: 0deg    // optional, defaults to 0
    }
  }
}
```

Every `room`, `door`, `window`, `furniture`, and `closet` needs an identifier right after its keyword (`room living`, `door mainDoor`, ...) — that's what you'll see used as its id everywhere (selection, undo history, error messages). Ids must be unique across the _whole_ project, not just within a room.

### DSL reference

**`project`** — `project "optional name" { ... }`

| Property        | Required | Default | Notes                                       |
| --------------- | -------- | ------- | ------------------------------------------- |
| `units`         | no       | `mm`    | `mm`, `cm`, or `m`                          |
| `wallThickness` | no       | `100mm` | Inherited by rooms that don't set their own |

**`room <id>`** — declared inside `project`; can contain `door`, `window`, `furniture`, and `closet` blocks.

| Property        | Required | Default                   | Notes                     |
| --------------- | -------- | ------------------------- | ------------------------- |
| `at`            | yes      | —                         | `x, y`, top-left corner   |
| `size`          | yes      | —                         | `width x height`          |
| `label`         | no       | —                         | Text shown on the drawing |
| `wallThickness` | no       | project's `wallThickness` |                           |

**`door <id>` / `window <id>`** — declared inside a `room`; the opening is projected onto the chosen wall at `offset`.

| Property               | Required | Default | Notes                                                                  |
| ---------------------- | -------- | ------- | ---------------------------------------------------------------------- |
| `wall`                 | yes      | —       | `north`, `south`, `east`, or `west`                                    |
| `offset`               | yes      | —       | Distance along the wall from its left/top corner to the opening's edge |
| `width`                | yes      | —       |                                                                        |
| `height`               | no       | —       |                                                                        |
| `swing` _(door only)_  | no       | —       | `in-left`, `in-right`, `out-left`, `out-right`, `sliding`, or `none`   |
| `sill` _(window only)_ | no       | —       | Height of the sill above the floor                                     |

**`furniture <id>` / `closet <id>`** — declared inside a `room`.

| Property   | Required | Default | Notes                                                             |
| ---------- | -------- | ------- | ----------------------------------------------------------------- |
| `at`       | yes      | —       | `x, y`, top-left corner, local to the room                        |
| `size`     | yes      | —       | `width x height`, before rotation                                 |
| `type`     | no       | —       | Free text, e.g. `sofa`, `table`, `bed` — used as a fallback label |
| `rotation` | no       | `0deg`  |                                                                   |
| `label`    | no       | —       | Text shown on the drawing (overrides `type`)                      |

A door/window that extends past the end of its wall, furniture that falls outside its room, two openings overlapping on the same wall, two rooms overlapping, and duplicate ids are all flagged as errors or warnings while you edit.

### Language

The toolbar's **EN / ES** toggle switches both the UI and every diagnostic message between English and Spanish. Your choice is remembered across visits.

## Current limitations

- Rectangular rooms only.
- No zoom/pan or visual grid (there is 50mm grid snapping while dragging, and 15° snapping while rotating).
- Rooms and closets can't be added or duplicated from the graphical interface — only doors, windows, and furniture can, and any element can be deleted; adding rooms/closets or duplicating anything still requires editing the text.
- No export to PNG or PDF (SVG only).
- Furniture-to-furniture collisions aren't flagged (only overlap with the room's bounds is).

## Roadmap

1. Add/duplicate rooms and closets from the plan.
2. Zoom, pan, and a visual grid with configurable snapping.
3. Richer persistence than a single last-plan autosave (e.g. multiple named plans, IndexedDB).
4. Export to PNG and PDF.
5. Non-rectangular rooms (arbitrary polygons).
6. Spatial relationships in the DSL (`eastOf`, `sharesWallWith`, etc.) as an alternative to absolute coordinates.
7. Performance optimization at 100+ rooms / 1000+ objects (viewport virtualization, possible Canvas fallback).

## Development

Requires Node.js 20+ and npm.

```bash
npm install
npm run dev   # http://localhost:5173
```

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

Pushes to `main` build and publish the site to GitHub Pages automatically (see `.github/workflows/deploy.yml`).

### Architecture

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
- **`src/canvas/`** — SVG rendering of the plan, drag-to-move, resize/rotate handles, and `svg-export.ts` (serializes the live render into a standalone SVG file for download — strips editing-only affordances, inlines the app's CSS custom properties as literal colors).
- **`src/i18n/`** — translation dictionaries (English/Spanish) and the active-language state, read by the DSL/domain layers (diagnostic messages) and by the UI.
- **`src/files/`** — browser-only download helpers (Blob URL + a synthetic, immediately-clicked link) shared by the `.floorml` and SVG export buttons.

#### Loop-free bidirectional synchronization

- **Text → Model**: every editor change is debounced (200ms) and triggers a full reparse that replaces `sourceText`/`cst`/`ast`/`project`/`diagnostics`. If the new text has blocking errors, **`project` is not replaced** — the plan keeps showing the last valid state while the user fixes the error (with diagnostics already updated).
- **Model → Text**: a `Command` (e.g. `MoveElementCommand`) mutates `project` directly and generates a text patch. That patch is applied to the editor as a CodeMirror transaction **tagged with `origin: 'app'`**. The sync listener detects that tag and, instead of triggering a full reparse, only refreshes the `id → CstNode` index (a silent reparse) — the domain model was already mutated directly by the command and is not re-derived from the text, avoiding an update cycle.
- **Stable ids**: every entity (`room`, `door`, `window`, `furniture`, `closet`) uses the identifier the user writes in the DSL as its stable id, in a flat namespace global to the project. That same id links the CST node, the domain model node, the SVG element (`data-entity-id`), and the selection.

### Key decisions

- **Custom recursive-descent parser** (not Chevrotain/Peggy/Lezer): full control over error messages, and required for the lossless CST that incremental patching depends on.
- **CodeMirror 6** over Monaco: its `ChangeSet`/`Transaction` model maps directly onto minimal-patch generation and automatically preserves cursor/selection/scroll. The native `history()` extension is deliberately excluded — `CommandBus` is the single source of undo/redo.
- **SVG** for rendering: native per-element interactivity (selection, clicks), good export quality. The geometry engine exposes `Polygon` (not just `Rect`) so that adding irregular rooms in the future won't require rewriting rendering or collision detection.
- **Integer millimeters** as the single internal unit: avoids floating-point rounding errors in geometric comparisons. The UI can display cm/m as a presentation-layer conversion.
- **Flat, global id namespace**: moving an entity between rooms doesn't require renaming it.
- **Dictionary-based i18n with no runtime templating**: parameterized messages are plain TypeScript functions (e.g. `duplicateId: (id: string) => ...`) checked against a shared `Dictionary` interface, so a missing or mistyped translation key is a compile-time error rather than a runtime gap.
