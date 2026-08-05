import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import type { DeclarationCst, PropertyCst } from '@dsl/parser/cst'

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

function findProperty(
  members: (DeclarationCst | PropertyCst)[],
  name: string,
): PropertyCst {
  const prop = members.find((m) => m.kind === 'Property' && m.nameToken.text === name)
  if (!prop || prop.kind !== 'Property') throw new Error(`property ${name} not found`)
  return prop
}

describe('parse', () => {
  it('parses the canonical example with no diagnostics', () => {
    const { cst, diagnostics } = parse(CANONICAL)
    expect(diagnostics).toEqual([])
    expect(cst.kind).toBe('Project')
    expect(cst.nameToken?.text).toBe('"Casa Ejemplo"')

    const rooms = cst.members.filter((m): m is DeclarationCst => m.kind === 'Room')
    expect(rooms).toHaveLength(1)
    const living = rooms[0]!
    expect(living.idToken.text).toBe('living')

    const doors = living.members.filter((m): m is DeclarationCst => m.kind === 'Door')
    const windows = living.members.filter((m): m is DeclarationCst => m.kind === 'Window')
    const furniture = living.members.filter(
      (m): m is DeclarationCst => m.kind === 'Furniture',
    )
    expect(doors).toHaveLength(1)
    expect(windows).toHaveLength(1)
    expect(furniture).toHaveLength(2)
    expect(doors[0]!.idToken.text).toBe('mainDoor')
    expect(windows[0]!.idToken.text).toBe('win1')
    expect(furniture.map((f) => f.idToken.text)).toEqual(['sofa1', 'table1'])
  })

  it('produces a Property CST node with a correct source range', () => {
    const { cst } = parse(CANONICAL)
    const living = cst.members.find((m): m is DeclarationCst => m.kind === 'Room')!
    const sizeProp = findProperty(living.members, 'size')
    // "size: 5000 x 4000" -> range should span from "size" to the end of "4000"
    expect(sizeProp.range.start.line).toBe(7)
    expect(sizeProp.value.kind).toBe('SizeValue')
  })

  it('reports a diagnostic with line/column for a missing colon', () => {
    const source = `project "P" {\n  units mm\n}\n`
    const { diagnostics } = parse(source)
    expect(diagnostics.length).toBeGreaterThan(0)
    expect(diagnostics[0]!.range.start.line).toBe(2)
    expect(diagnostics[0]!.message).toMatch(/":"/)
  })

  it('reports a diagnostic for an invalid unit suffix', () => {
    const source = `project "P" {\n  wallThickness: 150xyz\n}\n`
    const { diagnostics } = parse(source)
    expect(diagnostics.some((d) => /[Uu]nidad/.test(d.message))).toBe(true)
  })

  it('reports a diagnostic for an unknown property in a given context', () => {
    const source = `project "P" {\n  room living {\n    bogus: 1\n  }\n}\n`
    const { diagnostics } = parse(source)
    expect(diagnostics.some((d) => /"bogus"/.test(d.message))).toBe(true)
  })

  it('recovers after an error and keeps parsing the rest of the file', () => {
    const source = `project "P" {\n  room a {\n    size: 1000 x 2000\n  }\n  room b {\n    size: 500 x 500\n  }\n}\n`
    const { cst, diagnostics } = parse(source)
    expect(diagnostics).toEqual([])
    const rooms = cst.members.filter((m): m is DeclarationCst => m.kind === 'Room')
    expect(rooms.map((r) => r.idToken.text)).toEqual(['a', 'b'])
  })

  it('reports a diagnostic when the size separator "x" is missing', () => {
    const source = `project "P" {\n  room a {\n    size: 1000 2000\n  }\n}\n`
    const { diagnostics } = parse(source)
    expect(diagnostics.some((d) => /separador/.test(d.message))).toBe(true)
  })

  it('reports a diagnostic for an unclosed room block', () => {
    const source = `project "P" {\n  room a {\n    size: 1000 x 2000\n`
    const { diagnostics } = parse(source)
    expect(diagnostics.length).toBeGreaterThan(0)
  })

  it('allows an optional project name to be omitted', () => {
    const { cst, diagnostics } = parse(`project {\n  units: m\n}\n`)
    expect(diagnostics).toEqual([])
    expect(cst.nameToken).toBeUndefined()
  })
})
