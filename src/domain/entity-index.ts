import type { Door, Furniture, Project, Room, Window } from './model'

export type IndexableEntity = Room | Door | Window | Furniture

export interface EntityIndexResult {
  index: Map<string, IndexableEntity>
  duplicateIds: string[]
}

/** Flat, global id → entity lookup. Ids are unique across the whole project (see riesgo #2). */
export function buildEntityIndex(project: Project): EntityIndexResult {
  const index = new Map<string, IndexableEntity>()
  const duplicateIds: string[] = []

  function add(entity: IndexableEntity): void {
    if (index.has(entity.id)) {
      duplicateIds.push(entity.id)
      return
    }
    index.set(entity.id, entity)
  }

  for (const room of project.rooms) {
    add(room)
    room.doors.forEach(add)
    room.windows.forEach(add)
    room.furniture.forEach(add)
    room.closets.forEach(add)
  }

  return { index, duplicateIds }
}
