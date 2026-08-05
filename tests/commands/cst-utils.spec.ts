import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import {
  buildCstIndex,
  findEntityAtPosition,
  findMemberProperty,
} from '@commands/cst-utils'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n    }\n  }\n}\n`

describe('buildCstIndex', () => {
  it('indexes every declaration by its id', () => {
    const { cst } = parse(SOURCE)
    const index = buildCstIndex(cst)
    expect([...index.keys()].sort()).toEqual(['living', 'sofa1'])
  })
})

describe('findMemberProperty', () => {
  it('finds a property by name within a declaration', () => {
    const { cst } = parse(SOURCE)
    const living = buildCstIndex(cst).get('living')!
    expect(findMemberProperty(living, 'size')?.value.kind).toBe('SizeValue')
  })

  it('returns undefined for a property that is not present', () => {
    const { cst } = parse(SOURCE)
    const living = buildCstIndex(cst).get('living')!
    expect(findMemberProperty(living, 'label')).toBeUndefined()
  })
})

describe('findEntityAtPosition', () => {
  it('returns the innermost declaration id containing the position', () => {
    const { cst } = parse(SOURCE)
    const sofaIdIndex = SOURCE.indexOf('sofa1')
    expect(findEntityAtPosition(cst, sofaIdIndex + 2)).toBe('sofa1')
  })

  it('returns the room id when the position is inside the room but outside furniture', () => {
    const { cst } = parse(SOURCE)
    const atIndex = SOURCE.indexOf('at: 0, 0')
    expect(findEntityAtPosition(cst, atIndex)).toBe('living')
  })

  it('returns undefined when the position is outside every declaration', () => {
    const { cst } = parse(SOURCE)
    expect(findEntityAtPosition(cst, 0)).toBeUndefined()
  })
})
