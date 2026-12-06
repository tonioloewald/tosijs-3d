import { beforeAll, describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'

// frame-panel pulls in tosijs, which needs a DOM before import.
let presentationSpec: typeof import('./frame-panel.js').presentationSpec
let topmostHit: typeof import('./frame-panel.js').topmostHit
beforeAll(async () => {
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
  const m = await import('./frame-panel.js')
  presentationSpec = m.presentationSpec
  topmostHit = m.topmostHit
})

describe('presentationSpec: one panel, two presentations', () => {
  const spec = {
    frame: 'eye' as const,
    anchor: 'left-shoulder' as const,
    flatAnchor: { azimuthDeg: -16, elevationDeg: 18 },
    screenAnchor: { left: 64, top: '2vmin' as const },
  }
  test('in a headset the screen pins are dropped and the VR anchor stands', () => {
    const xr = presentationSpec(spec, false)
    expect(xr.screenAnchor).toBeUndefined()
    expect(xr.anchor).toBe('left-shoulder')
  })
  test('a layered panel keeps its layer in both presentations', () => {
    expect(presentationSpec({ ...spec, layer: 'ui' }, false).layer).toBe('ui')
    expect(presentationSpec({ ...spec, layer: 'ui' }, true).layer).toBe('ui')
  })
  test('flat, the flat anchor stands in and the screen pins apply', () => {
    const flat = presentationSpec(spec, true)
    expect(flat.anchor).toEqual(spec.flatAnchor)
    expect(flat.screenAnchor).toEqual(spec.screenAnchor)
  })
  test('a panel with neither is passed through unchanged', () => {
    const plain = { frame: 'body' as const, anchor: 'waist' as const }
    expect(presentationSpec(plain, true)).toBe(plain)
    expect(presentationSpec(plain, false)).toBe(plain)
  })
})

describe('topmostHit: a press goes to what is drawn on top', () => {
  const hit = (
    name: string,
    distance: number,
    alphaIndex: number,
    renderingGroupId = 0
  ) => ({ name, distance, pickedMesh: { alphaIndex, renderingGroupId } })

  test('a plane drawn over a nearer one takes the press (the settings panel over an app panel)', () => {
    const app = hit('app panel', 1.406, 0)
    const settings = hit('settings', 1.48, 500)
    expect(topmostHit([app, settings])?.name).toBe('settings')
    expect(topmostHit([settings, app])?.name).toBe('settings')
  })

  test('the bar over everything; a later rendering group over a higher alphaIndex', () => {
    const bar = hit('bar', 1.5, 1000)
    const settings = hit('settings', 1.4, 500)
    const tip = hit('popup group 1', 1.6, 0, 1)
    expect(topmostHit([settings, bar])?.name).toBe('bar')
    expect(topmostHit([settings, bar, tip])?.name).toBe('popup group 1')
  })

  test('a plane not drawn (visibility 0) never takes the press', () => {
    const hidden = {
      name: 'hidden',
      distance: 1,
      pickedMesh: {
        alphaIndex: Number.MAX_VALUE,
        renderingGroupId: 0,
        visibility: 0,
      },
    }
    const shown = hit('shown', 1.5, 2)
    expect(topmostHit([hidden, shown])?.name).toBe('shown')
    expect(topmostHit([hidden])).toBeNull()
  })

  test('drawn alike, the nearest is on top', () => {
    const far = hit('far', 2, 3)
    const near = hit('near', 1, 3)
    expect(topmostHit([far, near])?.name).toBe('near')
    expect(topmostHit([])).toBeNull()
  })
})
