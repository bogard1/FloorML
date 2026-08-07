import { useEffect } from 'react'
import starterSource from './examples/starter.floorml?raw'
import { CodeMirrorEditor } from './editor/CodeMirrorEditor'
import { FloorPlanSvg } from './canvas/FloorPlanSvg'
import { Layout } from './components/Layout'
import { useProjectStore } from './store/project-store'
import { DEFAULT_LANGUAGE } from './i18n/language'
import { loadLanguage, loadLastPlan, saveLastPlan } from './persistence/local-storage'

function App() {
  const loadSource = useProjectStore((s) => s.loadSource)
  const setLanguage = useProjectStore((s) => s.setLanguage)

  useEffect(() => {
    // Subscribes before the initial load so that load itself — the starter
    // example, on a first-ever visit — gets persisted immediately, rather
    // than only starting to autosave after the user's first edit.
    const unsubscribe = useProjectStore.subscribe((state, prev) => {
      if (state.sourceText !== prev.sourceText) saveLastPlan(state.sourceText)
    })
    // Restores the language first: diagnostic messages produced by the very
    // first parse below must already come out in the right language.
    setLanguage(loadLanguage() ?? DEFAULT_LANGUAGE)
    loadSource(loadLastPlan() ?? starterSource)
    return unsubscribe
    // Runs once on mount to restore the last saved language and plan (or seed
    // the starter example) and wire up autosave for every subsequent change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <Layout editor={<CodeMirrorEditor />} plan={<FloorPlanSvg />} />
}

export default App
