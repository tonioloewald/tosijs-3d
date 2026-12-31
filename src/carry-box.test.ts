import { beforeAll, describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'
import type { CarryTarget } from './carry.js'

// carry-box builds SVG through tosijs, which needs a DOM before import.
let cb: typeof import('./carry-box.js')
let bx: typeof import('./box.js')
let createCarry: typeof import('./carry.js').createCarry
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
  cb = await import('./carry-box.js')
  bx = await import('./box.js')
  createCarry = (await import('./carry.js')).createCarry
})

/*
A LOADOUT IN SMALL: art 300 × 300 with two 44-unit sockets placed on it (the
left hand at 20, 200 and the right at 240, 196, as the real schematic has
them: one a little higher than the other), then a row to drag from.
*/
const make = (
  opts: {
    refuse?: string
    snap?: boolean
    fallback?: boolean
    /** Where the right hand's socket is, when not where the schematic has it. */
    rightAt?: [number, number]
  } = {}
) => {
  const carry = createCarry<string>()
  const got: Record<string, string> = {}
  const target = (id: string, why: string[] = []): CarryTarget<string> => ({
    id,
    accepts: () => why,
    receive: (thing) => {
      got[id] = thing
    },
  })
  const art = bx.blockItem(
    document.createElementNS('http://www.w3.org/2000/svg', 'rect') as any,
    300
  )
  const socket = (id: string, x: number, y: number, why?: string[]) => {
    const s = cb.carrySocket({
      carry,
      target: target(id, why),
      label: id,
      width: 44,
      height: 44,
      look: 'art',
      ...(opts.snap === false ? { snap: false } : {}),
    })
    s.at = { x, y }
    return s
  }
  const left = socket('left', 20, 200)
  const [rx, ry] = opts.rightAt ?? [240, 196]
  const right = socket(
    'right',
    rx,
    ry,
    opts.refuse === 'right' ? ['no'] : undefined
  )
  const bow = cb.carryTile({ carry, thing: 'bow', from: 'bag', label: 'Bow' })
  const b = bx.box({ width: 300 }, art, left, right, bow)
  const panel = cb.carryPanel(b, carry, {
    ghost: false,
    ...(opts.fallback ? { fallback: target('bag') } : {}),
  })
  // A real drag: press the tile (the row under the art), move, let go.
  const drag = (x: number, y: number) => {
    panel.handlePointer('down', 40, 310)
    for (let i = 1; i <= 8; i++)
      panel.handlePointer('move', 40 + ((x - 40) * i) / 8, 310 + ((y - 310) * i) / 8)
    panel.handlePointer('up', x, y)
  }
  return { carry, got, drag, panel, b }
}

describe('carryPanel: a drag is aimed at a socket', () => {
  test('let go on a socket, it lands there', () => {
    const { got, drag } = make()
    drag(262, 218)
    expect(got).toEqual({ right: 'bow' })
  })
  test('let go a little under a socket, it lands there too', () => {
    // The right hand is 196…240: 7 px under it on a doc page is 15 units.
    const { got, drag, carry } = make()
    drag(262, 255)
    expect(got).toEqual({ right: 'bow' })
    expect(carry.state.thing).toBeNull()
  })
  test('with its picture on the socket (the pointer 46 under its middle)', () => {
    const { got, drag } = make()
    // The left hand's middle is (42, 222): the picture is on it from here.
    drag(42, 268)
    expect(got).toEqual({ left: 'bow' })
  })
  test('far from every socket, it goes back', () => {
    const { got, drag, carry } = make()
    drag(150, 60)
    expect(got).toEqual({})
    expect(carry.state.thing).toBeNull()
  })
  test('between two, one that takes it before a nearer one that does not', () => {
    // Side by side, 16 apart (left 20…64, right 80…124): at x 74 the right
    // one is nearer (6 off, the left 10) and refuses.
    const { got, drag } = make({ refuse: 'right', rightAt: [80, 200] })
    drag(74, 222)
    expect(got).toEqual({ left: 'bow' })
    // Both take it: the nearer one.
    const both = make({ rightAt: [80, 200] })
    both.drag(74, 222)
    expect(both.got).toEqual({ right: 'bow' })
  })
  test('only one that refuses within reach: it is aimed at, and says no', () => {
    const { got, drag, carry, panel } = make({ refuse: 'right' })
    panel.handlePointer('down', 40, 310)
    panel.handlePointer('move', 60, 300)
    panel.handlePointer('move', 262, 250)
    expect(carry.state.target?.id).toBe('right')
    panel.handlePointer('up', 262, 250)
    expect(got).toEqual({})
    expect(carry.state.thing).toBeNull()
    drag(150, 60)
  })
  test('the socket aimed at is the one the carry is over while dragging', () => {
    const { carry, panel } = make()
    panel.handlePointer('down', 40, 310)
    panel.handlePointer('move', 60, 300)
    panel.handlePointer('move', 262, 255)
    expect(carry.state.target?.id).toBe('right')
    panel.handlePointer('move', 150, 60)
    expect(carry.state.target).toBeNull()
    panel.handlePointer('up', 150, 60)
  })
  test('`snap: false` is reached only by a pointer on it', () => {
    const near = make({ snap: false })
    near.drag(262, 255)
    expect(near.got).toEqual({})
    const on = make({ snap: false })
    on.drag(262, 218)
    expect(on.got).toEqual({ right: 'bow' })
  })
  test('a panel with a fallback takes the drop itself, not a socket nearby', () => {
    const { got, drag } = make({ fallback: true })
    drag(262, 255)
    expect(got).toEqual({ bag: 'bow' })
  })
})
