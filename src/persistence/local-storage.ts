import type { Language } from '../i18n/language'

const PLAN_STORAGE_KEY = 'floorml.lastPlan'
const LANGUAGE_STORAGE_KEY = 'floorml.language'

// Accessed via `window.localStorage`, not the bare global: some Node
// versions ship their own (still-experimental) global `localStorage` that
// shadows jsdom's real implementation under Vitest, so the bare identifier
// resolves to Node's stub instead of the test environment's storage.

/**
 * Persists the current `.floorml` source so it survives a reload — the
 * project's only persistence for the MVP (see roadmap: real file open/save
 * comes later). Silently no-ops if localStorage is unavailable (private
 * browsing with storage disabled, quota exceeded): losing autosave is far
 * preferable to crashing the app over it.
 */
export function saveLastPlan(source: string): void {
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, source)
  } catch {
    // Storage disabled or full — autosave is best-effort.
  }
}

/** The last saved plan's source text, or undefined if none was ever saved
 * or localStorage is unavailable. */
export function loadLastPlan(): string | undefined {
  try {
    return window.localStorage.getItem(PLAN_STORAGE_KEY) ?? undefined
  } catch {
    return undefined
  }
}

/** Persists the user's chosen UI language, same best-effort semantics as
 * `saveLastPlan`. */
export function saveLanguage(language: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Storage disabled or full — best-effort.
  }
}

/** The last saved language, or undefined if none was ever saved, the stored
 * value isn't a recognized language, or localStorage is unavailable. */
export function loadLanguage(): Language | undefined {
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    return value === 'en' || value === 'es' ? value : undefined
  } catch {
    return undefined
  }
}
