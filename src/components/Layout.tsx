import type { JSX, ReactNode } from 'react'
import { Toolbar } from './Toolbar'
import { DiagnosticsPanel } from './DiagnosticsPanel'

export interface LayoutProps {
  editor: ReactNode
  plan: ReactNode
}

export function Layout({ editor, plan }: LayoutProps): JSX.Element {
  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr auto', height: '100%' }}>
      <Toolbar />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', minHeight: 0 }}>
        {editor}
        {plan}
      </div>
      <DiagnosticsPanel />
    </div>
  )
}
