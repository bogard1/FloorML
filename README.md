# FloorML

FloorML es una aplicación web para diseñar planos arquitectónicos simples (viviendas, oficinas) a partir de un lenguaje de texto declarativo propio (`.floorml`), con **sincronización bidireccional** entre el texto y un editor gráfico 2D: editar el código actualiza el plano, y arrastrar elementos en el plano reescribe el código — preservando comentarios y formato.

Este repositorio contiene el prototipo funcional del MVP ("vertical slice"): editor de código, una habitación con una puerta, una ventana y dos muebles, render SVG, selección sincronizada en ambas direcciones, y arrastre de muebles con actualización automática del archivo.

## Arquitectura

```
DSL (texto)
  │ tokenize()          src/dsl/lexer
  ▼
Tokens (lossless, con trivia)
  │ parse()             src/dsl/parser
  ▼
CST (Concrete Syntax Tree, con rangos de origen)
  │ cstToAst()          src/dsl/ast
  ▼
AST (valores normalizados a milímetros)
  │ astToDomain()        src/domain
  ▼
Domain Model (Project, Room, Wall, Door, Window, Furniture)
  │
  ├─► validateProject()  src/domain/validation.ts   → Diagnostic[]
  └─► render             src/canvas (SVG)
```

- **`src/dsl/`** — parser recursivo-descendente escrito a mano. `lexer/` tokeniza preservando toda la trivia (espacios y comentarios) adjunta a cada token; `parser/` construye un CST con rangos de origen exactos; `ast/` resuelve unidades y construye el AST; `printer/` reconstruye texto sin pérdida a partir de tokens (usado para verificar el round-trip).
- **`src/geometry/`** — primitivas geométricas puras (Point, Vector, Size, Rect, Segment, Polygon, Matrix2D), colisión (AABB, SAT para polígonos convexos, punto-en-polígono), snapping a grilla, proyección de aberturas sobre un muro, y transformación de coordenadas. Sin dependencias de React ni del dominio.
- **`src/domain/`** — modelo de dominio (independiente del parser), derivación de AST a domain model (paredes, contornos y OBB de muebles calculados con el motor geométrico), índice de entidades (namespace plano de ids) y validación semántica.
- **`src/commands/`** — el único camino para mutar el domain model. Cada `Command` muta el modelo y genera un parche textual mínimo (`{from, to, insert}`) localizando el nodo CST correspondiente vía un índice `id → CstNode`. `CommandBus` mantiene el historial de undo/redo.
- **`src/store/`** — store de Zustand (`useProjectStore`) que mantiene `sourceText`, `cst`, `ast`, `project`, `diagnostics`, la selección activa y el `CommandBus`.
- **`src/editor/`** — integración con CodeMirror 6: resaltado de sintaxis (`StreamLanguage` propio, independiente del parser semántico), diagnósticos en el gutter, y el mecanismo anti-loop de sincronización (`sync-listener.ts`).
- **`src/canvas/`** — render SVG del plano y arrastre de muebles.

### Sincronización bidireccional sin loops

- **Texto → Modelo**: cada cambio en el editor se debounce (200ms) y dispara un reparseo completo que reemplaza `sourceText`/`cst`/`ast`/`project`/`diagnostics`. Si el nuevo texto tiene errores bloqueantes, **`project` no se reemplaza** — el plano sigue mostrando el último estado válido mientras el usuario corrige el error (con los diagnósticos ya actualizados).
- **Modelo → Texto**: un `Command` (p. ej. `MoveElementCommand`) muta `project` directamente y genera un parche textual. Ese parche se aplica al editor como una transacción de CodeMirror **etiquetada con `origin: 'app'`**. El listener de sincronización detecta esa etiqueta y, en vez de disparar un reparseo completo, solo refresca el índice `id → CstNode` (reparseo silencioso) — el domain model ya fue mutado directamente por el comando y no se vuelve a derivar del texto, evitando así un ciclo de actualizaciones.
- **IDs estables**: cada entidad (`room`, `door`, `window`, `furniture`, `closet`) usa el identificador que el usuario escribe en el DSL como su id estable, en un namespace plano y global al proyecto. Ese mismo id vincula el nodo CST, el nodo del domain model, el elemento SVG (`data-entity-id`) y la selección.

## Instalación

Requiere Node.js 20+ y npm.

```bash
npm install
```

## Comandos

| Comando                | Descripción                                           |
| ---------------------- | ----------------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo con HMR                        |
| `npm run build`        | Typecheck + build de producción a `dist/`             |
| `npm run preview`      | Sirve el build de producción localmente               |
| `npm run test`         | Corre la suite de tests (Vitest) una vez              |
| `npm run test:watch`   | Tests en modo watch                                   |
| `npm run typecheck`    | Typecheck con TypeScript en modo estricto, sin emitir |
| `npm run lint`         | ESLint                                                |
| `npm run format`       | Formatea el código con Prettier                       |
| `npm run format:check` | Verifica el formato sin modificar archivos            |

## Ejemplo del DSL

```floorml
project "Casa Ejemplo" {
  units: mm
  wallThickness: 150mm

  room living {
    at: 0, 0
    size: 5000 x 4000
    label: "Sala"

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

El ejemplo completo vive en `src/examples/starter.floorml` y se carga automáticamente al abrir la app (botón **"Reiniciar ejemplo"** en la barra superior para restaurarlo).

## Decisiones principales

- **Parser recursivo-descendente propio** (no Chevrotain/Peggy/Lezer): control total sobre los mensajes de error y necesario para el CST lossless que sostiene el patching incremental.
- **CodeMirror 6** sobre Monaco: su modelo de `ChangeSet`/`Transaction` encaja directamente con la generación de parches mínimos y preserva cursor/selección/scroll automáticamente. Se excluye deliberadamente la extensión `history()` nativa — el `CommandBus` es la única fuente de undo/redo.
- **SVG** para el render: interactividad nativa por elemento (selección, clic), buena calidad de export. El motor geométrico expone `Polygon` (no solo `Rect`) para que agregar habitaciones irregulares en el futuro no requiera reescribir el render ni la colisión.
- **Milímetros enteros** como unidad interna única: evita errores de redondeo de punto flotante en comparaciones geométricas. La UI puede mostrar cm/m como conversión de presentación.
- **Namespace de ids plano y global**: mover una entidad entre habitaciones no exige renombrarla.

La propuesta técnica completa (comparación de tecnologías, gramática EBNF, modelo de AST/dominio, estrategia de preservación de formato, riesgos técnicos) fue elaborada como plan previo a la implementación.

## Limitaciones actuales

- Habitaciones rectangulares únicamente (el modelo ya usa `Polygon` internamente, pero el DSL no soporta vértices arbitrarios todavía).
- Sin zoom/pan/cuadrícula visual en el plano (el snapping a grilla de 50mm sí está activo al arrastrar).
- Sin redimensionar habitaciones/muebles ni rotar muebles gráficamente (solo mover, vía arrastre).
- Sin agregar/eliminar elementos desde la interfaz gráfica (solo editando el texto).
- Sin exportar a SVG/PNG/PDF ni guardar/abrir archivos `.floorml` desde disco.
- Reparseo completo (no incremental) en cada patch — suficiente a esta escala, pero no optimizado para archivos muy grandes.
- Colisión mueble-mueble no bloquea la edición (solo el solape con los límites de la habitación se marca como advertencia visual).

## Roadmap

1. Redimensionar habitaciones y muebles, rotar muebles gráficamente.
2. Agregar/eliminar/duplicar elementos desde el plano.
3. Zoom, pan y cuadrícula visual con snapping configurable.
4. Guardar/abrir archivos `.floorml` (File System Access API / descarga-carga) y persistencia en `localStorage`/IndexedDB.
5. Exportar a SVG, PNG y PDF.
6. Habitaciones no rectangulares (polígonos arbitrarios).
7. Relaciones espaciales en el DSL (`eastOf`, `sharesWallWith`, etc.) como alternativa a coordenadas absolutas.
8. Optimización de rendimiento a 100+ habitaciones / 1000+ objetos (virtualización por viewport, posible fallback a Canvas).
