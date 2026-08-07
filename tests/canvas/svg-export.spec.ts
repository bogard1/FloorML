import { afterEach, describe, expect, it } from 'vitest'
import { serializeFloorPlanSvg } from '@canvas/svg-export'

const SVG_NS = 'http://www.w3.org/2000/svg'

function el(tag: string, attributes: Record<string, string>): SVGElement {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  return node
}

function buildLiveSvg(): SVGSVGElement {
  const svg = el('svg', {
    viewBox: '-500 -500 6000 5000',
    width: '100%',
    height: '100%',
  }) as SVGSVGElement
  svg.setAttribute('tabindex', '-1')

  const wall = el('rect', { fill: 'var(--floorplan-wall)', width: '100', height: '100' })
  svg.appendChild(wall)

  const selectionOutline = el('rect', {
    'data-export-exclude': 'true',
    stroke: 'var(--floorplan-selection)',
  })
  svg.appendChild(selectionOutline)

  return svg
}

afterEach(() => {
  document.documentElement.style.removeProperty('--floorplan-wall')
})

describe('serializeFloorPlanSvg', () => {
  it('strips elements marked data-export-exclude (selection outline, resize handles)', () => {
    const svg = buildLiveSvg()
    const output = serializeFloorPlanSvg(svg)
    expect(output).not.toContain('data-export-exclude')
    expect(output).not.toContain('floorplan-selection')
  })

  it('resolves var(--floorplan-*) references to their literal computed color', () => {
    document.documentElement.style.setProperty('--floorplan-wall', '#e8e8e8')
    const svg = buildLiveSvg()
    const output = serializeFloorPlanSvg(svg)
    expect(output).toContain('fill="#e8e8e8"')
    expect(output).not.toContain('var(')
  })

  it('sets explicit width/height from the viewBox, in place of the live 100%/100%', () => {
    const svg = buildLiveSvg()
    const output = serializeFloorPlanSvg(svg)
    expect(output).toContain('width="6000"')
    expect(output).toContain('height="5000"')
  })

  it('adds an explicit xmlns so the file is valid standalone', () => {
    const svg = buildLiveSvg()
    const output = serializeFloorPlanSvg(svg)
    expect(output).toContain('xmlns="http://www.w3.org/2000/svg"')
  })

  it('does not mutate the live svg element', () => {
    const svg = buildLiveSvg()
    serializeFloorPlanSvg(svg)
    expect(svg.getAttribute('width')).toBe('100%')
    expect(svg.querySelector('[data-export-exclude]')).not.toBeNull()
  })
})
