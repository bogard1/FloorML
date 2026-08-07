import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { tokensToText } from '@dsl/printer/cst-to-text'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildCstIndex, findMemberProperty } from '@commands/cst-utils'
import { MoveElementCommand } from '@commands/move-element.command'

const CANONICAL = `// Plano de ejemplo\nproject "Casa Ejemplo" {\n  units: mm\n  wallThickness: 150mm\n\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    label: "Sala"\n\n    door mainDoor { // puerta principal\n      wall: south\n      offset: 1200mm\n      width: 900mm\n      swing: in-left\n    }\n\n    /* ventana\n       norte */\n    window win1 {\n      wall: north\n      offset: 800mm\n      width: 1200mm\n    }\n\n    furniture sofa1 {\n      type: sofa\n      at: 500, 300\n      size: 2000 x 900\n      rotation: 0deg\n    }\n  }\n}\n`

describe('lossless round-trip: tokensToText(parse(source).tokens) === source', () => {
  it('reconstructs the canonical example byte-for-byte, including comments', () => {
    const { tokens } = parse(CANONICAL)
    expect(tokensToText(tokens)).toBe(CANONICAL)
  })

  it('reconstructs a minimal file with no trailing newline', () => {
    const source = `project "P" {}`
    const { tokens } = parse(source)
    expect(tokensToText(tokens)).toBe(source)
  })

  it('reconstructs a file using tabs and irregular indentation', () => {
    const source = 'project "P" {\n\troom r {\n\t\tat: 0, 0\n\t  size: 1 x 1\n\t}\n}\n'
    const { tokens } = parse(source)
    expect(tokensToText(tokens)).toBe(source)
  })

  it('reconstructs a file with only comments and whitespace after the closing brace', () => {
    const source = `project "P" {}\n\n// trailing comment\n\n`
    const { tokens } = parse(source)
    expect(tokensToText(tokens)).toBe(source)
  })

  it('round-trips even when the source has syntax errors', () => {
    const source = `project "P" {\n  room r {\n    bogus prop\n`
    const { tokens } = parse(source)
    expect(tokensToText(tokens)).toBe(source)
  })
})

describe('round-trip through a graphical patch: parse -> domain -> patch -> parse', () => {
  it('produces a domain model equivalent to the one the command mutated directly', () => {
    const { cst } = parse(CANONICAL)
    const { ast } = cstToAst(cst)
    const project = astToDomain(ast)

    const command = new MoveElementCommand('sofa1', { x: 1500, y: 700 })
    const edits = command.do({
      project,
      cst,
      sourceText: CANONICAL,
      cstIndex: buildCstIndex(cst),
    })
    const [edit] = edits
    const patchedText =
      CANONICAL.slice(0, edit!.from) + edit!.insert + CANONICAL.slice(edit!.to)

    const reparsed = cstToAst(parse(patchedText).cst)
    const reparsedProject = astToDomain(reparsed.ast)
    const reparsedSofa = reparsedProject.rooms[0]!.furniture.find(
      (f) => f.id === 'sofa1',
    )!

    expect(reparsedSofa.at).toEqual({ x: 1500, y: 700 })
    expect(reparsedProject).toEqual(project)
  })

  it('touches only the patched value range — everything else is byte-identical', () => {
    const { cst } = parse(CANONICAL)
    const decl = buildCstIndex(cst).get('sofa1')!
    const atProp = findMemberProperty(decl, 'at')!
    const { start, end } = atProp.value.range

    const command = new MoveElementCommand('sofa1', { x: 1500, y: 700 })
    const [edit] = command.do({
      project: astToDomain(cstToAst(cst).ast),
      cst,
      sourceText: CANONICAL,
      cstIndex: buildCstIndex(cst),
    })
    const patchedText =
      CANONICAL.slice(0, edit!.from) + edit!.insert + CANONICAL.slice(edit!.to)

    expect(patchedText.slice(0, start.index)).toBe(CANONICAL.slice(0, start.index))
    expect(patchedText.slice(start.index + edit!.insert.length)).toBe(
      CANONICAL.slice(end.index),
    )
  })

  it('preserves every comment in the file after the patch', () => {
    const { cst } = parse(CANONICAL)
    const project = astToDomain(cstToAst(cst).ast)
    const command = new MoveElementCommand('sofa1', { x: 1500, y: 700 })
    const [edit] = command.do({
      project,
      cst,
      sourceText: CANONICAL,
      cstIndex: buildCstIndex(cst),
    })
    const patchedText =
      CANONICAL.slice(0, edit!.from) + edit!.insert + CANONICAL.slice(edit!.to)

    expect(patchedText).toContain('// Plano de ejemplo')
    expect(patchedText).toContain('// puerta principal')
    expect(patchedText).toContain('/* ventana\n       norte */')
  })

  it('the patched text itself still round-trips losslessly', () => {
    const { cst } = parse(CANONICAL)
    const project = astToDomain(cstToAst(cst).ast)
    const command = new MoveElementCommand('sofa1', { x: 1500, y: 700 })
    const [edit] = command.do({
      project,
      cst,
      sourceText: CANONICAL,
      cstIndex: buildCstIndex(cst),
    })
    const patchedText =
      CANONICAL.slice(0, edit!.from) + edit!.insert + CANONICAL.slice(edit!.to)

    const { tokens } = parse(patchedText)
    expect(tokensToText(tokens)).toBe(patchedText)
  })
})
