import type {
  DeclarationCst,
  MemberCst,
  ProjectCst,
  PropertyCst,
} from '../dsl/parser/cst'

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
