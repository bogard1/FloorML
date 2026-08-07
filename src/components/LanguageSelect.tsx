import type { JSX } from 'react'
import type { Language } from '../i18n/language'

export interface LanguageSelectProps {
  language: Language
  onChange: (language: Language) => void
}

const OPTIONS: { code: Language; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
]

/** EN/ES toggle. Uses bare language codes rather than translated labels —
 * unlike every other toolbar string, this one must stay legible to someone
 * who doesn't yet read the currently active language. */
export function LanguageSelect({ language, onChange }: LanguageSelectProps): JSX.Element {
  return (
    <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="Language">
      {OPTIONS.map((option) => (
        <button
          key={option.code}
          type="button"
          aria-pressed={option.code === language}
          onClick={() => onChange(option.code)}
          style={{
            fontWeight: option.code === language ? 'bold' : 'normal',
            opacity: option.code === language ? 1 : 0.6,
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
