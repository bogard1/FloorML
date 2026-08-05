import type { Diagnostic, Token } from '../lexer/tokens'
import type {
  AngleValueCst,
  CoordinateValueCst,
  DeclarationCst,
  EnumValueCst,
  LengthValueCst,
  MemberCst,
  ProjectCst,
  PropertyCst,
  SizeValueCst,
  StringValueCst,
} from '../parser/cst'
import type {
  FurnitureAst,
  LengthUnit,
  OpeningAst,
  ProjectAst,
  RoomAst,
} from './ast-types'

export interface CstToAstResult {
  ast: ProjectAst
  diagnostics: Diagnostic[]
}

const UNIT_TO_MM: Record<LengthUnit, number> = { mm: 1, cm: 10, m: 1000 }
const DEFAULT_UNITS: LengthUnit = 'mm'
const DEFAULT_WALL_THICKNESS_MM = 100
const WALL_SIDES = new Set(['north', 'south', 'east', 'west'])
const SWING_TYPES = new Set([
  'in-left',
  'in-right',
  'out-left',
  'out-right',
  'sliding',
  'none',
])

/** Resolves a lossless CST into the semantic AST: numeric values with units are
 * normalized to integer millimeters, using the project's declared unit as the
 * default for any value that omits an explicit unit suffix. */
export function cstToAst(cst: ProjectCst): CstToAstResult {
  const diagnostics: Diagnostic[] = []
  const properties = findProperties(cst.members)
  const roomDecls = findDeclarations(cst.members, 'Room')

  const unitsProp = properties.find((p) => p.nameToken.text === 'units')
  const units = resolveUnitsEnum(unitsProp, diagnostics) ?? DEFAULT_UNITS

  const wallThicknessProp = properties.find((p) => p.nameToken.text === 'wallThickness')
  const wallThickness = wallThicknessProp
    ? resolveLength(wallThicknessProp.value as LengthValueCst, units)
    : DEFAULT_WALL_THICKNESS_MM

  const name = cst.nameToken ? stripQuotes(cst.nameToken.text) : undefined
  const rooms = roomDecls.map((decl) =>
    resolveRoom(decl, units, wallThickness, diagnostics),
  )

  return { ast: { cst, name, units, wallThickness, rooms }, diagnostics }
}

function findProperties(members: MemberCst[]): PropertyCst[] {
  return members.filter((m): m is PropertyCst => m.kind === 'Property')
}

function findDeclarations(
  members: MemberCst[],
  kind: DeclarationCst['kind'],
): DeclarationCst[] {
  return members.filter((m): m is DeclarationCst => m.kind === kind)
}

function findProp(members: MemberCst[], name: string): PropertyCst | undefined {
  return findProperties(members).find((p) => p.nameToken.text === name)
}

function requireProp(
  members: MemberCst[],
  name: string,
  contextLabel: string,
  idToken: Token,
  diagnostics: Diagnostic[],
): PropertyCst | undefined {
  const prop = findProp(members, name)
  if (!prop) {
    diagnostics.push({
      message: `Falta la propiedad requerida "${name}" en ${contextLabel}`,
      range: idToken.range,
      severity: 'error',
    })
  }
  return prop
}

function parseLengthToken(token: Token, projectUnits: LengthUnit): number {
  const match = /^(-?\d+(?:\.\d+)?)([A-Za-z]*)$/.exec(token.text)
  const numeric = match ? Number(match[1]) : 0
  const suffix = match?.[2]
  const unit: LengthUnit =
    suffix === 'mm' || suffix === 'cm' || suffix === 'm' ? suffix : projectUnits
  return Math.round(numeric * UNIT_TO_MM[unit])
}

function parseAngleToken(token: Token): number {
  const match = /^(-?\d+(?:\.\d+)?)/.exec(token.text)
  const numeric = match ? Number(match[0]) : 0
  return ((numeric % 360) + 360) % 360
}

function resolveLength(value: LengthValueCst, units: LengthUnit): number {
  return parseLengthToken(value.token, units)
}

function resolveCoordinate(
  value: CoordinateValueCst,
  units: LengthUnit,
): { x: number; y: number } {
  return {
    x: parseLengthToken(value.x.token, units),
    y: parseLengthToken(value.y.token, units),
  }
}

function resolveSize(
  value: SizeValueCst,
  units: LengthUnit,
): { width: number; height: number } {
  return {
    width: parseLengthToken(value.width.token, units),
    height: parseLengthToken(value.height.token, units),
  }
}

function resolveUnitsEnum(
  prop: PropertyCst | undefined,
  diagnostics: Diagnostic[],
): LengthUnit | undefined {
  if (!prop || prop.value.kind !== 'EnumValue') return undefined
  const text = prop.value.token.text
  if (text === 'mm' || text === 'cm' || text === 'm') return text
  diagnostics.push({
    message: `Unidad de proyecto no válida: "${text}"; se esperaba mm, cm o m`,
    range: prop.value.range,
    severity: 'error',
  })
  return undefined
}

function stripQuotes(raw: string): string {
  const inner =
    raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2 ? raw.slice(1, -1) : raw
  return inner.replace(/\\(.)/g, '$1')
}

function resolveRoom(
  decl: DeclarationCst,
  units: LengthUnit,
  projectWallThickness: number,
  diagnostics: Diagnostic[],
): RoomAst {
  const contextLabel = `la habitación "${decl.idToken.text}"`
  const atProp = requireProp(decl.members, 'at', contextLabel, decl.idToken, diagnostics)
  const sizeProp = requireProp(
    decl.members,
    'size',
    contextLabel,
    decl.idToken,
    diagnostics,
  )
  const labelProp = findProp(decl.members, 'label')
  const wallThicknessProp = findProp(decl.members, 'wallThickness')

  const at = atProp
    ? resolveCoordinate(atProp.value as CoordinateValueCst, units)
    : { x: 0, y: 0 }
  const size = sizeProp
    ? resolveSize(sizeProp.value as SizeValueCst, units)
    : { width: 0, height: 0 }
  const label = labelProp
    ? stripQuotes((labelProp.value as StringValueCst).token.text)
    : undefined
  const wallThickness = wallThicknessProp
    ? resolveLength(wallThicknessProp.value as LengthValueCst, units)
    : projectWallThickness

  const doors = findDeclarations(decl.members, 'Door').map((d) =>
    resolveOpening(d, 'door', units, diagnostics),
  )
  const windows = findDeclarations(decl.members, 'Window').map((d) =>
    resolveOpening(d, 'window', units, diagnostics),
  )
  const furniture = findDeclarations(decl.members, 'Furniture').map((d) =>
    resolveFurniture(d, 'furniture', units, diagnostics),
  )
  const closets = findDeclarations(decl.members, 'Closet').map((d) =>
    resolveFurniture(d, 'closet', units, diagnostics),
  )

  return {
    cst: decl,
    id: decl.idToken.text,
    idRange: decl.idToken.range,
    at,
    size,
    label,
    wallThickness,
    doors,
    windows,
    furniture,
    closets,
  }
}

function resolveOpening(
  decl: DeclarationCst,
  kind: 'door' | 'window',
  units: LengthUnit,
  diagnostics: Diagnostic[],
): OpeningAst {
  const contextLabel = `${kind === 'door' ? 'la puerta' : 'la ventana'} "${decl.idToken.text}"`
  const wallProp = requireProp(
    decl.members,
    'wall',
    contextLabel,
    decl.idToken,
    diagnostics,
  )
  const offsetProp = requireProp(
    decl.members,
    'offset',
    contextLabel,
    decl.idToken,
    diagnostics,
  )
  const widthProp = requireProp(
    decl.members,
    'width',
    contextLabel,
    decl.idToken,
    diagnostics,
  )
  const heightProp = findProp(decl.members, 'height')
  const swingProp = findProp(decl.members, 'swing')
  const sillProp = findProp(decl.members, 'sill')

  const wall = wallProp ? (wallProp.value as EnumValueCst).token.text : 'south'
  if (wallProp && !WALL_SIDES.has(wall)) {
    diagnostics.push({
      message: `Muro "${wall}" no válido en ${contextLabel}; se esperaba north, south, east o west`,
      range: wallProp.value.range,
      severity: 'error',
    })
  }

  const swing = swingProp ? (swingProp.value as EnumValueCst).token.text : undefined
  if (swingProp && swing !== undefined && !SWING_TYPES.has(swing)) {
    diagnostics.push({
      message: `Tipo de apertura "${swing}" no válido en ${contextLabel}`,
      range: swingProp.value.range,
      severity: 'error',
    })
  }

  return {
    cst: decl,
    kind,
    id: decl.idToken.text,
    wall,
    offset: offsetProp ? resolveLength(offsetProp.value as LengthValueCst, units) : 0,
    width: widthProp ? resolveLength(widthProp.value as LengthValueCst, units) : 0,
    height: heightProp
      ? resolveLength(heightProp.value as LengthValueCst, units)
      : undefined,
    swing,
    sill: sillProp ? resolveLength(sillProp.value as LengthValueCst, units) : undefined,
  }
}

function resolveFurniture(
  decl: DeclarationCst,
  kind: 'furniture' | 'closet',
  units: LengthUnit,
  diagnostics: Diagnostic[],
): FurnitureAst {
  const contextLabel = `${kind === 'furniture' ? 'el mueble' : 'el clóset'} "${decl.idToken.text}"`
  const atProp = requireProp(decl.members, 'at', contextLabel, decl.idToken, diagnostics)
  const sizeProp = requireProp(
    decl.members,
    'size',
    contextLabel,
    decl.idToken,
    diagnostics,
  )
  const typeProp = findProp(decl.members, 'type')
  const rotationProp = findProp(decl.members, 'rotation')
  const labelProp = findProp(decl.members, 'label')

  return {
    cst: decl,
    kind,
    id: decl.idToken.text,
    type: typeProp ? (typeProp.value as EnumValueCst).token.text : undefined,
    at: atProp
      ? resolveCoordinate(atProp.value as CoordinateValueCst, units)
      : { x: 0, y: 0 },
    size: sizeProp
      ? resolveSize(sizeProp.value as SizeValueCst, units)
      : { width: 0, height: 0 },
    rotation: rotationProp
      ? parseAngleToken((rotationProp.value as AngleValueCst).token)
      : 0,
    label: labelProp
      ? stripQuotes((labelProp.value as StringValueCst).token.text)
      : undefined,
  }
}
