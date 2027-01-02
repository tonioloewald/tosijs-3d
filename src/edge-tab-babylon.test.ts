import { beforeAll, describe, expect, test } from 'bun:test'

let edgeTabSvg: typeof import('./edge-tab-babylon.js').edgeTabSvg

// The drawing needs a document.
beforeAll(async () => {
  const { Window } = await import('happy-dom')
  const win = new Window() as any
  const g = globalThis as any
  g.window ??= win
  for (const k of Object.getOwnPropertyNames(win)) {
    try {
      g[k] ??= win[k]
    } catch {
      /* off-document getters */
    }
  }
  ;({ edgeTabSvg } = await import('./edge-tab-babylon.js'))
})

const words = (svg: SVGSVGElement) =>
  [...svg.querySelectorAll('text')].map((t) => t.textContent)
const wide = (svg: SVGSVGElement) => svg.viewBox.baseVal.width

describe("an edge tab's picture", () => {
  test('a panel with an icon is the icon alone: no words', () => {
    const tab = edgeTabSvg('Inventory', 'star', 90, false)
    expect(words(tab)).toEqual([])
    // Small: the arrow and the icon, not a sentence.
    expect(wide(tab)).toBe(76)
    // It still has its name, for anything that reads the drawing.
    expect(tab.querySelector('title')?.textContent).toBe('Inventory')
  })

  test('pointed at, it says its title', () => {
    const tab = edgeTabSvg('Inventory', 'star', 90, true)
    expect(words(tab)).toEqual(['Inventory'])
    expect(wide(tab)).toBeGreaterThan(76)
  })

  test('a panel with no icon is its title', () => {
    const tab = edgeTabSvg('Inventory', undefined, 90, false)
    expect(words(tab)).toEqual(['Inventory'])
  })

  test('a long title makes no difference to a tab with an icon', () => {
    expect(wide(edgeTabSvg('A very long panel title indeed', 'star', 0, false)))
      .toBe(wide(edgeTabSvg('Map', 'star', 0, false)))
  })
})
