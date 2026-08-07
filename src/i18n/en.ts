import type { Dictionary } from './dictionary'

export const en: Dictionary = {
  unterminatedBlockComment: () => 'Unterminated block comment (missing "*/")',
  unterminatedString: () => 'Unterminated string (missing """)',
  unexpectedCharacter: (char) => `Unexpected character: "${char}"`,

  expectedButFound: (expected, found) => `Expected ${expected} but found ${found}`,
  expectedIdentifierFor: (context) => `Expected an identifier for ${context}`,
  unexpectedToken: (token) => `Unexpected token "${token}"`,
  expectedProjectKeyword: () => 'Expected the "project" keyword at the start of the file',
  unexpectedContentAfterProject: (text) =>
    `Unexpected content after the project's closing brace: "${text}"`,
  invalidPropertyIn: (name, context) => `Property "${name}" is not valid in ${context}`,
  expectedValueButFound: (found) => `Expected a value but found "${found}"`,
  expectedNumberFor: (unitLabel) => `Expected a number (${unitLabel})`,
  invalidUnitFor: (unit, unitLabel, allowed) =>
    `Invalid unit "${unit}" for ${unitLabel}; expected one of: ${allowed}, or none`,
  expectedSizeSeparator: () =>
    'Expected the "x" separator between width and height (e.g. "5000mm x 4000mm")',

  nounIdentifier: 'an identifier',
  nounNumber: 'a number',
  nounString: 'a string',
  nounSymbol: 'a symbol',
  nounEndOfFile: 'the end of the file',
  unitLabelLength: 'a length',
  unitLabelAngle: 'an angle',
  entityIndefinite: {
    project: 'the project',
    room: 'a room',
    door: 'a door',
    window: 'a window',
    furniture: 'a piece of furniture',
    closet: 'a closet',
  },

  entityNoun: {
    room: 'room',
    door: 'door',
    window: 'window',
    furniture: 'furniture',
    closet: 'closet',
  },

  missingRequiredProperty: (name, context) =>
    `Missing required property "${name}" in ${context}`,
  invalidProjectUnit: (unit) => `Invalid project unit: "${unit}"; expected mm, cm, or m`,
  invalidWallIn: (wall, context) =>
    `Invalid wall "${wall}" in ${context}; expected north, south, east, or west`,
  invalidSwingTypeIn: (swing, context) => `Invalid swing type "${swing}" in ${context}`,

  duplicateId: (id) =>
    `Duplicate id: "${id}" is already used by another element in the project`,
  invalidRoomSize: (id) => `Room "${id}" has an invalid size (must be greater than zero)`,
  invalidOpeningWidth: (id) => `"${id}" has an invalid width (must be greater than zero)`,
  openingExceedsWall: (id, wall, roomId) =>
    `"${id}" exceeds the length of the "${wall}" wall in room "${roomId}"`,
  invalidFurnitureSize: (id) => `"${id}" has an invalid size (must be greater than zero)`,
  furnitureOutsideRoom: (id, roomId) =>
    `"${id}" is outside the bounds of room "${roomId}"`,
  roomsOverlap: (idA, idB) => `Rooms "${idA}" and "${idB}" overlap`,
  openingsOverlap: (idA, idB) => `"${idA}" and "${idB}" overlap on the same wall`,

  ui: {
    resetExample: 'Reset example',
    addDoor: '+ Door',
    addWindow: '+ Window',
    addFurniture: '+ Furniture',
    delete: 'Delete',
    openFile: 'Open .floorml',
    downloadFile: 'Download .floorml',
    downloadSvg: 'Export SVG',
    noErrors: 'No errors',
    errorsCount: (count) => `${count} error${count === 1 ? '' : 's'}`,
    warningsCount: (count) => `${count} warning${count === 1 ? '' : 's'}`,
  },
}
