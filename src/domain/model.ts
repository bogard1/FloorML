import type { Point, Polygon, Segment, Size } from '@geometry/primitives'

export type LengthUnit = 'mm' | 'cm' | 'm'
export type WallSide = 'north' | 'south' | 'east' | 'west'
export type SwingType =
  'in-left' | 'in-right' | 'out-left' | 'out-right' | 'sliding' | 'none'

/** Not a DSL entity: derived from a Room's rect + wallThickness, no user id or CST node. */
export interface Wall {
  id: string
  roomId: string
  side: WallSide
  segment: Segment // centerline, absolute project coordinates
  thickness: number // mm
}

export interface Door {
  id: string
  kind: 'door'
  roomId: string
  wallSide: WallSide
  offset: number // mm
  width: number // mm
  height: number | undefined // mm
  swing: SwingType | undefined
}

export interface Window {
  id: string
  kind: 'window'
  roomId: string
  wallSide: WallSide
  offset: number // mm
  width: number // mm
  height: number | undefined // mm
  sill: number | undefined // mm
}

export type Opening = Door | Window

export interface Furniture {
  id: string
  kind: 'furniture' | 'closet'
  roomId: string
  type: string | undefined
  at: Point // local to the containing room, top-left, pre-rotation
  size: Size
  rotation: number // degrees, normalized 0-360
  label: string | undefined
  /** Oriented bounding box, absolute project coordinates. Derived from at+size+rotation —
   * commands that mutate those fields must recompute this alongside them. */
  obb: Polygon
}

export interface Room {
  id: string
  at: Point // absolute project coordinates
  size: Size
  label: string | undefined
  wallThickness: number // mm
  doors: Door[]
  windows: Window[]
  furniture: Furniture[]
  closets: Furniture[]
  outline: Polygon // rectangle today; a general Polygon so non-rectangular rooms don't require a model rewrite
  walls: Wall[]
}

export interface Project {
  name: string | undefined
  units: LengthUnit
  wallThickness: number // mm
  rooms: Room[]
}
