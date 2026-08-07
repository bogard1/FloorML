import { useRef } from 'react'
import type { ChangeEvent, JSX } from 'react'
import starterSource from '../examples/starter.floorml?raw'
import logoUrl from '../assets/logo.png'
import { useProjectStore } from '../store/project-store'
import { dispatchAndApply } from '../editor/dispatch-command'
import { deleteSelectedEntity } from '../editor/delete-selected'
import { AddDoorCommand, AddFurnitureCommand, AddWindowCommand } from '../commands'
import type { Project } from '../domain/model'
import type { Language } from '../i18n/language'
import { useTranslation } from '../i18n/useTranslation'
import { downloadTextFile, sanitizeFilename } from '../files/download'
import { serializeFloorPlanSvg } from '../canvas/svg-export'
import { LanguageSelect } from './LanguageSelect'
import { GitHubLink } from './GitHubLink'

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
  const t = useTranslation()
  const loadSource = useProjectStore((s) => s.loadSource)
  const diagnostics = useProjectStore((s) => s.diagnostics)
  const project = useProjectStore((s) => s.project)
  const sourceText = useProjectStore((s) => s.sourceText)
  const svgElement = useProjectStore((s) => s.svgElement)
  const selectedId = useProjectStore((s) => s.selectedId)
  const select = useProjectStore((s) => s.select)
  const language = useProjectStore((s) => s.language)
  const setLanguage = useProjectStore((s) => s.setLanguage)
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length
  const warningCount = diagnostics.length - errorCount
  const targetRoomId = resolveTargetRoomId(project, selectedId)
  const fileInputRef = useRef<HTMLInputElement>(null)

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

  function deleteSelected(): void {
    deleteSelectedEntity()
  }

  function openFile(): void {
    fileInputRef.current?.click()
  }

  async function handleFileChosen(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    loadSource(await file.text())
  }

  function downloadFile(): void {
    const filename = `${sanitizeFilename(project.name, 'plan')}.floorml`
    downloadTextFile(filename, sourceText, 'text/plain')
  }

  function downloadSvg(): void {
    if (!svgElement) return
    const filename = `${sanitizeFilename(project.name, 'plan')}.svg`
    downloadTextFile(filename, serializeFloorPlanSvg(svgElement), 'image/svg+xml')
  }

  function statusText(): string {
    if (errorCount === 0 && warningCount === 0) return t.ui.noErrors
    const parts = [
      errorCount > 0 ? t.ui.errorsCount(errorCount) : undefined,
      warningCount > 0 ? t.ui.warningsCount(warningCount) : undefined,
    ].filter((part): part is string => part !== undefined)
    return parts.join(', ')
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
      <img src={logoUrl} alt="" height={28} style={{ display: 'block' }} />
      <strong>FloorML</strong>
      <button type="button" onClick={() => loadSource(starterSource)}>
        {t.ui.resetExample}
      </button>
      <span style={{ width: 1, alignSelf: 'stretch', background: '#ffffff22' }} />
      <button type="button" disabled={!targetRoomId} onClick={addDoor}>
        {t.ui.addDoor}
      </button>
      <button type="button" disabled={!targetRoomId} onClick={addWindow}>
        {t.ui.addWindow}
      </button>
      <button type="button" disabled={!targetRoomId} onClick={addFurniture}>
        {t.ui.addFurniture}
      </button>
      <button type="button" disabled={!selectedId} onClick={deleteSelected}>
        {t.ui.delete}
      </button>
      <span style={{ width: 1, alignSelf: 'stretch', background: '#ffffff22' }} />
      <button type="button" onClick={openFile}>
        {t.ui.openFile}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".floorml"
        style={{ display: 'none' }}
        onChange={handleFileChosen}
      />
      <button type="button" onClick={downloadFile}>
        {t.ui.downloadFile}
      </button>
      <button type="button" disabled={!svgElement} onClick={downloadSvg}>
        {t.ui.downloadSvg}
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
        {statusText()}
      </span>
      <LanguageSelect
        language={language}
        onChange={(next: Language) => setLanguage(next)}
      />
      <span style={{ width: 1, alignSelf: 'stretch', background: '#ffffff22' }} />
      <GitHubLink />
    </div>
  )
}
