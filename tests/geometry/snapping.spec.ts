import { describe, expect, it } from 'vitest'
import { snapPoint, snapValue } from '@geometry/snapping'

describe('snapValue', () => {
  it('rounds to the nearest grid multiple', () => {
    expect(snapValue(123, 50)).toBe(100)
    expect(snapValue(126, 50)).toBe(150)
  })

  it('passes the value through unchanged when gridSize is 0', () => {
    expect(snapValue(123, 0)).toBe(123)
  })
})

describe('snapPoint', () => {
  it('snaps both coordinates independently', () => {
    expect(snapPoint({ x: 123, y: 480 }, 100)).toEqual({ x: 100, y: 500 })
  })
})
