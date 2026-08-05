import type { Point } from './primitives'

/**
 * Maps between plan coordinates (mm, y-down, origin at the project's 0,0) and
 * screen/SVG coordinates (px): screen = plan * scale + offset.
 */
export interface ViewTransform {
  scale: number // screen px per plan mm
  offsetX: number
  offsetY: number
}

export function identityViewTransform(): ViewTransform {
  return { scale: 1, offsetX: 0, offsetY: 0 }
}

export function planToScreen(t: ViewTransform, p: Point): Point {
  return { x: p.x * t.scale + t.offsetX, y: p.y * t.scale + t.offsetY }
}

export function screenToPlan(t: ViewTransform, p: Point): Point {
  return { x: (p.x - t.offsetX) / t.scale, y: (p.y - t.offsetY) / t.scale }
}
