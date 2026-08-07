import type {
  DeclarationCst,
  MemberCst,
  ProjectCst,
  PropertyCst,
} from '../dsl/parser/cst'
import type { Token } from '../dsl/lexer/tokens'

/** Flat id -> declaration node index, rebuilt after every reparse. */
export function buildCstIndex(cst: ProjectCst): Map<string, DeclarationCst> {
  const index = new Map<string, DeclarationCst>()

  function visit(members: MemberCst[]): void {
    for (const member of members) {
      if (member.kind === 'Property') continue
      index.set(member.idToken.text, member)
      visit(member.members)
    }
  }

  visit(cst.members)
  return index
}

export function findMemberProperty(
  decl: DeclarationCst,
  name: string,
): PropertyCst | undefined {
  return decl.members.find(
    (m): m is PropertyCst => m.kind === 'Property' && m.nameToken.text === name,
  )
}

/** The id of the innermost declaration whose source range contains `pos`, if any —
 * used to highlight the plan shape matching the editor's current cursor position. */
export function findEntityAtPosition(cst: ProjectCst, pos: number): string | undefined {
  let result: string | undefined

  function visit(members: MemberCst[]): void {
    for (const member of members) {
      if (member.kind === 'Property') continue
      if (pos >= member.range.start.index && pos <= member.range.end.index) {
        result = member.idToken.text
        visit(member.members)
      }
    }
  }

  visit(cst.members)
  return result
}

/** A node that owns a `members` array and the `{` that opens it — either the
 * project itself or any declaration (Room, Door, Window, Furniture, Closet). */
export interface MembersContainer {
  openBrace: Token
  members: MemberCst[]
}

export interface DeclarationLocation {
  /** The parent (project or declaration) that directly contains `decl`. */
  container: MembersContainer
  /** `decl`'s position within `container.members`. */
  index: number
  decl: DeclarationCst
}

/**
 * Finds a declaration by id along with its parent container and position
 * among its siblings — the information needed to delete it cleanly (see
 * DeleteElementCommand): the text to remove spans from the end of the
 * previous sibling (or the container's own `{`, if there is none) through
 * the end of the declaration itself, which naturally consumes the
 * declaration's own leading whitespace/blank-line separator and leaves the
 * next sibling's formatting untouched.
 */
export function findDeclarationLocation(
  cst: ProjectCst,
  id: string,
): DeclarationLocation | undefined {
  function search(container: MembersContainer): DeclarationLocation | undefined {
    for (let i = 0; i < container.members.length; i++) {
      const member = container.members[i]!
      if (member.kind === 'Property') continue
      if (member.idToken.text === id) return { container, index: i, decl: member }
      const nested = search(member)
      if (nested) return nested
    }
    return undefined
  }

  return search(cst)
}
