import type { JSX } from 'react'
import starterSource from '../examples/starter.floorml?raw'
import { useProjectStore } from '../store/project-store'
import { dispatchAndApply } from '../editor/dispatch-command'
import { AddDoorCommand, AddFurnitureCommand, AddWindowCommand } from '../commands'
import type { Project } from '../domain/model'

/** Which room a toolbar "add" button should target: the room containing the
 * current selection (itself or one of its doors/windows/furniture), or
 * failing that, the project's first room. */
function resolveTargetRoomId(
  project: Project,
  selectedId: string | undefined,
): string | undefined {
  if (project.rooms.length === 0) return undefined
  if (selectedId) {
    for (const room of project.rooms) {
      if (room.id === selectedId) return room.id
      const entities = [
        ...room.doors,
        ...room.windows,
        ...room.furniture,
        ...room.closets,
      ]
      if (entities.some((e) => e.id === selectedId)) return room.id
    }
  }
  return project.rooms[0]!.id
}

export function Toolbar(): JSX.Element {
  const loadSource = useProjectStore((s) => s.loadSource)
  const diagnostics = useProjectStore((s) => s.diagnostics)
  const project = useProjectStore((s) => s.project)
  const selectedId = useProjectStore((s) => s.selectedId)
  const select = useProjectStore((s) => s.select)
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length
  const warningCount = diagnostics.length - errorCount
  const targetRoomId = resolveTargetRoomId(project, selectedId)

  function addDoor(): void {
    if (!targetRoomId) return
    const command = new AddDoorCommand(targetRoomId)
    dispatchAndApply(command)
    if (command.createdId) select(command.createdId)
  }

  function addWindow(): void {
    if (!targetRoomId) return
    const command = new AddWindowCommand(targetRoomId)
    dispatchAndApply(command)
    if (command.createdId) select(command.createdId)
  }

  function addFurniture(): void {
    if (!targetRoomId) return
    const command = new AddFurnitureCommand(targetRoomId)
    dispatchAndApply(command)
    if (command.createdId) select(command.createdId)
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '8px 12px',
        borderBottom: '1px solid #ffffff22',
      }}
    >
      <strong>FloorML</strong>
      <button type="button" onClick={() => loadSource(starterSource)}>
        Reiniciar ejemplo
      </button>
      <span style={{ width: 1, alignSelf: 'stretch', background: '#ffffff22' }} />
      <button type="button" disabled={!targetRoomId} onClick={addDoor}>
        + Puerta
      </button>
      <button type="button" disabled={!targetRoomId} onClick={addWindow}>
        + Ventana
      </button>
      <button type="button" disabled={!targetRoomId} onClick={addFurniture}>
        + Mueble
      </button>
      <span
        style={{
          marginLeft: 'auto',
          fontSize: 12,
          color:
            errorCount > 0
              ? 'var(--floorplan-furniture-warning)'
              : 'var(--floorplan-label)',
        }}
      >
        {errorCount > 0
          ? `${errorCount} error(es)${warningCount > 0 ? `, ${warningCount} advertencia(s)` : ''}`
          : warningCount > 0
            ? `${warningCount} advertencia(s)`
            : 'Sin errores'}
      </span>
    </div>
  )
}
