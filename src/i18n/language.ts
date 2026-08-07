export type Language = 'en' | 'es'

export const DEFAULT_LANGUAGE: Language = 'en'

/**
 * Plain module-level state, not React/Zustand: the DSL lexer/parser and the
 * domain validator are pure functions with no framework dependency, but they
 * need to know the current UI language to produce diagnostic messages in it.
 * `useProjectStore`'s `setLanguage` action calls `setLanguage` here too,
 * keeping this in sync whenever the user switches languages from the UI.
 */
let currentLanguage: Language = DEFAULT_LANGUAGE

export function getLanguage(): Language {
  return currentLanguage
}

export function setLanguage(language: Language): void {
  currentLanguage = language
}
