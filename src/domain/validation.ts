import { polygonContains, rectsOverlap } from '@geometry/collision'
import { openingFitsOnWall } from '@geometry/opening-projection'
import type { Diagnostic, SourceRange } from '../dsl/lexer/tokens'
import type { ProjectAst } from '../dsl/ast/ast-types'
import { buildEntityIndex } from './entity-index'
import type { Project, Room } from './model'

const ZERO_RANGE: SourceRange = {
  start: { index: 0, line: 1, column: 1 },
  end: { index: 0, line: 1, column: 1 },
}

/** Semantic checks that go beyond syntax: overlaps, out-of-bounds geometry, duplicate ids. */
export function validateProject(project: Project, ast: ProjectAst): Diagnostic[] {
  const diagnostics: Diagnostic[] = []
  const idRanges = collectIdRanges(ast)
  const rangeFor = (id: string): SourceRange => idRanges.get(id) ?? ZERO_RANGE

  const { duplicateIds } = buildEntityIndex(project)
  for (const id of duplicateIds) {
    diagnostics.push({
      message: `Identificador duplicado: "${id}" ya está en uso en otro elemento del proyecto`,
      range: rangeFor(id),
      severity: 'error',
    })
  }

  for (const room of project.rooms) {
    if (room.size.width <= 0 || room.size.height <= 0) {
      diagnostics.push({
        message: `La habitación "${room.id}" tiene un tamaño inválido (debe ser mayor que cero)`,
        range: rangeFor(room.id),
        severity: 'error',
      })
    }

    for (const opening of [...room.doors, ...room.windows]) {
      if (opening.width <= 0) {
        diagnostics.push({
          message: `"${opening.id}" tiene un ancho inválido (debe ser mayor que cero)`,
          range: rangeFor(opening.id),
          severity: 'error',
        })
      }
      const wall = room.walls.find((w) => w.side === opening.wallSide)
      if (wall && !openingFitsOnWall(wall, opening.offset, opening.width)) {
        diagnostics.push({
          message: `"${opening.id}" excede el largo del muro "${opening.wallSide}" de la habitación "${room.id}"`,
          range: rangeFor(opening.id),
          severity: 'error',
        })
      }
    }

    diagnostics.push(...findOverlappingOpenings(room, rangeFor))

    for (const furniture of [...room.furniture, ...room.closets]) {
      if (furniture.size.width <= 0 || furniture.size.height <= 0) {
        diagnostics.push({
          message: `"${furniture.id}" tiene un tamaño inválido (debe ser mayor que cero)`,
          range: rangeFor(furniture.id),
          severity: 'error',
        })
        continue
      }
      if (!polygonContains(room.outline, furniture.obb)) {
        diagnostics.push({
          message: `"${furniture.id}" queda fuera de los límites de la habitación "${room.id}"`,
          range: rangeFor(furniture.id),
          severity: 'warning',
        })
      }
    }
  }

  for (let i = 0; i < project.rooms.length; i++) {
    for (let j = i + 1; j < project.rooms.length; j++) {
      const a = project.rooms[i]!
      const b = project.rooms[j]!
      if (rectsOverlap(roomRect(a), roomRect(b))) {
        diagnostics.push({
          message: `Las habitaciones "${a.id}" y "${b.id}" se solapan`,
          range: rangeFor(a.id),
          severity: 'error',
        })
      }
    }
  }

  return diagnostics
}

function roomRect(room: Room): { x: number; y: number; width: number; height: number } {
  return { x: room.at.x, y: room.at.y, width: room.size.width, height: room.size.height }
}

function findOverlappingOpenings(
  room: Room,
  rangeFor: (id: string) => SourceRange,
): Diagnostic[] {
  const diagnostics: Diagnostic[] = []
  const bySide = new Map<string, { id: string; offset: number; width: number }[]>()

  for (const opening of [...room.doors, ...room.windows]) {
    const list = bySide.get(opening.wallSide) ?? []
    list.push({ id: opening.id, offset: opening.offset, width: opening.width })
    bySide.set(opening.wallSide, list)
  }

  for (const openings of bySide.values()) {
    for (let i = 0; i < openings.length; i++) {
      for (let j = i + 1; j < openings.length; j++) {
        const a = openings[i]!
        const b = openings[j]!
        const overlap = a.offset < b.offset + b.width && b.offset < a.offset + a.width
        if (overlap) {
          diagnostics.push({
            message: `"${a.id}" y "${b.id}" se superponen en el mismo muro`,
            range: rangeFor(a.id),
            severity: 'error',
          })
        }
      }
    }
  }

  return diagnostics
}

function collectIdRanges(ast: ProjectAst): Map<string, SourceRange> {
  const map = new Map<string, SourceRange>()
  for (const room of ast.rooms) {
    map.set(room.id, room.idRange)
    for (const opening of [...room.doors, ...room.windows]) {
      map.set(opening.id, opening.cst.idToken.range)
    }
    for (const furniture of [...room.furniture, ...room.closets]) {
      map.set(furniture.id, furniture.cst.idToken.range)
    }
  }
  return map
}
