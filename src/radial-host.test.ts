import { beforeAll, describe, expect, test } from 'bun:test'
import { radialSlot } from './radial-layout.js'

let withBack: typeof import('./radial-host.js').withBack
let isRadialBack: typeof import('./radial-host.js').isRadialBack
let RadialHost: typeof import('./radial-host.js').RadialHost

// The host imports the drawing, which needs a document.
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
  ;({ withBack, isRadialBack, RadialHost } = await import('./radial-host.js'))
})

describe('withBack', () => {
  test("a sub-ring's back points straight up", () => {
    for (let n = 1; n <= 7; n++) {
      const items = withBack(
        Array.from({ length: n }, (_, i) => ({ label: `${i}` }))
      )
      const i = items.findIndex(isRadialBack)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(radialSlot(i, items).angle).toBeCloseTo(0, 9)
    }
  })
  test('an item set apart still points (about) down', () => {
    const items = withBack([
      { label: 'a' },
      { label: 'b' },
      { label: 'c' },
      { label: 'd' },
      { label: 'drop', apart: true },
    ])
    const back = items.findIndex(isRadialBack)
    const drop = items.findIndex((it) => it.label === 'drop')
    expect(radialSlot(back, items).angle).toBeCloseTo(0, 9)
    const a = radialSlot(drop, items).angle
    const off = Math.abs(
      (((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
    )
    expect(off).toBeLessThan(0.4)
  })
})

describe('whose press it was', () => {
  const items = [{ label: 'a' }, { label: 'b' }, { label: 'c' }]
  const scene = (xrActive = false) => ({
    hasInputFocus: true,
    xrActive,
    uiOwns: () => false,
    present: () => () => {},
    canvas: () => null,
    xrGamepads: () => [],
    rumble: () => {},
  })
  const press = () =>
    window.dispatchEvent(
      new (window as any).PointerEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
      })
    )
  const release = () =>
    window.dispatchEvent(new (window as any).PointerEvent('pointerup', {}))

  test('a ring held open by the press took it, until the next press', () => {
    const host = new RadialHost(scene())
    press()
    expect(host.pressTaken).toBe(false)
    const close = host.openMenu({ items }, { pointer: true }, { x: 10, y: 10 })
    expect(host.pressTaken).toBe(true)
    expect(host.heldByPointer).toBe(true)
    release()
    // Read at the release, before the ring closes and picks.
    expect(host.pressTaken).toBe(true)
    close()
    press()
    expect(host.pressTaken).toBe(false)
    release()
  })

  test("a press on a ring already open is the ring's", () => {
    const host = new RadialHost(scene())
    host.openMenu({ items })
    expect(host.heldByPointer).toBe(false)
    expect(host.pressTaken).toBe(false)
    press()
    expect(host.pressTaken).toBe(true)
    release()
    host.close()
  })

  test('a hold on a meshMenu target takes the press; a quick one is its tap', async () => {
    const mesh = {}
    let taps = 0
    const host = new RadialHost(scene())
    host.setMeshHold((m) => m === mesh, {
      tap: () => taps++,
      menu: () => items,
    })
    press()
    host.scenePointer('down', mesh, { x: 10, y: 10 })
    release()
    host.scenePointer('up')
    host.tick()
    expect(taps).toBe(1)
    expect(host.pressTaken).toBe(false)

    press()
    host.scenePointer('down', mesh, { x: 10, y: 10 })
    await new Promise((r) => setTimeout(r, 320))
    host.tick()
    expect(host.isOpen).toBe(true)
    expect(host.pressTaken).toBe(true)
    release()
    host.close()
  })
})
