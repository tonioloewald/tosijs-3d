import { beforeEach, describe, expect, test } from 'bun:test'

/*
THE PERSON'S VIEW IN A HEADSET: the measured view turned out (or in) by a
number of degrees on each side, kept for the site, applied at once.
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

  test('defaults: 5° more at the sides, 10° less at the bottom, the top as measured', async () => {
    const { m, restore } = await load()
    try {
      expect(m.viewComfort()).toEqual({ sides: 5, top: 0, bottom: -10 })
      const v = m.comfortView(view(-40, 42, -48, 46))
      expect(deg(v.left)).toBeCloseTo(-45, 6)
      expect(deg(v.right)).toBeCloseTo(47, 6)
      expect(deg(v.bottom)).toBeCloseTo(-38, 6)
      expect(deg(v.top)).toBeCloseTo(46, 6)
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
      expect(heard).toEqual([{ sides: 5, top: 0, bottom: -15 }])
      expect(JSON.parse(store.get('tosijs-3d:view-comfort')!)).toEqual({
        sides: 8,
        top: 0,
        bottom: -15,
      })
    } finally {
      restore()
    }
    const again = await load()
    try {
      expect(again.m.viewComfort()).toEqual({ sides: 8, top: 0, bottom: -15 })
      again.m.resetViewComfort()
      expect(again.m.viewComfort()).toEqual({ sides: 5, top: 0, bottom: -10 })
      expect(store.has('tosijs-3d:view-comfort')).toBe(false)
    } finally {
      again.restore()
    }
  })

  test('a stored value that is wrong is read as the defaults, and out of range is clamped', async () => {
    store.set(
      'tosijs-3d:view-comfort',
      '{"sides":"wide","top":99,"bottom":null'
    )
    const { m, restore } = await load()
    try {
      expect(m.viewComfort()).toEqual({ sides: 5, top: 0, bottom: -10 })
      expect(
        m.readViewComfort({ sides: 'wide', top: 99, bottom: -1e9 })
      ).toEqual({
        sides: 5,
        top: 15,
        bottom: -25,
      })
    } finally {
      restore()
    }
  })

  test('no setting leaves a view nothing fits in', async () => {
    const { m, restore } = await load()
    try {
      const narrow = m.comfortView(view(-12, 12, -10, 10), {
        sides: -25,
        top: -25,
        bottom: -25,
      })
      expect(deg(narrow.right) - deg(narrow.left)).toBeCloseTo(10, 6)
      expect(deg(narrow.top) - deg(narrow.bottom)).toBeCloseTo(10, 6)
      const wide = m.comfortView(view(-80, 80, -80, 80), {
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

  test('works with no storage at all (a private window)', async () => {
    const before = g.localStorage
    delete g.localStorage
    try {
      const m = await import(`./view-comfort.ts?isolated=${Math.random()}`)
      expect(m.setViewComfort({ top: -5 })).toEqual({
        sides: 5,
        top: -5,
        bottom: -10,
      })
      expect(m.viewComfort().top).toBe(-5)
    } finally {
      g.localStorage = before
    }
  })
})
