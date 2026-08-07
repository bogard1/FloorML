/**
 * jsdom implements the CSSOM View layout methods (`getClientRects`,
 * `getBoundingClientRect`) on `Element`, but not on `Range` — there's no
 * layout engine behind either, both are always-empty stubs, but jsdom only
 * bothered stubbing the `Element` side. CodeMirror 6 calls
 * `Range.prototype.getClientRects()` on every view measure pass (used to
 * compute cursor/selection pixel position), so under jsdom this throws
 * "getClientRects is not a function". CodeMirror catches that internally and
 * logs it via `console.error` instead of crashing — harmless, but noisy in
 * every test that mounts the real CodeMirrorEditor. Polyfilling both methods
 * on `Range.prototype` with the same zero-rect stub jsdom already uses for
 * `Element` (see jsdom/lib/jsdom/living/nodes/Element-impl.js) fixes it at
 * the root instead of just silencing the resulting console.error.
 */
if (typeof Range.prototype.getClientRects !== 'function') {
  Range.prototype.getClientRects = function (): DOMRectList {
    return [] as unknown as DOMRectList
  }
}

if (typeof Range.prototype.getBoundingClientRect !== 'function') {
  Range.prototype.getBoundingClientRect = function (): DOMRect {
    return {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      toJSON() {
        return this
      },
    } as DOMRect
  }
}
