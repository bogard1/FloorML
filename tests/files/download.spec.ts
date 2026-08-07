import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadTextFile, sanitizeFilename } from '@files/download'

describe('sanitizeFilename', () => {
  it('lowercases and collapses non-alphanumeric runs into a single dash', () => {
    expect(sanitizeFilename('My House Plan!', 'plan')).toBe('my-house-plan')
  })

  it('trims leading and trailing dashes', () => {
    expect(sanitizeFilename('  -- Casa --  ', 'plan')).toBe('casa')
  })

  it('falls back when the name is undefined', () => {
    expect(sanitizeFilename(undefined, 'plan')).toBe('plan')
  })

  it('falls back when the name has no alphanumeric characters', () => {
    expect(sanitizeFilename('###', 'plan')).toBe('plan')
  })
})

describe('downloadTextFile', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates an object URL, clicks a download link, then revokes the URL', () => {
    const objectUrl = 'blob:mock-url'
    vi.spyOn(URL, 'createObjectURL').mockReturnValue(objectUrl)
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})

    downloadTextFile('plan.floorml', 'project "P" {}', 'text/plain')

    expect(clickSpy).toHaveBeenCalledOnce()
    expect(revokeSpy).toHaveBeenCalledWith(objectUrl)
  })

  it('names the download link after the given filename', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    let downloadedName: string | undefined
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })

    downloadTextFile('my-plan.svg', '<svg></svg>', 'image/svg+xml')

    expect(downloadedName).toBe('my-plan.svg')
  })
})
