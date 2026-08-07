import { en } from './en'
import { es } from './es'
import { getLanguage } from './language'
import type { Dictionary } from './dictionary'

const dictionaries = { en, es }

/** The active language's dictionary. Safe to call from pure, non-React code
 * (the lexer, parser, and validator) — see language.ts's module comment. */
export function getDictionary(): Dictionary {
  return dictionaries[getLanguage()]
}

export type { Dictionary } from './dictionary'
export { type Language, DEFAULT_LANGUAGE, getLanguage, setLanguage } from './language'
