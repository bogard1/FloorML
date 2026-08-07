import { DeleteElementCommand } from '../commands/delete-element.command'
import { useProjectStore } from '../store/project-store'
import { dispatchAndApply } from './dispatch-command'

/**
 * Deletes the currently selected entity (room/door/window/furniture/closet),
 * if any, and clears the selection. Shared by the toolbar's "Eliminar"
 * button and the plan canvas's Delete/Backspace keyboard shortcut.
 */
export function deleteSelectedEntity(): boolean {
  const { selectedId, select } = useProjectStore.getState()
  if (!selectedId) return false
  dispatchAndApply(new DeleteElementCommand(selectedId))
  select(undefined)
  return true
}
