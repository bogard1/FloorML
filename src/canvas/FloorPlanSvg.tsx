import type { JSX, KeyboardEvent, MouseEvent } from 'react'
import { polygonBoundingBox } from '../geometry/primitives'
import type { Rect } from '../geometry/primitives'
import type { Room } from '../domain/model'
import { useProjectStore } from '../store/project-store'
import { selectEntityInEditor } from '../editor/selection-sync'
import { deleteSelectedEntity } from '../editor/delete-selected'
import { RoomShape } from './RoomShape'
import { SelectionOverlay } from './SelectionOverlay'

const PADDING_MM = 500
const FALLBACK_VIEW_BOX: Rect = {
  x: -PADDING_MM,
  y: -PADDING_MM,
  width: 6000,
  height: 5000,
}

function computeViewBox(rooms: Room[]): Rect {
  if (rooms.length === 0) return FALLBACK_VIEW_BOX

  const boxes = rooms.map((room) => polygonBoundingBox(room.outline))
  const minX = Math.min(...boxes.map((b) => b.x))
  const minY = Math.min(...boxes.map((b) => b.y))
  const maxX = Math.max(...boxes.map((b) => b.x + b.width))
  const maxY = Math.max(...boxes.map((b) => b.y + b.height))

  return {
    x: minX - PADDING_MM,
    y: minY - PADDING_MM,
    width: maxX - minX + PADDING_MM * 2,
    height: maxY - minY + PADDING_MM * 2,
  }
}

function entityIdAt(target: EventTarget | null): string | undefined {
  if (!(target instanceof Element)) return undefined
  return target.closest('[data-entity-id]')?.getAttribute('data-entity-id') ?? undefined
}

export function FloorPlanSvg(): JSX.Element {
  const project = useProjectStore((s) => s.project)
  const selectedId = useProjectStore((s) => s.selectedId)
  const select = useProjectStore((s) => s.select)
  const setSvgElement = useProjectStore((s) => s.setSvgElement)
  const viewBox = computeViewBox(project.rooms)

  function handleClick(event: MouseEvent<SVGSVGElement>): void {
    const id = entityIdAt(event.target)
    select(id)
    if (id) selectEntityInEditor(id)
    // Programmatic focus (tabIndex=-1 keeps it out of the normal Tab order) so
    // Delete/Backspace right after a click removes the just-selected shape.
    event.currentTarget.focus()
  }

  function handleKeyDown(event: KeyboardEvent<SVGSVGElement>): void {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return
    event.preventDefault()
    deleteSelectedEntity()
  }

  return (
    <svg
      ref={(element) => setSvgElement(element ?? undefined)}
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      width="100%"
      height="100%"
      tabIndex={-1}
      style={{ display: 'block', background: 'var(--floorplan-bg)', outline: 'none' }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      {project.rooms.map((room) => (
        <RoomShape key={room.id} room={room} />
      ))}
      <SelectionOverlay project={project} selectedId={selectedId} />
    </svg>
  )
}
