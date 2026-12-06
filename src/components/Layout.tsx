import type { JSX, ReactNode } from 'react'
import { Toolbar } from './Toolbar'
import { DiagnosticsPanel } from './DiagnosticsPanel'

export interface LayoutProps {
  editor: ReactNode
  plan: ReactNode
}

export function Layout({ editor, plan }: LayoutProps): JSX.Element {
  return (
    <div className="app-layout">
      <Toolbar />
      <div className="workspace">
        {editor}
        {plan}
      </div>
      <DiagnosticsPanel />
    </div>
  )
}
