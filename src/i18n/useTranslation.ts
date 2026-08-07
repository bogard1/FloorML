import { useProjectStore } from '../store/project-store'
import { getDictionary } from './i18n'
import type { Dictionary } from './dictionary'

/** The active dictionary, re-evaluated whenever the store's `language`
 * changes — for React components (see `getDictionary()` for non-React code). */
export function useTranslation(): Dictionary {
  useProjectStore((s) => s.language)
  return getDictionary()
}
