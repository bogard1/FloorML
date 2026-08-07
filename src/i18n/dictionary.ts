/**
 * The shape every language dictionary must implement. Diagnostic messages
 * are functions (not `{placeholder}` templates) so every message's required
 * parameters are checked by the compiler, and both `en.ts`/`es.ts` are
 * checked against this single source of truth — a missing or mistyped
 * translation is a build error, not a runtime surprise.
 */
export interface Dictionary {
  // --- Lexer diagnostics ---
  unterminatedBlockComment: () => string
  unterminatedString: () => string
  unexpectedCharacter: (char: string) => string

  // --- Parser diagnostics ---
  expectedButFound: (expected: string, found: string) => string
  expectedIdentifierFor: (context: string) => string
  unexpectedToken: (token: string) => string
  expectedProjectKeyword: () => string
  unexpectedContentAfterProject: (text: string) => string
  invalidPropertyIn: (name: string, context: string) => string
  expectedValueButFound: (found: string) => string
  expectedNumberFor: (unitLabel: string) => string
  invalidUnitFor: (unit: string, unitLabel: string, allowed: string) => string
  expectedSizeSeparator: () => string

  // Noun phrases used to build parser-time context labels (no id known yet).
  nounIdentifier: string
  nounNumber: string
  nounString: string
  nounSymbol: string
  nounEndOfFile: string
  unitLabelLength: string
  unitLabelAngle: string
  entityIndefinite: {
    project: string
    room: string
    door: string
    window: string
    furniture: string
    closet: string
  }

  // Noun phrases used to build AST-time context labels (id known): "{noun} \"{id}\"".
  entityNoun: {
    room: string
    door: string
    window: string
    furniture: string
    closet: string
  }

  // --- AST-resolution diagnostics ---
  missingRequiredProperty: (name: string, context: string) => string
  invalidProjectUnit: (unit: string) => string
  invalidWallIn: (wall: string, context: string) => string
  invalidSwingTypeIn: (swing: string, context: string) => string

  // --- Semantic validation diagnostics ---
  duplicateId: (id: string) => string
  invalidRoomSize: (id: string) => string
  invalidOpeningWidth: (id: string) => string
  openingExceedsWall: (id: string, wall: string, roomId: string) => string
  invalidFurnitureSize: (id: string) => string
  furnitureOutsideRoom: (id: string, roomId: string) => string
  roomsOverlap: (idA: string, idB: string) => string
  openingsOverlap: (idA: string, idB: string) => string

  // --- UI ---
  ui: {
    resetExample: string
    addDoor: string
    addWindow: string
    addFurniture: string
    delete: string
    openFile: string
    downloadFile: string
    downloadSvg: string
    noErrors: string
    errorsCount: (count: number) => string
    warningsCount: (count: number) => string
  }
}
