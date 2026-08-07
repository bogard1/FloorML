import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import App from '../../src/App'
import { useProjectStore } from '@store/project-store'

afterEach(() => {
  cleanup()
})

describe('Toolbar file actions', () => {
  it('downloads the current source text as a .floorml file named after the project', async () => {
    render(<App />)
    await waitFor(() => {
      expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    })

    let downloadedBlob: Blob | undefined
    let downloadedName: string | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      downloadedBlob = blob as Blob
      return 'blob:mock-url'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })

    const downloadButton = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Download .floorml',
    )!
    fireEvent.click(downloadButton)

    expect(downloadedName).toBe('example-house.floorml')
    expect(downloadedBlob).toBeDefined()
    await expect(downloadedBlob!.text()).resolves.toBe(
      useProjectStore.getState().sourceText,
    )

    vi.restoreAllMocks()
  })

  it('exports the rendered plan as a standalone SVG with no lingering CSS variables', async () => {
    render(<App />)
    await waitFor(() => {
      expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    })

    let downloadedBlob: Blob | undefined
    let downloadedName: string | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      downloadedBlob = blob as Blob
      return 'blob:mock-url'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })

    const exportButton = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Export SVG',
    )!
    expect(exportButton.hasAttribute('disabled')).toBe(false)
    fireEvent.click(exportButton)

    expect(downloadedName).toBe('example-house.svg')
    const svgText = await downloadedBlob!.text()
    expect(svgText).toContain('<svg')
    expect(svgText).not.toContain('var(')
    expect(svgText).not.toContain('data-export-exclude')

    vi.restoreAllMocks()
  })

  it('loads an uploaded .floorml file into the editor and drawing', async () => {
    render(<App />)
    await waitFor(() => {
      expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    })

    const uploaded =
      'project "Uploaded Plan" {\n  room r1 {\n    at: 0, 0\n    size: 1000 x 1000\n  }\n}\n'
    const file = new File([uploaded], 'uploaded.floorml', { type: 'text/plain' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(useProjectStore.getState().sourceText).toBe(uploaded)
    })
    expect(useProjectStore.getState().project.name).toBe('Uploaded Plan')
    expect(useProjectStore.getState().project.rooms).toHaveLength(1)
    expect(useProjectStore.getState().project.rooms[0]!.id).toBe('r1')
  })
})
