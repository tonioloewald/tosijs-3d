import { beforeEach, describe, expect, test } from 'bun:test'

/*
THE PERSON'S VIEW IN A HEADSET: how much of a panel may leave the view before
it folds, and the measured view turned out (or in) by a number of degrees on
each side, kept for the site, applied at once.
*/

// A fresh copy of the module (its setting is module state) over a storage of
// our own, put back after.
const g = globalThis as { localStorage?: Storage }
const store = new Map<string, string>()
const fake = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
} as unknown as Storage

const load = async () => {
  const before = g.localStorage
  g.localStorage = fake
  const m = await import(`./view-comfort.ts?isolated=${Math.random()}`)
  return { m, restore: () => (g.localStorage = before) }
}

const DEG = Math.PI / 180
const deg = (t: number) => Math.atan(t) / DEG
const view = (l: number, r: number, b: number, t: number) => ({
  left: Math.tan(l * DEG),
  right: Math.tan(r * DEG),
  bottom: Math.tan(b * DEG),
  top: Math.tan(t * DEG),
})

describe('view-comfort', () => {
  beforeEach(() => store.clear())

  test('defaults: folds 70% out, 6° more at the sides, 18° less at the top, 10° less at the bottom', async () => {
    const { m, restore } = await load()
    try {
      expect(m.viewComfort()).toEqual({
        fold: 70,
        sides: 6,
        top: -18,
        bottom: -10,
      })
      const v = m.comfortView(view(-40, 42, -48, 46))
      expect(deg(v.left)).toBeCloseTo(-46, 6)
      expect(deg(v.right)).toBeCloseTo(48, 6)
      expect(deg(v.bottom)).toBeCloseTo(-38, 6)
      expect(deg(v.top)).toBeCloseTo(28, 6)
    } finally {
      restore()
    }
  })

  test('a change is kept for the site, told to listeners, and read back by a fresh page', async () => {
    const { m, restore } = await load()
    try {
      const heard: unknown[] = []
      const off = m.onViewComfort((c: unknown) => heard.push(c))
      m.setViewComfort({ bottom: -15 })
      off()
      m.setViewComfort({ sides: 8 })
      expect(heard).toEqual([{ fold: 70, sides: 6, top: -18, bottom: -15 }])
      // Only what the person changed is kept, so new defaults reach the rest.
      expect(JSON.parse(store.get('tosijs-3d:view-comfort/2')!)).toEqual({
        sides: 8,
        bottom: -15,
      })
    } finally {
      restore()
    }
    const again = await load()
    try {
      expect(again.m.viewComfort()).toEqual({
        fold: 70,
        sides: 8,
        top: -18,
        bottom: -15,
      })
      again.m.resetViewComfort()
      expect(again.m.viewComfort()).toEqual({
        fold: 70,
        sides: 6,
        top: -18,
        bottom: -10,
      })
      expect(store.has('tosijs-3d:view-comfort/2')).toBe(false)
    } finally {
      again.restore()
    }
  })

  test('a stored value that is wrong is read as the defaults, and out of range is clamped', async () => {
    store.set(
      'tosijs-3d:view-comfort/2',
      '{"sides":"wide","top":99,"bottom":null'
    )
    const { m, restore } = await load()
    try {
      expect(m.viewComfort()).toEqual({
        fold: 70,
        sides: 6,
        top: -18,
        bottom: -10,
      })
      expect(
        m.readViewComfort({ fold: 2, sides: 'wide', top: 99, bottom: -1e9 })
      ).toEqual({
        fold: 10,
        sides: 6,
        top: 15,
        bottom: -25,
      })
      expect(m.readViewComfort({ fold: 400 }).fold).toBe(90)
    } finally {
      restore()
    }
  })

  test('no setting leaves a view nothing fits in', async () => {
    const { m, restore } = await load()
    try {
      const narrow = m.comfortView(view(-12, 12, -10, 10), {
        fold: 70,
        sides: -25,
        top: -25,
        bottom: -25,
      })
      expect(deg(narrow.right) - deg(narrow.left)).toBeCloseTo(10, 6)
      expect(deg(narrow.top) - deg(narrow.bottom)).toBeCloseTo(10, 6)
      const wide = m.comfortView(view(-80, 80, -80, 80), {
        fold: 70,
        sides: 15,
        top: 15,
        bottom: 15,
      })
      for (const e of [wide.left, wide.right, wide.bottom, wide.top])
        expect(Math.abs(deg(e))).toBeLessThanOrEqual(85 + 1e-9)
    } finally {
      restore()
    }
  })

  test('a small window keeps a view on both sides of ahead (see-through glasses)', async () => {
    const { m, restore } = await load()
    try {
      // ±14.5°, and a window that reaches 17° up and 30° down.
      for (const v of [
        view(-14.5, 14.5, -14.5, 14.5),
        view(-14.5, 14.5, -30, 17),
      ]) {
        const c = m.comfortView(v)
        expect(deg(c.top)).toBeGreaterThan(0)
        expect(deg(c.bottom)).toBeLessThan(0)
        expect(deg(c.top) - deg(c.bottom)).toBeGreaterThanOrEqual(10 - 1e-9)
      }
      // A Quest 3's defaults are not limited by it.
      const q = m.comfortView(view(-40, 40, -55, 44))
      expect(deg(q.top)).toBeCloseTo(26, 6)
      expect(deg(q.bottom)).toBeCloseTo(-45, 6)
    } finally {
      restore()
    }
  })

  test('works with no storage at all (a private window)', async () => {
    const before = g.localStorage
    delete g.localStorage
    try {
      const m = await import(`./view-comfort.ts?isolated=${Math.random()}`)
      expect(m.setViewComfort({ top: -5 })).toEqual({
        fold: 70,
        sides: 6,
        top: -5,
        bottom: -10,
      })
      expect(m.viewComfort().top).toBe(-5)
    } finally {
      g.localStorage = before
    }
  })
})

describe('an edit (Headset view): shown at once, kept only when saved', () => {
  beforeEach(() => store.clear())
  const KEY = 'tosijs-3d:view-comfort/2'

  test('changes are shown and told at once but not kept; save keeps them', async () => {
    const { m, restore } = await load()
    try {
      m.setViewComfort({ sides: 4 })
      const heard: number[] = []
      m.onViewComfort((c: { top: number }) => heard.push(c.top))
      const edit = m.editViewComfort()
      edit.set({ top: -5 })
      expect(m.viewComfort()).toEqual({
        fold: 70,
        sides: 4,
        top: -5,
        bottom: -10,
      })
      expect(heard).toEqual([-5])
      expect(JSON.parse(store.get(KEY)!)).toEqual({ sides: 4 })
      edit.save()
      expect(JSON.parse(store.get(KEY)!)).toEqual({ sides: 4, top: -5 })
      // A fresh page reads what was saved.
      const again = await load()
      try {
        expect(again.m.viewComfort().top).toBe(-5)
      } finally {
        again.restore()
      }
    } finally {
      restore()
    }
  })

  test('cancel puts back what was kept, and tells listeners', async () => {
    const { m, restore } = await load()
    try {
      m.setViewComfort({ top: -12 })
      const edit = m.editViewComfort()
      edit.set({ top: 4, fold: 70 })
      const heard: number[] = []
      m.onViewComfort((c: { top: number }) => heard.push(c.top))
      edit.cancel()
      expect(m.viewComfort()).toEqual({
        fold: 70,
        sides: 6,
        top: -12,
        bottom: -10,
      })
      expect(heard).toEqual([-12])
      expect(JSON.parse(store.get(KEY)!)).toEqual({ top: -12 })
    } finally {
      restore()
    }
  })

  test('restore defaults is shown at once; saved, nothing is kept', async () => {
    const { m, restore } = await load()
    try {
      m.setViewComfort({ top: -2, sides: 6 })
      const edit = m.editViewComfort()
      edit.restoreDefaults()
      expect(m.viewComfort()).toEqual(m.DEFAULT_VIEW_COMFORT)
      expect(store.has(KEY)).toBe(true)
      edit.save()
      expect(store.has(KEY)).toBe(false)
      expect(m.viewComfort()).toEqual(m.DEFAULT_VIEW_COMFORT)
    } finally {
      restore()
    }
  })

  test('an ended edit does nothing, and a new edit cancels the old one', async () => {
    const { m, restore } = await load()
    try {
      const first = m.editViewComfort()
      first.set({ top: 8 })
      const second = m.editViewComfort()
      expect(m.viewComfort().top).toBe(-18)
      first.save()
      expect(store.has(KEY)).toBe(false)
      second.set({ bottom: -4 })
      second.save()
      second.cancel()
      expect(m.viewComfort().bottom).toBe(-4)
      expect(JSON.parse(store.get(KEY)!)).toEqual({ bottom: -4 })
    } finally {
      restore()
    }
  })
})

describe('a setting kept by an earlier build', () => {
  beforeEach(() => store.clear())

  test('under the old key, is ignored and removed (it held defaults as if chosen)', async () => {
    store.clear()
    store.set(
      'tosijs-3d:view-comfort',
      JSON.stringify({ sides: 5, top: 0, bottom: -10, fold: 70 })
    )
    const { m, restore } = await load()
    try {
      expect(m.viewComfort()).toEqual({
        fold: 70,
        sides: 6,
        top: -18,
        bottom: -10,
      })
      expect(store.has('tosijs-3d:view-comfort')).toBe(false)
    } finally {
      restore()
    }
  })

  test('numbers that are not numbers are dropped, from a change as from storage', async () => {
    const { m, restore } = await load()
    try {
      m.setViewComfort({ sides: NaN, top: Infinity, bottom: -Infinity })
      expect(m.viewComfort()).toEqual({
        fold: 70,
        sides: 6,
        top: -18,
        bottom: -10,
      })
      const measured = view(-44, 44, -45, 45)
      m.setViewComfort(m.dragViewEdge('left', { x: NaN, y: 0 }, measured))
      expect(m.viewComfort().sides).toBe(6)
    } finally {
      restore()
    }
  })
})

describe('dragging an edge of the view', () => {
  test('a point near an edge, alongside it, picks that edge', async () => {
    const { m, restore } = await load()
    try {
      const v = view(-40, 40, -30, 35)
      const at = (x: number, y: number) =>
        m.viewEdgeAt({ x: Math.tan(x * DEG), y: Math.tan(y * DEG) }, v)
      expect(at(-38, 0)).toBe('left')
      expect(at(42, 10)).toBe('right')
      expect(at(0, 33)).toBe('top')
      expect(at(5, -31)).toBe('bottom')
      // The middle, and far past the end of an edge, are nothing.
      expect(at(0, 0)).toBe(null)
      expect(at(-38, 60)).toBe(null)
    } finally {
      restore()
    }
  })

  test('puts the edge where it is dropped, in whole degrees past the measured view', async () => {
    const { m, restore } = await load()
    try {
      const measured = view(-44, 44, -45, 45)
      const p = (x: number, y: number) => ({
        x: Math.tan(x * DEG),
        y: Math.tan(y * DEG),
      })
      expect(m.dragViewEdge('left', p(-50.2, 0), measured)).toEqual({
        sides: 6,
      })
      expect(m.dragViewEdge('right', p(40, 0), measured)).toEqual({ sides: -4 })
      expect(m.dragViewEdge('top', p(0, 47), measured)).toEqual({ top: 2 })
      expect(m.dragViewEdge('bottom', p(0, -33), measured)).toEqual({
        bottom: -12,
      })
      // Clamped to the setting's range.
      expect(m.dragViewEdge('bottom', p(0, 10), measured)).toEqual({
        bottom: -25,
      })
    } finally {
      restore()
    }
  })
})

describe('the view things are placed in', () => {
  /*
  0.14.1 re-review R1: the lens cap reached the system bar but not the edge
  tabs or the layout, so a top set past the lens hid the bar and put its tab
  where no eye sees. Every setting, on a Quest 3's two measured eyes: the view
  stays inside what either eye draws, and a tab placed at its top edge too.
  */
  const quest = () => {
    const eye = (l: number, r: number) => view(l, r, -55, 44)
    return [eye(-54, 40), eye(-40, 54)]
  }

  test('for every edge setting, never past what either eye draws', async () => {
    const { m, restore } = await load()
    const { unionBounds, edgeTabSpot, fitTab } = await import('./edge-tab.ts')
    try {
      const eyes = quest()
      const u = unionBounds(eyes)
      const R = m.VIEW_COMFORT_RANGE
      for (let d = R.min; d <= R.max; d++)
        for (const key of ['sides', 'top', 'bottom'] as const) {
          const v = m.comfortViewOf(eyes, {
            ...m.DEFAULT_VIEW_COMFORT,
            [key]: d,
          })
          expect(v.left).toBeGreaterThanOrEqual(u.left - 1e-12)
          expect(v.right).toBeLessThanOrEqual(u.right + 1e-12)
          expect(v.bottom).toBeGreaterThanOrEqual(u.bottom - 1e-12)
          expect(v.top).toBeLessThanOrEqual(u.top + 1e-12)
          // A panel straight up, out of view: its tab is inside the lens.
          const above = {
            left: -0.2,
            right: 0.2,
            bottom: 3,
            top: 3.5,
            cx: 0,
            cy: 3.2,
            behind: false,
          }
          const hw = 0.06
          const hh = 0.0225
          const spot = edgeTabSpot(above, v, hw, hh)
          const at = fitTab(spot.x, spot.y, hw, hh, v)
          expect(at.y + hh).toBeLessThanOrEqual(u.top + 1e-9)
        }
    } finally {
      restore()
    }
  })
})
