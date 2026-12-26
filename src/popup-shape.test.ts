import { describe, test, expect } from 'bun:test'
import { stretchAbove } from './popup-chrome.js'

/*
A POPUP KEEPS ITS SHAPE HOWEVER DEEP IT HANGS. A panel that grew is a stretched
plane, and each popup cancels that with its own height scale. A tip in a popup
cancelled only the popup's scale, which is itself the cancelling one, and so
got the panel's stretch back: "a flat colour" three times too tall.
*/

type Node = { scaling: { x: number; y: number }; parent?: Node | null }
const node = (x: number, y: number, parent: Node | null = null): Node => ({
  scaling: { x, y },
  parent,
})
/** Its drawn width and height scale: the product up the chain. */
const drawn = (n: Node | null): { x: number; y: number } => {
  let x = 1
  let y = 1
  for (let p = n; p != null; p = p.parent ?? null) {
    x *= p.scaling.x
    y *= p.scaling.y
  }
  return { x, y }
}
const hang = (parent: Node): Node => node(1, stretchAbove(parent), parent)

describe('stretchAbove', () => {
  test('nothing above it: no change', () => {
    expect(stretchAbove(null)).toBe(1)
  })

  test('a popup on a stretched panel, its tip, and a popup in that', () => {
    let at: Node = node(1.139, 3.032)
    for (let depth = 0; depth < 3; depth++) {
      at = hang(at)
      const d = drawn(at)
      expect(d.y).toBeCloseTo(d.x, 9)
    }
  })

  test('a popup that itself grew does not stretch what hangs from it', () => {
    const popup = node(1, 0.7, node(1.139, 3.032))
    const d = drawn(hang(popup))
    expect(d.y).toBeCloseTo(d.x, 9)
  })

  test('a flattened node (scale 0) is left out rather than dividing by it', () => {
    expect(Number.isFinite(stretchAbove(node(1, 0)))).toBe(true)
  })
})
