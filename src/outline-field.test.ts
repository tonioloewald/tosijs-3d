import { beforeAll, describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'

// widgets3d builds SVG at import time, so it needs a DOM first.
let of: typeof import('./outline-field.js')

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
  of = await import('./outline-field.js')
})

// A box 0.4 wide, 1.8 tall and 0.2 deep, standing on y = 0.
const box = () => {
  const positions: number[] = []
  for (const x of [-0.2, 0.2])
    for (const y of [0, 1.8])
      for (const z of [-0.1, 0.1]) positions.push(x, y, z)
  // Vertex i is x bit 4, y bit 2, z bit 1.
  const quads = [
    [0, 1, 3, 2],
    [4, 6, 7, 5],
    [0, 4, 5, 1],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 5, 7, 3],
  ]
  const indices = quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])
  return {
    positions: Float32Array.from(positions),
    indices: Uint32Array.from(indices),
  }
}

describe('outlineField3d', () => {
  test('an outline can reach past the body, so its edge is covered', () => {
    const field = of.outlineField3d({ ...box(), symmetry: false })
    field.layout!(300)
    // Click far outside the view, at each corner: each point is held at the
    // view's edge, which lies beyond the body.
    const click = (x: number, y: number) => {
      field.handle!('down', x, y)
      field.handle!('up', x, y)
    }
    for (const [x, y] of [
      [-1000, -1000],
      [1000, -1000],
      [1000, 1000],
      [-1000, 1000],
    ])
      click(x, y)
    const [shape] = field.value
    const ys = shape.map((p) => p[1])
    const xs = shape.map((p) => p[0])
    expect(Math.min(...ys)).toBeLessThan(-0.03)
    expect(Math.max(...ys)).toBeGreaterThan(1.83)
    expect(Math.min(...xs)).toBeLessThan(-0.23)
    expect(Math.max(...xs)).toBeGreaterThan(0.23)
  })

  test('a field rebuilt mid-edit keeps the selection, so delete point still works', () => {
    const value: [number, number][][] = [
      [
        [-0.1, 1.5],
        [0.1, 1.5],
        [0.15, 0.8],
        [-0.15, 0.8],
      ],
    ]
    const first = of.outlineField3d({ ...box(), symmetry: false, value })
    first.layout!(300)
    // Select the second point by pressing it (its place on screen, read from
    // the drawn handle).
    const dots = [...first.el.querySelectorAll('circle')]
    const cx = Number(dots[1].getAttribute('cx'))
    const cy = Number(dots[1].getAttribute('cy'))
    first.handle!('down', cx, cy)
    first.handle!('up', cx, cy)
    // The panel rebuilds (a drape started): a new field, carrying on.
    const next = of.outlineField3d({
      ...box(),
      symmetry: false,
      value,
      editing: first.editing,
    })
    next.layout!(300)
    next.removeSelected()
    expect(next.value[0]).toEqual([value[0][0], value[0][2], value[0][3]])
  })

  test('undo takes back the points of a shape being clicked out, redo puts them back, across a rebuild', () => {
    let opens = 0
    const field = of.outlineField3d({
      ...box(),
      symmetry: false,
      handleOpen: () => opens++,
    })
    field.layout!(300)
    expect(field.canUndoPoint).toBe(false)
    for (const [x, y] of [
      [100, 60],
      [160, 60],
      [130, 120],
    ]) {
      field.handle!('down', x, y)
      field.handle!('up', x, y)
    }
    expect(opens).toBe(3)
    const placed = field.value[0]
    expect(placed.length).toBe(3)
    field.undoPoint()
    expect(field.value[0].length).toBe(2)
    expect(field.canRedoPoint).toBe(true)
    // Rebuilt (the buttons changed): the taken-back point is still there to redo.
    const next = of.outlineField3d({
      ...box(),
      symmetry: false,
      editing: field.editing,
    })
    next.layout!(300)
    next.undoPoint()
    next.undoPoint()
    // Its first point taken back: the shape is gone.
    expect(next.value).toEqual([])
    expect(next.canUndoPoint).toBe(false)
    next.redoPoint()
    next.redoPoint()
    next.redoPoint()
    expect(next.value).toEqual([placed])
    expect(next.canRedoPoint).toBe(false)
    // Placing a point drops what redo held.
    next.undoPoint()
    next.handle!('down', 150, 150)
    next.handle!('up', 150, 150)
    expect(next.canRedoPoint).toBe(false)
  })

  test('an outline lying past the field is drawn inside it', () => {
    // Above the body's crown (1.8 m) and wide of it, as one carried over
    // from a taller, broader body can be.
    const field = of.outlineField3d({
      ...box(),
      symmetry: false,
      value: [
        [
          [-0.1, 2.6],
          [0.1, 2.6],
          [0.9, 1],
          [-0.1, 1],
        ],
      ],
    })
    const height = field.layout!(300)
    const el = field.el as unknown as Element
    const bg = el.querySelector('rect')!
    const x0 = Number(bg.getAttribute('x'))
    const y0 = Number(bg.getAttribute('y'))
    const x1 = x0 + Number(bg.getAttribute('width'))
    const y1 = y0 + Number(bg.getAttribute('height'))
    // The points are drawn on the field...
    const dots = Array.from(el.querySelectorAll('circle'))
    expect(dots.length).toBe(4)
    for (const c of dots) {
      const cx = Number(c.getAttribute('cx'))
      const cy = Number(c.getAttribute('cy'))
      expect(cx).toBeGreaterThanOrEqual(x0)
      expect(cx).toBeLessThanOrEqual(x1)
      expect(cy).toBeGreaterThanOrEqual(y0)
      expect(cy).toBeLessThanOrEqual(y1)
    }
    expect(y1).toBeLessThan(height)
    // ...and the lines are clipped to it.
    const clip = el.querySelector('clipPath')!
    const outline = el.querySelector('path[fill-opacity="0.2"]')!
    expect(outline.closest('[clip-path]')!.getAttribute('clip-path')).toBe(
      `url(#${clip.getAttribute('id')})`
    )
    expect(clip.querySelector('rect')!.getAttribute('height')).toBe(
      bg.getAttribute('height')
    )
  })
})

describe('what it is, for a screen reader and an agent', () => {
  const tri: [number, number][] = [
    [0.05, 1.2],
    [0.15, 1.2],
    [0.1, 1.5],
  ]

  test('an editor named outline (or as told), its value the outlines', () => {
    const field = of.outlineField3d({ ...box(), value: [tri] })
    const s = field.semantics!()
    expect(s.role).toBe('editor')
    expect(s.name).toBe('outline')
    expect(s.value).toEqual([tri])
    expect(
      of.outlineField3d({ ...box(), label: 'sleeve' }).semantics!().name
    ).toBe('sleeve')
    // It says where the body is: the view reaches a little past a box 0.4 m
    // wide standing 1.8 m tall, and with symmetry on only one side is drawn.
    const frame = /^1 outline; x 0 to ([\d.]+), y (-?[\d.]+) to ([\d.]+)$/.exec(
      s.valueText ?? ''
    )!
    expect(Number(frame[1])).toBeGreaterThan(0.2)
    expect(Number(frame[1])).toBeLessThan(0.6)
    expect(Number(frame[2])).toBeLessThanOrEqual(0)
    expect(Number(frame[3])).toBeGreaterThanOrEqual(1.8)
    expect(
      of.outlineField3d({ ...box(), symmetry: false }).semantics!().valueText
    ).toMatch(/^0 outlines; x -0\.\d+ to /)
  })

  test('set replaces the outlines as one edit, on the drawn side', () => {
    const commits: unknown[] = []
    let opened = 0
    const field = of.outlineField3d({
      ...box(),
      handleCommit: (v) => commits.push(v),
      handleOpen: () => opened++,
    })
    field.layout!(300)
    // With symmetry on a shape is drawn on one side.
    field.semantics!().set!([
      [
        [-0.05, 1.2],
        [0.15, 1.2],
        [0.1, 1.5],
      ],
    ])
    expect(field.value).toEqual([tri])
    expect(commits).toEqual([field.value])
    expect(opened).toBe(1)
    // It is a closed shape to cut along, mirrored.
    expect(field.polygons.length).toBeGreaterThan(0)
  })

  test('anything that is not a list of whole shapes in the view is refused, and nothing changes', () => {
    const commits: unknown[] = []
    const field = of.outlineField3d({
      ...box(),
      value: [tri],
      handleCommit: (v) => commits.push(v),
    })
    const set = field.semantics!().set!
    set('circle')
    set([[tri[0], tri[1]]]) // two points are no shape
    set([[tri[0], tri[1], ['a', 1]]])
    set([tri[0]])
    // A point outside the view: a shape meant for some other frame.
    set([[tri[0], tri[1], [0.1, 99]]])
    set([[tri[0], tri[1], [5, 1.5]]])
    expect(field.value).toEqual([tri])
    expect(commits).toEqual([])
    // An empty list is a whole edit: every outline removed.
    set([])
    expect(field.value).toEqual([])
    expect(commits.length).toBe(1)
  })
})
