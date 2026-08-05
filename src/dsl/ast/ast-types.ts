import type { SourceRange } from '../lexer/tokens'
import type { DeclarationCst, ProjectCst } from '../parser/cst'

export type LengthUnit = 'mm' | 'cm' | 'm'

export interface ProjectAst {
  cst: ProjectCst
  name: string | undefined
  units: LengthUnit
  wallThickness: number // mm
  rooms: RoomAst[]
}

export interface RoomAst {
  cst: DeclarationCst
  id: string
  idRange: SourceRange
  at: { x: number; y: number } // mm, absolute
  size: { width: number; height: number } // mm
  label: string | undefined
  wallThickness: number // mm
  doors: OpeningAst[]
  windows: OpeningAst[]
  furniture: FurnitureAst[]
  closets: FurnitureAst[]
}

export interface OpeningAst {
  cst: DeclarationCst
  kind: 'door' | 'window'
  id: string
  wall: string // raw enum text, validated against WallSide
  offset: number // mm
  width: number // mm
  height: number | undefined // mm
  swing: string | undefined // doors only, raw enum text
  sill: number | undefined // windows only, mm
}

export interface FurnitureAst {
  cst: DeclarationCst
  kind: 'furniture' | 'closet'
  id: string
  type: string | undefined
  at: { x: number; y: number } // mm, local to the containing room
  size: { width: number; height: number } // mm
  rotation: number // degrees, normalized 0-360
  label: string | undefined
}
