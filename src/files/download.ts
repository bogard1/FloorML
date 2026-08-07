/** Converts a project/file name into a safe base filename: lowercased,
 * non-alphanumeric runs collapsed to a single dash, leading/trailing dashes
 * trimmed. Falls back to `fallback` if that leaves nothing (or there was no
 * name to begin with — `project.name` is optional in the DSL). */
export function sanitizeFilename(name: string | undefined, fallback: string): string {
  const cleaned = (name ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned.length > 0 ? cleaned : fallback
}

/** Triggers a browser "Save As" download of `content` as `filename`, with no
 * server round-trip: a Blob URL behind a synthetic, immediately-clicked link. */
export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
