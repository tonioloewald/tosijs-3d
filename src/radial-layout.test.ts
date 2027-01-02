import { describe, expect, test } from 'bun:test'
import {
  gatedPick,
  gateState,
  pressState,
  radialLayout,
  pressStep,
  radialPick,
  radialPlace,
  pinchState,
  pinchStep,
  PINCH_GRACE_MS,
  radialSlice,
  radialSlot,
  RADIAL_FIT,
} from './radial-layout.js'

describe('radialPick', () => {
  test('item 0 is up, then clockwise', () => {
    expect(radialPick({ x: 0, y: -1 }, 4)).toBe(0)
    expect(radialPick({ x: 1, y: 0 }, 4)).toBe(1)
    expect(radialPick({ x: 0, y: 1 }, 4)).toBe(2)
    expect(radialPick({ x: -1, y: 0 }, 4)).toBe(3)
  })

  test('each item owns its whole slice, however far out', () => {
    // 44 degrees right of up is still item 0 of four; 46 is item 1.
    const at = (deg: number, r: number) => ({
      x: Math.sin((deg * Math.PI) / 180) * r,
      y: -Math.cos((deg * Math.PI) / 180) * r,
    })
    expect(radialPick(at(44, 1), 4)).toBe(0)
    expect(radialPick(at(46, 1), 4)).toBe(1)
    expect(radialPick(at(44, 900), 4, { deadzone: 20 })).toBe(0)
    expect(radialPick(at(-44, 1), 4)).toBe(0)
  })

  test('nothing inside the deadzone, or with no items', () => {
    expect(radialPick({ x: 0.2, y: 0.2 }, 4)).toBe(-1)
    expect(radialPick({ x: 1, y: 0 }, 0)).toBe(-1)
    expect(radialPick({ x: 10, y: 0 }, 3, { deadzone: 15 })).toBe(-1)
  })

  test('slots and slices agree with the pick', () => {
    for (let n = 1; n <= 8; n++)
      for (let i = 0; i < n; i++) {
        const s = radialSlot(i, n)
        expect(radialPick({ x: s.x, y: s.y }, n)).toBe(i)
        const { from, to } = radialSlice(i, n)
        expect(to - from).toBeCloseTo((Math.PI * 2) / n, 9)
      }
  })
})

describe('items set apart', () => {
  const down = { x: 0, y: 1 }
  test('points down, narrower, with dead space either side', () => {
    const items = [{}, {}, {}, {}, { weight: 0.5, apart: true }]
    expect(radialPick(down, items)).toBe(4)
    const { from, to } = radialSlice(4, items)
    const plain = radialSlice(0, items)
    expect(to - from).toBeCloseTo((plain.to - plain.from) / 2, 9)
    // Just past its edge is the gap: nothing.
    const edge = to + 0.05
    expect(radialPick({ x: Math.sin(edge), y: -Math.cos(edge) }, items)).toBe(
      -1
    )
    // The rest sit round the top, in order, clockwise from lower left.
    expect(radialSlot(0, items).x).toBeLessThan(0)
    expect(radialSlot(3, items).x).toBeGreaterThan(0)
    expect(radialSlot(1, items).y).toBeLessThan(0)
  })

  test('each slot picks itself, weights or not', () => {
    const items = [{ weight: 2 }, {}, { apart: true, weight: 0.4 }, {}]
    for (let i = 0; i < items.length; i++) {
      const s = radialSlot(i, items)
      expect(radialPick(s, items)).toBe(i)
    }
  })
})

describe('gated items', () => {
  const items = [{}, {}, {}, {}, { apart: true, gated: true }]
  const toward = (deg: number) => ({
    x: Math.sin((deg * Math.PI) / 180),
    y: -Math.cos((deg * Math.PI) / 180),
  })
  test('straight out arms it and picks nothing', () => {
    const s = gateState()
    expect(gatedPick(s, { x: 0, y: 0 }, items)).toEqual({
      pick: -1,
      blocked: false,
      armed: -1,
    })
    expect(gatedPick(s, toward(180), items)).toEqual({
      pick: -1,
      blocked: true,
      armed: 4,
    })
    expect(gatedPick(s, toward(181), items).pick).toBe(-1)
  })
  test('then sideways either way confirms, however far, until the middle', () => {
    for (const side of [120, 240]) {
      const s = gateState()
      gatedPick(s, toward(180), items)
      expect(gatedPick(s, toward(side), items).pick).toBe(4)
      // Back over it, or further round: still confirmed.
      expect(gatedPick(s, toward(180), items).pick).toBe(4)
      expect(gatedPick(s, toward(0), items).pick).toBe(4)
      gatedPick(s, { x: 0, y: 0 }, items)
      expect(gatedPick(s, toward(0), items).pick).toBe(
        radialPick(toward(0), items)
      )
    }
  })
  test('arriving from another slice never arms it', () => {
    const s = gateState()
    gatedPick(s, toward(120), items)
    expect(gatedPick(s, toward(180), items)).toEqual({
      pick: -1,
      blocked: true,
      armed: -1,
    })
    expect(gatedPick(s, toward(120), items).pick).toBe(
      radialPick(toward(120), items)
    )
  })
  test('gated slices are narrow with a gap either side', () => {
    const arcs = radialLayout([{}, {}, { gated: true }, {}])
    expect(arcs[2].to - arcs[2].from).toBeLessThan(arcs[0].to - arcs[0].from)
    expect(radialPick(toward(0), [{}, {}, { gated: true }, {}])).toBe(0)
  })
  test('ungated items pick as before', () => {
    const s = gateState()
    expect(gatedPick(s, toward(0), items).pick).toBe(
      radialPick(toward(0), items)
    )
  })
})

describe('pressStep', () => {
  test('a quick press is a tap', () => {
    const s = pressState()
    expect(pressStep(s, true, 0)).toBe(null)
    expect(pressStep(s, true, 100)).toBe(null)
    expect(pressStep(s, false, 150)).toBe('tap')
    expect(pressStep(s, false, 200)).toBe(null)
  })

  test('a long press holds once, then releases', () => {
    const s = pressState()
    pressStep(s, true, 0)
    expect(pressStep(s, true, 299)).toBe(null)
    expect(pressStep(s, true, 300)).toBe('hold')
    expect(pressStep(s, true, 900)).toBe(null)
    expect(pressStep(s, false, 1000)).toBe('release')
    expect(pressStep(s, true, 1100)).toBe(null)
    expect(pressStep(s, false, 1150)).toBe('tap')
  })
})

describe('radialPlace: where a ring goes on a canvas', () => {
  const desk = { left: 0, top: 0, width: 1200, height: 800 }
  // A phone held upright: narrower than a ring is tall.
  const phone = { left: 0, top: 0, width: 390, height: 844 }

  test('on a big canvas it is the size asked, centred on the press', () => {
    const p = radialPlace({ x: 600, y: 400 }, 400, desk)
    expect(p).toEqual({ x: 600, y: 400, size: 400, moved: false })
  })

  test('it is never more than most of the SHORTER side', () => {
    const p = radialPlace({ x: 195, y: 400 }, 400, phone)
    expect(p.size).toBeCloseTo(RADIAL_FIT * 390, 9)
    // So all of it is on the screen, which 400 px on 390 was not.
    expect(p.x - p.size / 2).toBeGreaterThanOrEqual(0)
    expect(p.x + p.size / 2).toBeLessThanOrEqual(390)
    // Turned sideways the height is the shorter side.
    const wide = radialPlace(null, 400, { ...phone, width: 844, height: 390 })
    expect(wide.size).toBeCloseTo(RADIAL_FIT * 390, 9)
  })

  test('near an edge it moves only as far as keeps it on the canvas', () => {
    const p = radialPlace({ x: 20, y: 400 }, 400, phone)
    expect(p.moved).toBe(true)
    expect(p.x).toBeCloseTo(p.size / 2, 9)
    expect(p.y).toBe(400)
    // A corner moves it both ways, and no further than it must.
    const c = radialPlace({ x: 1190, y: 790 }, 400, desk)
    expect([c.x, c.y]).toEqual([1000, 600])
    expect(c.moved).toBe(true)
  })

  test("it is placed in the canvas's own place on the page", () => {
    const inPage = { left: 100, top: 300, width: 390, height: 300 }
    const p = radialPlace(null, 400, inPage)
    expect([p.x, p.y]).toEqual([295, 450])
    expect(p.size).toBeCloseTo(RADIAL_FIT * 300, 9)
    expect(p.moved).toBe(false)
  })

  test('room is kept clear above it when asked', () => {
    // A press at the top: the ring and the room over it both stay on.
    const p = radialPlace({ x: 195, y: 10 }, 400, phone, 0.13)
    expect(p.y - p.size / 2 - 0.13 * p.size).toBeCloseTo(0, 9)
    // Lower down the room changes nothing.
    const q = radialPlace({ x: 195, y: 500 }, 400, phone, 0.13)
    expect(q.y).toBe(500)
    expect(q.moved).toBe(false)
  })
})

describe('pinchStep: a pinch held through a short loss', () => {
  test('a frame or two of loss is still a hold', () => {
    const s = pinchState()
    expect(pinchStep(s, false, 0)).toBe(false)
    expect(pinchStep(s, true, 100)).toBe(true)
    // Lost for 50 ms, then back: held throughout.
    expect(pinchStep(s, false, 120)).toBe(true)
    expect(pinchStep(s, false, 150)).toBe(true)
    expect(pinchStep(s, true, 170)).toBe(true)
  })
  test('gone for the grace time, it is let go', () => {
    const s = pinchState()
    pinchStep(s, true, 100)
    expect(pinchStep(s, false, 100 + PINCH_GRACE_MS - 1)).toBe(true)
    expect(pinchStep(s, false, 100 + PINCH_GRACE_MS)).toBe(false)
    expect(pinchStep(s, false, 1000)).toBe(false)
  })
})
