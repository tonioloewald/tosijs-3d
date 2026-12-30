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

describe('a button with a tap and a ring', () => {
  const items = [{ label: 'a' }, { label: 'b' }]
  const scene = (more: Record<string, unknown> = {}) => ({
    hasInputFocus: true,
    xrActive: false,
    uiOwns: () => false,
    present: () => () => {},
    canvas: () => null as HTMLCanvasElement | null,
    xrGamepads: () => [],
    rumble: () => {},
    ...more,
  })
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

  test('the on-screen pad taps it and holds its ring open', async () => {
    const { emptyGamepad } = await import('./virtual-gamepad.js')
    const { padMenuOwns } = await import('./hardware-gamepad.js')
    let pad = emptyGamepad()
    const host = new RadialHost(scene({ touchPad: () => pad }) as any)
    let taps = 0
    const undo = host.setHold('rightBumper', {
      tap: () => taps++,
      menu: () => items,
    })
    // The game reads the button as up while it is the ring's.
    expect(padMenuOwns.has('rightBumper')).toBe(true)
    host.tick()
    pad = { ...emptyGamepad(), rightBumper: 1 }
    host.tick()
    pad = emptyGamepad()
    host.tick()
    expect(taps).toBe(1)
    expect(host.isOpen).toBe(false)
    // Held: the ring, and no second tap.
    pad = { ...emptyGamepad(), rightBumper: 1 }
    host.tick()
    await wait(320)
    host.tick()
    expect(host.isOpen).toBe(true)
    expect(taps).toBe(1)
    host.close()
    undo()
    expect(padMenuOwns.has('rightBumper')).toBe(false)
  })

  test("the on-screen pad's stick points at the ring, and letting go picks", async () => {
    const { emptyGamepad } = await import('./virtual-gamepad.js')
    let pad = emptyGamepad()
    const host = new RadialHost(scene({ touchPad: () => pad }) as any)
    const picked: string[] = []
    const undo = host.setHold('rightBumper', {
      menu: () => items,
      handleSelect: (item) => picked.push(item.label),
    })
    host.tick()
    pad = { ...emptyGamepad(), rightBumper: 1 }
    host.tick()
    await wait(320)
    host.tick()
    expect(host.isOpen).toBe(true)
    // The LEFT stick, pushed right (a thumb on the bumper has the right one).
    pad = { ...emptyGamepad(), rightBumper: 1, leftStickX: 1 }
    for (let i = 0; i < 5; i++) {
      host.tick()
      await wait(20)
    }
    // Let go of the bumper: the lit slice blinks, then it is the choice.
    pad = emptyGamepad()
    for (let i = 0; i < 40 && host.isOpen; i++) {
      host.tick()
      await wait(50)
    }
    expect(host.isOpen).toBe(false)
    expect(picked.length).toBe(1)
    expect(items.map((i) => i.label)).toContain(picked[0])
    undo()
  })

  test('its mouse button counts only when pressed on the canvas', async () => {
    // Elements of the window the host listens on (another test file may
    // have left a different `document` global behind).
    const doc = (window as any).document
    const c = doc.createElement('canvas') as HTMLCanvasElement
    const elsewhere = doc.createElement('div') as Element
    doc.body.append(c, elsewhere)
    const host = new RadialHost(scene({ canvas: () => c }) as any)
    let taps = 0
    const undo = host.setHold('rightBumper', {
      tap: () => taps++,
      menu: () => items,
      mouse: 1,
    })
    const mouse = (type: string, on: Element, button: number) =>
      on.dispatchEvent(
        new (window as any).PointerEvent(type, {
          pointerType: 'mouse',
          button,
          bubbles: true,
          composed: true,
        })
      )
    host.tick()
    // The middle button, on the canvas: a tap.
    mouse('pointerdown', c, 1)
    host.tick()
    mouse('pointerup', c, 1)
    host.tick()
    expect(taps).toBe(1)
    // Another button, or the same one off the canvas: nothing.
    mouse('pointerdown', c, 0)
    host.tick()
    mouse('pointerup', c, 0)
    host.tick()
    mouse('pointerdown', elsewhere, 1)
    host.tick()
    mouse('pointerup', elsewhere, 1)
    host.tick()
    expect(taps).toBe(1)
    // Held on the canvas: the ring, held open by the button.
    mouse('pointerdown', c, 1)
    host.tick()
    await wait(320)
    host.tick()
    expect(host.isOpen).toBe(true)
    mouse('pointerup', c, 1)
    // Let go, it closes: at once with nothing lit, after the pick's blink
    // when a pad left behind by another test file is pointing at a slice.
    for (let i = 0; i < 40 && host.isOpen; i++) {
      host.tick()
      await wait(50)
    }
    expect(host.isOpen).toBe(false)
    undo()
    c.remove()
    elsewhere.remove()
  })
})
