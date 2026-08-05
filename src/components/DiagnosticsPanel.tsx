import type { JSX } from 'react'
import { formatDiagnostic } from '../dsl/parser/errors'
import { useProjectStore } from '../store/project-store'

export function DiagnosticsPanel(): JSX.Element | null {
  const diagnostics = useProjectStore((s) => s.diagnostics)
  if (diagnostics.length === 0) return null

  return (
    <ul
      style={{
        margin: 0,
        padding: '6px 12px',
        maxHeight: 120,
        overflow: 'auto',
        borderTop: '1px solid #ffffff22',
        fontSize: 12,
        fontFamily: 'ui-monospace, monospace',
        listStyle: 'none',
      }}
    >
      {diagnostics.map((d, index) => (
        // Diagnostics don't carry a stable id; index is fine since the whole
        // list is replaced wholesale on every reparse.
        <li
          key={index}
          style={{
            color:
              d.severity === 'error'
                ? 'var(--floorplan-furniture-warning)'
                : 'var(--floorplan-window)',
          }}
        >
          {formatDiagnostic(d)}
        </li>
      ))}
    </ul>
  )
}
