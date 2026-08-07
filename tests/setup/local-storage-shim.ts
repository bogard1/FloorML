import { afterEach } from 'vitest'

/**
 * Node 22+'s own experimental global `localStorage` (present, but non-functional
 * unless the process is started with `--localstorage-file`) shadows the real
 * implementation Vitest's jsdom environment would otherwise install, so
 * `window.localStorage` resolves to `undefined` in tests. Replacing it here
 * with a plain in-memory Storage sidesteps that Node/jsdom conflict entirely —
 * production code (real browsers) never goes through this file.
 */
class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>()

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value))
  }

  removeItem(key: string): void {
    this.store.delete(key)
  }

  clear(): void {
    this.store.clear()
  }

  key(index: number): string | null {
    return [...this.store.keys()][index] ?? null
  }

  get length(): number {
    return this.store.size
  }
}

const shim = new MemoryStorage()

Object.defineProperty(globalThis, 'localStorage', {
  value: shim,
  configurable: true,
  writable: true,
})

// This one instance is shared by every test in a file (setupFiles run once per
// file, not per test). Without clearing it, a test that persists a plan (e.g.
// via App's autosave) would leak it into later tests in the same file that
// expect a pristine localStorage — most commonly the starter example loading
// on every `render(<App />)`.
afterEach(() => {
  shim.clear()
})
