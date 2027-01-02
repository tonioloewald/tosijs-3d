import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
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

/*
ANOTHER TEST FILE MAY LEAVE A GAMEPAD BEHIND (a stubbed `getGamepads` whose
stick points somewhere), and a stick outranks the pointer. These tests are
about the pointer, so they run with no pad.
*/
const noPad = () => {
  let was: unknown
  beforeAll(() => {
    was = (navigator as any).getGamepads
    ;(navigator as any).getGamepads = () => []
  })
  afterAll(() => {
    ;(navigator as any).getGamepads = was
  })
}

describe('a ring on a canvas: drawn to fit, and read as drawn', () => {
  noPad()
  // Four equal slices: up, right, down, left.
  const items = ['up', 'right', 'down', 'left'].map((label) => ({ label }))
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  // A phone held upright: a ring is 0.8 × 390 = 312 px, 1.28 units a pixel.
  const phone = { left: 0, top: 0, width: 390, height: 844 }
  const setup = (rect = phone) => {
    const shown: { height: number; at: { x: number; y: number } | null }[] = []
    const canvas = {
      getBoundingClientRect: () => ({
        ...rect,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
      }),
    }
    const picked: string[] = []
    const host = new RadialHost({
      hasInputFocus: true,
      xrActive: false,
      uiOwns: () => false,
      present: (_svg: unknown, height: number, at: any) => {
        shown.push({ height, at })
        return () => {}
      },
      canvas: () => canvas,
      xrGamepads: () => [],
      rumble: () => {},
    } as any)
    // Listening from the start, as a scene with anything to hold is.
    host.setMeshHold(() => false, {})
    return { host, shown, picked }
  }
  const pointer = (type: string, x: number, y: number, pointerType = 'touch') =>
    window.dispatchEvent(
      new (window as any).PointerEvent(type, {
        clientX: x,
        clientY: y,
        pointerType,
      })
    )
  const settle = async (host: InstanceType<typeof RadialHost>) => {
    for (let i = 0; i < 12; i++) {
      host.tick()
      await wait(20)
    }
  }
  const lit = (host: InstanceType<typeof RadialHost>) => {
    const open = (host as any).open
    return open == null ? null : open.items[open.svg.lit]?.label ?? null
  }

  test('it is drawn to fit the canvas, centred on the press', () => {
    const { host, shown } = setup()
    pointer('pointerdown', 195, 400)
    host.openMenu({ items }, { pointer: true }, { x: 195, y: 400 })
    expect(shown).toEqual([{ height: 312, at: { x: 195, y: 400 } }])
    pointer('pointerup', 195, 400)
    host.close()
  })

  test('held and dragged, the slice under the finger lights and is picked', async () => {
    const { host, picked } = setup()
    pointer('pointerdown', 195, 400)
    host.openMenu(
      { items, handleSelect: (item) => picked.push(item.label) },
      { pointer: true },
      { x: 195, y: 400 }
    )
    host.tick()
    pointer('pointermove', 195 + 80, 400)
    host.tick()
    expect(lit(host)).toBe('right')
    pointer('pointerup', 195 + 80, 400)
    await settle(host)
    expect(picked).toEqual(['right'])
    expect(host.isOpen).toBe(false)
  })

  test('moved to stay on screen, it still lights what is under the finger', async () => {
    const { host, shown, picked } = setup()
    // Pressed near the left edge: the ring cannot be centred there.
    pointer('pointerdown', 20, 400)
    host.openMenu(
      { items, handleSelect: (item) => picked.push(item.label) },
      { pointer: true },
      { x: 20, y: 400 }
    )
    expect(shown[0].at).toEqual({ x: 156, y: 400 })
    // At rest the finger is on the left slice, and nothing is lit: the ring
    // was not under the press, so what is under it must not choose itself.
    host.tick()
    pointer('pointermove', 22, 401)
    host.tick()
    expect(lit(host)).toBe(null)
    // Dragged RIGHT, but still left of the ring's middle: the slice under
    // the finger is the left one. (By the drag's direction it would be the
    // right one, on the far side of the ring from the finger.)
    pointer('pointermove', 50, 400)
    host.tick()
    expect(lit(host)).toBe('left')
    // On, across the middle (nothing), to the right slice.
    pointer('pointermove', 156, 400)
    host.tick()
    expect(lit(host)).toBe(null)
    pointer('pointermove', 260, 400)
    host.tick()
    expect(lit(host)).toBe('right')
    pointer('pointerup', 260, 400)
    await settle(host)
    expect(picked).toEqual(['right'])
  })

  test('let go without dragging it stays open, and a tap on a slice picks it', async () => {
    const { host, picked } = setup()
    pointer('pointerdown', 195, 400)
    host.openMenu(
      { items, handleSelect: (item) => picked.push(item.label) },
      { pointer: true },
      { x: 195, y: 400 }
    )
    host.tick()
    pointer('pointerup', 195, 400)
    host.tick()
    expect(host.isOpen).toBe(true)
    expect(host.heldByPointer).toBe(false)
    /*
    A tap 55 px under the middle. The ring is drawn at 312 px, so that is 70
    of its own units out: on the down slice. Read in pixels against the
    hub's 64 units it was the hub, and the tap closed the ring.
    */
    pointer('pointerdown', 195, 455)
    expect(lit(host)).toBe('down')
    expect(host.pressTaken).toBe(true)
    host.tick()
    pointer('pointerup', 195, 455)
    await settle(host)
    expect(picked).toEqual(['down'])
    expect(host.isOpen).toBe(false)
  })

  test('a press on an open ring slides round it, and the middle lets go of it', async () => {
    const { host, picked } = setup()
    host.openMenu({ items, handleSelect: (item) => picked.push(item.label) })
    // In the middle of the canvas, nothing holding it.
    expect((host as any).open.centre).toEqual({ x: 195, y: 422 })
    pointer('pointerdown', 195, 422 - 100)
    expect(lit(host)).toBe('up')
    host.tick()
    pointer('pointermove', 195 + 100, 422)
    host.tick()
    expect(lit(host)).toBe('right')
    // Back to the middle and let go: nothing is picked, and it closes.
    pointer('pointermove', 195, 422)
    host.tick()
    expect(lit(host)).toBe(null)
    pointer('pointerup', 195, 422)
    await settle(host)
    expect(picked).toEqual([])
    expect(host.isOpen).toBe(false)
  })

  test('a press let go on a greyed slice leaves the ring open', async () => {
    const { host, picked } = setup()
    host.openMenu({
      items: [{ label: 'up', disabled: true }, ...items.slice(1)],
      handleSelect: (item) => picked.push(item.label),
    })
    pointer('pointerdown', 195, 422 - 100)
    host.tick()
    expect(lit(host)).toBe(null)
    pointer('pointerup', 195, 422 - 100)
    await settle(host)
    expect(picked).toEqual([])
    expect(host.isOpen).toBe(true)
    host.close()
  })

  test("a finger's crowded ring keeps room above it for the name", () => {
    const { host, shown } = setup()
    const many = Array.from({ length: 10 }, (_, i) => ({
      label: `item ${i}`,
      icon: 'star',
    }))
    pointer('pointerdown', 195, 400, 'touch')
    host.openMenu({ items: many }, { pointer: true }, { x: 195, y: 400 })
    const open = (host as any).open
    expect(open.svg.compact).toBe(true)
    // 52 units of room at 312/400: taller by 40.56 px, its middle that much
    // higher by half, so the ring itself is where the press was.
    expect(shown[0].height).toBeCloseTo(312 + 40.56, 6)
    expect(shown[0].at!.y).toBeCloseTo(400 - 20.28, 6)
    pointer('pointerup', 195, 400)
    host.close()
    // A mouse does not cover the middle: no room, no second name.
    pointer('pointerdown', 195, 400, 'mouse')
    host.openMenu({ items: many }, { pointer: true }, { x: 195, y: 400 })
    expect(shown[1]).toEqual({ height: 312, at: { x: 195, y: 400 } })
    pointer('pointerup', 195, 400, 'mouse')
    host.close()
  })
})

describe('how still a hold must be', () => {
  noPad()
  const items = [{ label: 'a' }, { label: 'b' }]
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const mesh = {}
  const setup = () => {
    let taps = 0
    const host = new RadialHost({
      hasInputFocus: true,
      xrActive: false,
      uiOwns: () => false,
      present: () => () => {},
      canvas: () => null,
      xrGamepads: () => [],
      rumble: () => {},
    } as any)
    host.setMeshHold((m) => m === mesh, {
      tap: () => taps++,
      menu: () => items,
    })
    return { host, taps: () => taps }
  }
  const pointer = (type: string, x: number, y: number, pointerType: string) => {
    const e = new (window as any).PointerEvent(type, {
      clientX: x,
      clientY: y,
      pointerType,
      bubbles: true,
    })
    // Did the host keep it from the page (the camera)?
    let kept = false
    e.stopPropagation = () => {
      kept = true
    }
    window.dispatchEvent(e)
    return kept
  }
  const hold = async (
    pointerType: string,
    wander: number
  ): Promise<{ open: boolean; kept: boolean; taps: number }> => {
    const { host, taps } = setup()
    pointer('pointerdown', 100, 100, pointerType)
    host.scenePointer('down', mesh, { x: 100, y: 100 })
    host.tick()
    const kept = pointer('pointermove', 100 + wander, 100, pointerType)
    host.tick()
    await wait(320)
    host.tick()
    const open = host.isOpen
    pointer('pointerup', 100 + wander, 100, pointerType)
    host.scenePointer('up')
    host.tick()
    host.close()
    return { open, kept, taps: taps() }
  }

  test("a finger (or a headset's laser) that wanders 15 px still holds", async () => {
    // And the view does not turn with the wander while it is decided.
    expect(await hold('touch', 15)).toEqual({ open: true, kept: true, taps: 0 })
  })

  test('a finger that moves 30 px is dragging: no ring, and the view has it', async () => {
    expect(await hold('touch', 30)).toEqual({
      open: false,
      kept: false,
      taps: 0,
    })
  })

  test('a mouse sits still: 15 px is a drag', async () => {
    expect(await hold('mouse', 15)).toEqual({
      open: false,
      kept: false,
      taps: 0,
    })
    expect(await hold('mouse', 5)).toEqual({ open: true, kept: true, taps: 0 })
  })
})

describe("in a headset, a hand's pinch", () => {
  noPad()
  const items = ['up', 'right', 'down', 'left'].map((label) => ({ label }))
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const setup = (byHand: boolean) => {
    const state = {
      held: false,
      // The ray on the ring, in its drawing units from the middle.
      ray: null as { x: number; y: number } | null,
    }
    const picked: string[] = []
    const host = new RadialHost({
      hasInputFocus: true,
      xrActive: true,
      uiOwns: () => false,
      present: () => () => {},
      xrPressPoint: () => ({}),
      xrPointer: () => state.ray,
      xrTriggerHeld: () => state.held,
      xrByHand: () => byHand,
      canvas: () => null,
      xrGamepads: () => [],
      rumble: () => {},
    } as any)
    return { host, state, picked }
  }
  const open = (s: ReturnType<typeof setup>) => {
    s.state.held = true
    s.host.tick()
    s.host.openMenu(
      { items, handleSelect: (item) => s.picked.push(item.label) },
      { pointer: true }
    )
    s.host.tick()
  }
  const settle = async (host: InstanceType<typeof RadialHost>) => {
    for (let i = 0; i < 12; i++) {
      host.tick()
      await wait(20)
    }
  }

  test('the pinch that opened a ring leaves it open when it goes', async () => {
    const s = setup(true)
    open(s)
    // Lost (or let go) with the ray in the middle: nothing is picked, and
    // the ring is still there.
    s.state.held = false
    await settle(s.host)
    expect(s.host.isOpen).toBe(true)
    expect(s.picked).toEqual([])
    // Pinch again on a slice and let go: that one.
    s.state.ray = { x: 120, y: 0 }
    s.state.held = true
    s.host.tick()
    s.host.tick()
    s.state.held = false
    await settle(s.host)
    expect(s.picked).toEqual(['right'])
    expect(s.host.isOpen).toBe(false)
  })

  test('a second pinch let go in the middle closes it', async () => {
    const s = setup(true)
    open(s)
    s.state.held = false
    await settle(s.host)
    expect(s.host.isOpen).toBe(true)
    s.state.ray = { x: 0, y: 0 }
    s.state.held = true
    s.host.tick()
    s.host.tick()
    s.state.held = false
    await settle(s.host)
    expect(s.host.isOpen).toBe(false)
    expect(s.picked).toEqual([])
  })

  test("a controller's trigger let go in the middle still closes at once", async () => {
    const s = setup(false)
    open(s)
    s.state.held = false
    await settle(s.host)
    expect(s.host.isOpen).toBe(false)
    expect(s.picked).toEqual([])
  })

  test('a pinch made again on the same thing does not start its hold over', async () => {
    const mesh = {}
    const s = setup(true)
    s.host.setMeshHold((m) => m === mesh, { menu: () => items })
    s.state.held = true
    s.host.scenePointer('down', mesh)
    s.host.tick()
    await wait(200)
    // Babylon hears the pinch drop and come back; the scene's reading of it
    // (held through the loss) never let go.
    s.host.scenePointer('up')
    s.host.scenePointer('down', mesh)
    s.host.tick()
    await wait(140)
    s.host.tick()
    // 340 ms since the first pinch, 140 since the second: it is open.
    expect(s.host.isOpen).toBe(true)
    s.host.close()
  })
})
