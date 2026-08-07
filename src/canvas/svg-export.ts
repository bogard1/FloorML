const CSS_VAR_PATTERN = /var\((--[\w-]+)\)/g

/** Resolves every `var(--floorplan-*)` reference in `fill`/`stroke`/`style` to its
 * current literal color, in place, so the exported file renders correctly without
 * the app's stylesheet (most SVG viewers don't evaluate CSS custom properties). */
function inlineCssVariables(root: Element): void {
  const computed = getComputedStyle(document.documentElement)
  const resolve = (value: string): string =>
    value.replace(CSS_VAR_PATTERN, (_, name: string) =>
      computed.getPropertyValue(name).trim(),
    )

  const walk = (element: Element): void => {
    for (const attribute of ['fill', 'stroke', 'style']) {
      const value = element.getAttribute(attribute)
      if (value?.includes('var(')) element.setAttribute(attribute, resolve(value))
    }
    for (const child of Array.from(element.children)) walk(child)
  }
  walk(root)
}

/** Serializes the live plan `<svg>` into a standalone, self-contained SVG document:
 * strips editing-only affordances (selection outline, resize handles — see
 * `data-export-exclude` in SelectionOverlay/ResizeHandles), resolves CSS variables to
 * literal colors, and sets explicit pixel dimensions in place of the live view's
 * `100%`/`100%` (meaningless outside the app's layout). */
export function serializeFloorPlanSvg(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.querySelectorAll('[data-export-exclude]').forEach((element) => element.remove())
  inlineCssVariables(clone)

  const [, , width, height] = (clone.getAttribute('viewBox') ?? '0 0 6000 5000').split(
    /\s+/,
  )
  clone.setAttribute('width', width!)
  clone.setAttribute('height', height!)
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.removeAttribute('tabindex')

  return new XMLSerializer().serializeToString(clone)
}
