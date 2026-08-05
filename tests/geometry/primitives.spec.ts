import { describe, expect, it } from 'vitest'
import {
  closestPointOnSegment,
  distance,
  pointAlongSegment,
  polygonBoundingBox,
  rectCenter,
  rectCorners,
  rectToPolygon,
  rotatePoint,
  rotateRectToPolygon,
} from '@geometry/primitives'

describe('primitives', () => {
  it('computes distance between two points', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })

  it('computes the four corners of a rect clockwise from top-left', () => {
    const rect = { x: 10, y: 20, width: 100, height: 50 }
    expect(rectCorners(rect)).toEqual([
      { x: 10, y: 20 },
      { x: 110, y: 20 },
      { x: 110, y: 70 },
      { x: 10, y: 70 },
    ])
  })

  it('converts a rect to a polygon with matching corners', () => {
    const rect = { x: 0, y: 0, width: 10, height: 10 }
    expect(rectToPolygon(rect).points).toHaveLength(4)
  })

  it('computes the center of a rect', () => {
    expect(rectCenter({ x: 0, y: 0, width: 100, height: 50 })).toEqual({ x: 50, y: 25 })
  })

  it('rotates a point 90 degrees around a pivot', () => {
    const rotated = rotatePoint({ x: 10, y: 0 }, { x: 0, y: 0 }, 90)
    expect(rotated.x).toBeCloseTo(0, 6)
    expect(rotated.y).toBeCloseTo(10, 6)
  })

  it('rotating a rect 0 degrees yields its own corners', () => {
    const rect = { x: 0, y: 0, width: 20, height: 10 }
    const polygon = rotateRectToPolygon(rect, 0)
    expect(polygon.points.map((p) => [p.x, p.y])).toEqual([
      [0, 0],
      [20, 0],
      [20, 10],
      [0, 10],
    ])
  })

  it('rotating a rect 90 degrees around its center swaps its footprint', () => {
    const rect = { x: 0, y: 0, width: 20, height: 10 }
    const polygon = rotateRectToPolygon(rect, 90)
    const bbox = polygonBoundingBox(polygon)
    expect(bbox.width).toBeCloseTo(10, 6)
    expect(bbox.height).toBeCloseTo(20, 6)
  })

  it('finds a point at a given distance along a segment', () => {
    const segment = { start: { x: 0, y: 0 }, end: { x: 10, y: 0 } }
    expect(pointAlongSegment(segment, 4)).toEqual({ x: 4, y: 0 })
  })

  it('computes the bounding box of a polygon', () => {
    const polygon = {
      points: [
        { x: 0, y: 0 },
        { x: 5, y: -2 },
        { x: 3, y: 4 },
      ],
    }
    expect(polygonBoundingBox(polygon)).toEqual({ x: 0, y: -2, width: 5, height: 6 })
  })

  describe('closestPointOnSegment', () => {
    const segment = { start: { x: 0, y: 0 }, end: { x: 10, y: 0 } }

    it('projects a point directly above the segment onto the perpendicular foot', () => {
      const result = closestPointOnSegment({ x: 4, y: 3 }, segment)
      expect(result.point).toEqual({ x: 4, y: 0 })
      expect(result.distanceAlong).toBe(4)
      expect(result.distanceFrom).toBe(3)
    })

    it('clamps to the segment start when the projection falls before it', () => {
      const result = closestPointOnSegment({ x: -5, y: 2 }, segment)
      expect(result.point).toEqual({ x: 0, y: 0 })
      expect(result.distanceAlong).toBe(0)
    })

    it('clamps to the segment end when the projection falls past it', () => {
      const result = closestPointOnSegment({ x: 15, y: 2 }, segment)
      expect(result.point).toEqual({ x: 10, y: 0 })
      expect(result.distanceAlong).toBe(10)
    })

    it('handles a zero-length segment by returning its single point', () => {
      const point = { x: 5, y: 5 }
      const result = closestPointOnSegment({ x: 8, y: 9 }, { start: point, end: point })
      expect(result.point).toEqual(point)
      expect(result.distanceAlong).toBe(0)
      expect(result.distanceFrom).toBe(5)
    })
  })
})
