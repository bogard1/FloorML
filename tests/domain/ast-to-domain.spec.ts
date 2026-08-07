import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildEntityIndex } from '@domain/entity-index'

const CANONICAL = `project "Casa Ejemplo" {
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

    furniture table1 {
      type: table
      at: 2800, 1500
      size: 1200 x 800
      rotation: 90deg
    }
  }
}
`

function buildProject(source: string) {
  const { cst, diagnostics: parseDiagnostics } = parse(source)
  const { ast, diagnostics: astDiagnostics } = cstToAst(cst)
  const project = astToDomain(ast)
  return { project, ast, diagnostics: [...parseDiagnostics, ...astDiagnostics] }
}

describe('cstToAst', () => {
  it('resolves the canonical example with no diagnostics', () => {
    const { ast, diagnostics } = buildProject(CANONICAL)
    expect(diagnostics).toEqual([])
    expect(ast.name).toBe('Casa Ejemplo')
    expect(ast.units).toBe('mm')
    expect(ast.wallThickness).toBe(150)
    expect(ast.rooms).toHaveLength(1)
  })

  it('normalizes lengths with explicit units to millimeters', () => {
    const source = `project "P" {\n  room r {\n    at: 1, 1\n    size: 1cm x 1m\n  }\n}\n`
    const { ast } = buildProject(source)
    expect(ast.rooms[0]!.size).toEqual({ width: 10, height: 1000 })
  })

  it('falls back to project units for values without an explicit suffix', () => {
    const source = `project "P" {\n  units: cm\n  room r {\n    at: 0, 0\n    size: 500 x 400\n  }\n}\n`
    const { ast } = buildProject(source)
    expect(ast.rooms[0]!.size).toEqual({ width: 5000, height: 4000 })
  })

  it('normalizes rotation to a value between 0 and 360 degrees', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 1000 x 1000\n    furniture f {\n      at: 0, 0\n      size: 100 x 100\n      rotation: 450deg\n    }\n  }\n}\n`
    const { ast } = buildProject(source)
    expect(ast.rooms[0]!.furniture[0]!.rotation).toBe(90)
  })

  it('reports a diagnostic when a required property is missing', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n  }\n}\n`
    const { diagnostics } = buildProject(source)
    expect(diagnostics.some((d) => /"size"/.test(d.message))).toBe(true)
  })

  it('reports a diagnostic for an invalid wall side', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 1000 x 1000\n    door d {\n      wall: northwest\n      offset: 0\n      width: 100\n    }\n  }\n}\n`
    const { diagnostics } = buildProject(source)
    expect(diagnostics.some((d) => /[Ww]all/.test(d.message))).toBe(true)
  })
})

describe('astToDomain', () => {
  it('derives four walls per room from the rect and wall thickness', () => {
    const { project } = buildProject(CANONICAL)
    const room = project.rooms[0]!
    expect(room.walls.map((w) => w.side).sort()).toEqual([
      'east',
      'north',
      'south',
      'west',
    ])
    expect(room.walls.every((w) => w.thickness === 150)).toBe(true)
  })

  it('derives a rectangular outline polygon from the room rect', () => {
    const { project } = buildProject(CANONICAL)
    const room = project.rooms[0]!
    expect(room.outline.points).toEqual([
      { x: 0, y: 0 },
      { x: 5000, y: 0 },
      { x: 5000, y: 4000 },
      { x: 0, y: 4000 },
    ])
  })

  it('computes an axis-aligned OBB for unrotated furniture', () => {
    const { project } = buildProject(CANONICAL)
    const sofa = project.rooms[0]!.furniture.find((f) => f.id === 'sofa1')!
    expect(sofa.obb.points).toEqual([
      { x: 500, y: 300 },
      { x: 2500, y: 300 },
      { x: 2500, y: 1200 },
      { x: 500, y: 1200 },
    ])
  })

  it('rotates the OBB for rotated furniture around its own center', () => {
    const { project } = buildProject(CANONICAL)
    const table = project.rooms[0]!.furniture.find((f) => f.id === 'table1')!
    // 1200 x 800 rotated 90deg -> footprint becomes 800 x 1200
    const xs = table.obb.points.map((p) => p.x)
    const ys = table.obb.points.map((p) => p.y)
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(800, 6)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(1200, 6)
  })

  it('builds doors and windows with the correct wall side and offsets', () => {
    const { project } = buildProject(CANONICAL)
    const room = project.rooms[0]!
    expect(room.doors[0]).toMatchObject({
      id: 'mainDoor',
      wallSide: 'south',
      offset: 1200,
      width: 900,
    })
    expect(room.windows[0]).toMatchObject({
      id: 'win1',
      wallSide: 'north',
      offset: 800,
      width: 1200,
    })
  })
})

describe('buildEntityIndex', () => {
  it('indexes every room, opening, and furniture id in a flat global namespace', () => {
    const { project } = buildProject(CANONICAL)
    const { index, duplicateIds } = buildEntityIndex(project)
    expect(duplicateIds).toEqual([])
    expect([...index.keys()].sort()).toEqual(
      ['living', 'mainDoor', 'win1', 'sofa1', 'table1'].sort(),
    )
  })

  it('reports duplicate ids across different entity kinds', () => {
    const source = `project "P" {\n  room a {\n    at: 0, 0\n    size: 1000 x 1000\n    furniture a {\n      at: 0, 0\n      size: 100 x 100\n    }\n  }\n}\n`
    const { project } = buildProject(source)
    const { duplicateIds } = buildEntityIndex(project)
    expect(duplicateIds).toEqual(['a'])
  })
})
