import { useEffect } from 'react'
import starterSource from './examples/starter.floorml?raw'
import { CodeMirrorEditor } from './editor/CodeMirrorEditor'
import { FloorPlanSvg } from './canvas/FloorPlanSvg'
import { Layout } from './components/Layout'
import { useProjectStore } from './store/project-store'

function App() {
  const loadSource = useProjectStore((s) => s.loadSource)

  useEffect(() => {
    loadSource(starterSource)
    // Runs once on mount to seed the store with the starter example.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <Layout editor={<CodeMirrorEditor />} plan={<FloorPlanSvg />} />
}

export default App
