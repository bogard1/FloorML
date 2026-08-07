import type { Dictionary } from './dictionary'

export const es: Dictionary = {
  unterminatedBlockComment: () => 'Comentario de bloque sin cerrar (falta "*/")',
  unterminatedString: () => 'Cadena de texto sin cerrar (falta """)',
  unexpectedCharacter: (char) => `Carácter inesperado: "${char}"`,

  expectedButFound: (expected, found) =>
    `Se esperaba ${expected} pero se encontró ${found}`,
  expectedIdentifierFor: (context) => `Se esperaba un identificador para ${context}`,
  unexpectedToken: (token) => `Token inesperado "${token}"`,
  expectedProjectKeyword: () =>
    'Se esperaba la palabra clave "project" al inicio del archivo',
  unexpectedContentAfterProject: (text) =>
    `Contenido inesperado después del cierre del proyecto: "${text}"`,
  invalidPropertyIn: (name, context) =>
    `La propiedad "${name}" no es válida en ${context}`,
  expectedValueButFound: (found) => `Se esperaba un valor pero se encontró "${found}"`,
  expectedNumberFor: (unitLabel) => `Se esperaba un número (${unitLabel})`,
  invalidUnitFor: (unit, unitLabel, allowed) =>
    `Unidad "${unit}" no válida para ${unitLabel}; se esperaba una de: ${allowed} o ninguna`,
  expectedSizeSeparator: () =>
    'Se esperaba el separador "x" entre ancho y largo (ej. "5000mm x 4000mm")',

  nounIdentifier: 'un identificador',
  nounNumber: 'un número',
  nounString: 'una cadena de texto',
  nounSymbol: 'un símbolo',
  nounEndOfFile: 'el fin del archivo',
  unitLabelLength: 'una longitud',
  unitLabelAngle: 'un ángulo',
  entityIndefinite: {
    project: 'el proyecto',
    room: 'una habitación',
    door: 'una puerta',
    window: 'una ventana',
    furniture: 'un mueble',
    closet: 'un clóset',
  },

  entityNoun: {
    room: 'la habitación',
    door: 'la puerta',
    window: 'la ventana',
    furniture: 'el mueble',
    closet: 'el clóset',
  },

  missingRequiredProperty: (name, context) =>
    `Falta la propiedad requerida "${name}" en ${context}`,
  invalidProjectUnit: (unit) =>
    `Unidad de proyecto no válida: "${unit}"; se esperaba mm, cm o m`,
  invalidWallIn: (wall, context) =>
    `Muro "${wall}" no válido en ${context}; se esperaba north, south, east o west`,
  invalidSwingTypeIn: (swing, context) =>
    `Tipo de apertura "${swing}" no válido en ${context}`,

  duplicateId: (id) =>
    `Identificador duplicado: "${id}" ya está en uso en otro elemento del proyecto`,
  invalidRoomSize: (id) =>
    `La habitación "${id}" tiene un tamaño inválido (debe ser mayor que cero)`,
  invalidOpeningWidth: (id) =>
    `"${id}" tiene un ancho inválido (debe ser mayor que cero)`,
  openingExceedsWall: (id, wall, roomId) =>
    `"${id}" excede el largo del muro "${wall}" de la habitación "${roomId}"`,
  invalidFurnitureSize: (id) =>
    `"${id}" tiene un tamaño inválido (debe ser mayor que cero)`,
  furnitureOutsideRoom: (id, roomId) =>
    `"${id}" queda fuera de los límites de la habitación "${roomId}"`,
  roomsOverlap: (idA, idB) => `Las habitaciones "${idA}" y "${idB}" se solapan`,
  openingsOverlap: (idA, idB) => `"${idA}" y "${idB}" se superponen en el mismo muro`,

  ui: {
    resetExample: 'Reiniciar ejemplo',
    addDoor: '+ Puerta',
    addWindow: '+ Ventana',
    addFurniture: '+ Mueble',
    delete: 'Eliminar',
    openFile: 'Abrir .floorml',
    downloadFile: 'Descargar .floorml',
    downloadSvg: 'Exportar SVG',
    noErrors: 'Sin errores',
    errorsCount: (count) => `${count} error${count === 1 ? '' : 'es'}`,
    warningsCount: (count) => `${count} advertencia${count === 1 ? '' : 's'}`,
  },
}
