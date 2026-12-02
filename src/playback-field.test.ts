import { describe, test, expect, beforeAll, afterEach } from 'bun:test'
import { Window } from 'happy-dom'

// playback-field builds SVG through tosijs, so it needs a DOM before import.
let mod: typeof import('./playback-field.js')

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
  mod = await import('./playback-field.js')
})

const disposers: (() => void)[] = []
afterEach(() => disposers.splice(0).forEach((d) => d()))

/** A clip, the row over it, and where the trim handles are drawn. */
function row(trim = true) {
  const clip = {
    time: 1,
    duration: 4,
    playing: false,
    speed: 1,
    from: 1,
    to: 3,
  }
  const trims: [number, number][] = []
  const seeks: number[] = []
  const field = mod.playback3d({
    read: () => clip,
    handleSeek: (t) => seeks.push(t),
    ...(trim
      ? {
          handleTrim: (from: number, to: number) => {
            trims.push([from, to])
            clip.from = from
            clip.to = to
          },
        }
      : {}),
  })
  const h = field.layout(400)
  // The handles are the paths with a foot (`l6 6`, `l-6 6`).
  const handles = [...field.el.querySelectorAll('path')].filter((p) =>
    /l-?6 6/.test(p.getAttribute('d') ?? '')
  )
  // Each handle's post is at the start of its path: M x y.
  const post = (i: number) =>
    Number(/^M([\d.-]+)/.exec(handles[i].getAttribute('d') ?? '')![1]) +
    (i === 0 ? 1.5 : -1.5)
  // The scrub bar is the first segment moved along the row.
  const moved = [...field.el.children].find((c) =>
    /translate/.test(c.getAttribute('transform') ?? '')
  )!
  const scrubX = Number(
    /translate\(([\d.]+)/.exec(moved.getAttribute('transform')!)![1]
  )
  disposers.push(() => field.dispose?.())
  return { clip, field, h, handles, post, scrubX, trims, seeks }
}

describe('playback3d trim', () => {
  test('no handleTrim, no handles', () => {
    const { handles } = row(false)
    expect(handles.length).toBe(0)
  })

  test("the handles sit at the clip's trim, and dragging one reports seconds", () => {
    const { field, h, post, scrubX, trims, seeks } = row()
    const xIn = post(0)
    const xOut = post(1)
    expect(xOut).toBeGreaterThan(xIn)
    // 1 s and 3 s of 4: the out handle is three times as far along as the in.
    // Drag the in handle half way to the out handle.
    const y = h - 2
    field.handle!('down', scrubX + xIn, y)
    field.handle!('move', scrubX + (xIn + xOut) / 2, y)
    field.handle!('up', scrubX + (xIn + xOut) / 2, y)
    expect(trims.length).toBeGreaterThan(0)
    const [from, to] = trims[trims.length - 1]
    expect(from).toBeCloseTo(2, 1)
    expect(to).toBeCloseTo(3, 6)
    // The press took the handle, not the scrub bar.
    expect(seeks.length).toBe(0)
  })

  test('the in handle cannot pass the out handle', () => {
    const { field, h, post, scrubX, trims } = row()
    const y = h - 2
    field.handle!('down', scrubX + post(0), y)
    field.handle!('move', scrubX + post(1) + 60, y)
    field.handle!('up', scrubX + post(1) + 60, y)
    const [from, to] = trims[trims.length - 1]
    expect(from).toBeLessThan(to)
  })

  test('agents and screen readers get the trim as two named sliders', () => {
    const { field, trims } = row()
    const kids = field.semantics!().children!.map((c: any) => c.semantics())
    const start = kids.find((k: any) => k.name === 'trim start')
    const end = kids.find((k: any) => k.name === 'trim end')
    expect(start.value).toBeCloseTo(1, 6)
    expect(end.value).toBeCloseTo(3, 6)
    end.set(3.5)
    expect(trims[trims.length - 1][1]).toBeCloseTo(3.5, 6)
    // What is not a number leaves the trim alone.
    const n = trims.length
    end.set('x')
    end.set(NaN)
    start.set(undefined)
    expect(trims.length).toBe(n)
  })
})
