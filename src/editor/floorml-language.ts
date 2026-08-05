import { StreamLanguage } from '@codemirror/language'
import type { StreamParser } from '@codemirror/language'

interface StreamState {
  inBlockComment: boolean
}

const KEYWORDS = new Set(['project', 'room', 'door', 'window', 'furniture', 'closet'])

/**
 * A lightweight regex/state tokenizer for syntax highlighting only. It is
 * intentionally independent from the hand-written recursive-descent parser
 * that builds the domain model — one colors text, the other builds meaning.
 */
const floormlStreamParser: StreamParser<StreamState> = {
  startState(): StreamState {
    return { inBlockComment: false }
  },

  token(stream, state) {
    if (state.inBlockComment) {
      if (stream.match(/[^]*?\*\//)) {
        state.inBlockComment = false
      } else {
        stream.skipToEnd()
      }
      return 'comment'
    }

    if (stream.eatSpace()) return null

    if (stream.match('//')) {
      stream.skipToEnd()
      return 'comment'
    }

    if (stream.match('/*')) {
      if (!stream.match(/[^]*?\*\//)) {
        state.inBlockComment = true
        stream.skipToEnd()
      }
      return 'comment'
    }

    if (stream.match('"')) {
      while (!stream.eol()) {
        if (stream.match('\\')) {
          stream.next()
          continue
        }
        if (stream.match('"')) break
        stream.next()
      }
      return 'string'
    }

    if (stream.match(/^\d+(\.\d+)?[A-Za-z]*/)) return 'number'

    if (stream.match(/^[A-Za-z_][A-Za-z0-9_-]*/)) {
      return KEYWORDS.has(stream.current()) ? 'keyword' : 'variableName'
    }

    if (stream.match(/^[{}:,]/)) return 'punctuation'

    stream.next()
    return null
  },
}

export function floormlLanguage(): StreamLanguage<StreamState> {
  return StreamLanguage.define(floormlStreamParser)
}
