import { describe, expect, it } from 'vitest'
import { openingFitsOnWall, projectOpeningOnWall } from '@geometry/opening-projection'

describe('projectOpeningOnWall', () => {
  const southWall = {
    segment: { start: { x: 0, y: 4000 }, end: { x: 5000, y: 4000 } },
    thickness: 150,
  }

  it('projects a door onto the wall centerline at the given offset', () => {
    const opening = projectOpeningOnWall(southWall, 1200, 900)
    expect(opening.start).toEqual({ x: 1200, y: 4000 })
    expect(opening.end).toEqual({ x: 2100, y: 4000 })
  })
})

describe('openingFitsOnWall', () => {
  const wall = {
    segment: { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } },
    thickness: 150,
  }

  it('is true when the opening fits within the wall length', () => {
    expect(openingFitsOnWall(wall, 1200, 900)).toBe(true)
  })

  it('is false when the opening exceeds the wall length', () => {
    expect(openingFitsOnWall(wall, 4800, 900)).toBe(false)
  })

  it('is false for a negative offset', () => {
    expect(openingFitsOnWall(wall, -100, 900)).toBe(false)
  })
})
