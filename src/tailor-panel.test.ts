import { beforeAll, describe, expect, test } from 'bun:test'
import * as BABYLON from '@babylonjs/core'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/*
NOTHING DONE IN THE TAILOR IS LOST. It keeps a garment when its panel closes,
and what it kept was the cloth on show: a drape still settling, a garment
opened again before its file was written, a colour changed on one already
worn, each came back as it was before.
*/

const AI = join(
  import.meta.dir,
  '../../static-assets/assets/tonio/ai/african-american-female-10k.glb'
)

let win: any
beforeAll(async () => {
  const { Window } = await import('happy-dom')
  win = new Window() as any
  const g = globalThis as any
  g.window ??= win
  for (const k of Object.getOwnPropertyNames(win)) {
    try {
      g[k] ??= win[k]
    } catch {
      /* off-document getters */
    }
  }
  g.document ??= win.document
})

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const until = async (f: () => unknown, ms = 30000) => {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (f()) return
    await wait(20)
  }
  throw new Error('timed out')
}

/** One DOM's events throughout (see effect-tool-mount.test). */
async function withEvents(run: () => Promise<void>) {
  const g = globalThis as any
  const saved = { Event: g.Event, CustomEvent: g.CustomEvent }
  Object.assign(g, { Event: win.Event, CustomEvent: win.CustomEvent })
  try {
    await run()
  } finally {
    Object.assign(g, saved)
  }
}

describe('a panel rebuilt while something on it is dragged', () => {
  test('waits for the release, is built then, and stays where it was scrolled', async () => {
    await withEvents(async () => {
      const { b3dPanel } = await import('./b3d-panel.js')
      const { panel3d, slider3d, label3d } = await import('./widgets3d.js')
      let value = 0
      const rows = () =>
        panel3d(
          { width: 300, height: 200 },
          slider3d({
            label: 'size',
            value,
            min: 0,
            max: 1,
            handleChange: (v: number) => {
              value = v
            },
          }),
          ...Array.from({ length: 12 }, (_, i) => label3d({ text: `row ${i}` }))
        ) as any
      // What a scene does for its system panels.
      let released = () => {}
      const host = document.createElement('div') as any
      host._systemContentToClient = () => null
      host._whenReleased = (svg: any, run: () => void) => {
        if (!svg?.pressing) return run()
        released = run
      }
      const panel = b3dPanel({ icon: 'star' }) as any
      host.append(panel)
      const first = (panel.svg = rows())
      first.scrollTop = 12
      const track = first.querySelector('[data-w3d="slider"]')
      expect(track).not.toBeNull()
      // Press the slider wherever it answers, and drag it.
      let at = { x: 0, y: 0 }
      for (let y = 4; y < 60 && !first.pressing; y += 4) {
        at = { x: 60, y }
        first.handlePointer('down', at.x, at.y)
        if (!first.pressing || value === 0) first.handlePointer('up', at.x, y)
      }
      expect(first.pressing).toBe(true)
      let builds = 0
      panel.rebuild(() => (builds++, rows()))
      panel.rebuild(() => (builds++, rows()))
      expect(builds).toBe(0)
      expect(panel.svg).toBe(first)
      first.handlePointer('move', 200, at.y)
      const dragged = value
      first.handlePointer('up', 200, at.y)
      released()
      expect(builds).toBe(1)
      expect(panel.svg).not.toBe(first)
      expect(dragged).toBeGreaterThan(0.4)
      expect(value).toBe(dragged)
      expect(panel.svg.scrollTop).toBe(first.scrollTop)
      // Nothing pressed: at once. And null leaves it as it is.
      const now = panel.svg
      panel.rebuild(() => null)
      expect(panel.svg).toBe(now)
      panel.rebuild(rows)
      expect(panel.svg).not.toBe(now)
    })
  })

  test('an icon bar lights its buttons in place', async () => {
    const { iconBar3d } = await import('./widgets3d.js')
    const undo = { icon: 'rotateCcw', title: 'undo', dim: true }
    const bar = iconBar3d({ items: [undo] })
    bar.layout!(200)
    const cell = (bar.el as any).querySelector('[data-w3d-icon="rotateCcw"]')
    const dim = cell.innerHTML
    undo.dim = false
    bar.refresh()
    expect(cell.innerHTML).not.toBe(dim)
    undo.dim = true
    bar.refresh()
    expect(cell.innerHTML).toBe(dim)
  })
})

describe('the tailor keeps what was done', () => {
  test.skipIf(!existsSync(AI))(
    'closed while its cloth settles, opened again at once, recoloured, or left open',
    async () => {
      await withEvents(async () => {
        const { tailorPanel, NEW_GARMENT } = await import('./tailor-panel.js')
        const { buildBody } = await import('./rig-build.js')
        const { bodyFromMarkers } = await import('./rigged-body.js')
        const { glbRigTriangles } = await import('./glb-rig.js')
        const { readGarment } = await import('./garment-file.js')
        const { clothRecipe } = await import('./material-recipe.js')
        const { outlineLandmarks } = await import('./tailor-recipe.js')
        const engine = new BABYLON.NullEngine()
        const scene = new BABYLON.Scene(engine)
        const body = bodyFromMarkers(
          glbRigTriangles(new Uint8Array(readFileSync(AI)))
        )
        const built = buildBody(scene, 'body', body)
        const L = outlineLandmarks(body.rig)
        const waist = L.spine_01[1]
        const shoulder = L.neck_01?.[1] ?? waist + 0.35

        // The page: a scene's element, a character, its wardrobe.
        const el = document.createElement('div') as any
        el.scene = scene
        document.body.append(el)
        const files = new Map<string, Uint8Array>()
        const cloth: any = { look: 'as made', material: null }
        const settings: any = { source: 'mesh', top: 'none', hideSlot: '' }
        const garments = new Map<string, any>()
        const ch = {
          settings,
          garments,
          cloth: () => cloth,
          setCloth: (_: string, look: any) => Object.assign(cloth, look),
          set: (c: any) => Object.assign(settings, c),
          redress: () => {},
          forgetGarment: (n: string) => garments.delete(n),
          async addGarment(bytes: Uint8Array) {
            const content = readGarment(bytes)
            // Binding takes the character a moment.
            await wait(30)
            const m = content.meta!
            const g = { ...m, bytes, content }
            garments.set(m.name!, g)
            return g
          },
        }
        let draft: any = {
          cut: {
            shapes: [
              [
                [0, shoulder],
                [0.16, shoulder],
                [0.2, waist],
                [0, waist],
              ],
            ],
            thickness: 0.005,
            skirt: false,
            drape: true,
            mesh: 'coarse',
          },
          look: clothRecipe({ colour: '#3b5b8a', recolour: 1 }),
          name: 'tunic',
        }
        const tailor = tailorPanel(el, {
          character: () => ch,
          target: () => ({ body, built, source: 'mesh' }),
          slots: ['top', 'bottom'],
          choices: () => ['none', ...garments.keys()],
          worn: () => settings.top,
          wear: (_, name) => {
            settings.top = name
            const m = garments.get(name)?.look?.material
            if (m) cloth.material = m
          },
          madeOn: (source) => ({
            format: 'tosijs-garment',
            version: 1,
            source,
          }),
          store: {
            put: async (n, b) => void files.set(n, b),
            delete: async (n) => void files.delete(n),
            all: async () => [...files.values()],
          },
          draft: { get: () => draft, set: (d) => (draft = d) },
          helperBody: () => null,
          save: () => {},
        })
        const toggle = (open: boolean) =>
          tailor.panel.dispatchEvent(
            new CustomEvent('paneltoggle', { detail: { open } })
          )
        /** The hem dragged `down` (panel units) by its outer corner. */
        const dragHem = (down: number) => {
          const svg = (tailor.panel as any).svg
          const dot = [...svg.querySelectorAll('circle')].filter(
            (c: any) => c.parentNode.childNodes.length === 4
          )[2] as any
          let x = Number(dot.getAttribute('cx'))
          let y = Number(dot.getAttribute('cy'))
          for (let e = dot; e && e !== svg; e = e.parentNode) {
            const m = /translate\(\s*([-\d.e]+)[ ,]+([-\d.e]+)/.exec(
              e.getAttribute?.('transform') ?? ''
            )
            if (m) {
              x += +m[1]
              y += +m[2]
            }
          }
          svg.handlePointer('down', x, y)
          svg.handlePointer('move', x, y + down)
          svg.handlePointer('up', x, y + down)
        }
        const hem = (shapes: any) =>
          Math.min(...shapes.flat().map((p: any) => p[1]))
        const low = (g: any) => {
          const p = g.content.garment.positions
          let lo = Infinity
          for (let i = 1; i < p.length; i += 3) lo = Math.min(lo, p[i])
          return lo
        }

        // CLOSED BEFORE THE CLOTH HAS SETTLED AT ALL: kept once it has.
        toggle(true)
        await until(() => tailor.tool)
        expect(tailor.tool!.settling).toBe(true)
        toggle(false)
        await until(() => garments.has('tunic'))
        await until(() => settings.hideSlot === '')
        expect(settings.top).toBe('tunic')
        const first = low(garments.get('tunic'))

        // CLOSED JUST AFTER AN EDIT: the cloth is the new outline's.
        toggle(true)
        await until(() => tailor.tool && !tailor.tool.settling)
        expect(tailor.editing?.name).toBe('tunic')
        dragHem(40)
        const want = hem(tailor.tool!.state.cut.shapes)
        expect(tailor.tool!.settling).toBe(true)
        toggle(false)
        // OPENED AGAIN AT ONCE: on the garment as it is now, whoever asks
        // (a host does when the body is back).
        toggle(true)
        tailor.begin()
        await until(() => tailor.tool)
        expect(tailor.editing?.name).toBe('tunic')
        expect(hem(tailor.tool!.state.cut.shapes)).toBeCloseTo(want, 4)
        expect(low(garments.get('tunic'))).toBeLessThan(first - 0.05)

        // RECOLOURED IN THE CLOTHES PANEL: the tailor opens in that.
        toggle(false)
        await wait(100)
        cloth.material = clothRecipe({ colour: '#20a040', recolour: 1 })
        toggle(true)
        await until(() => tailor.tool && !tailor.tool.settling)
        expect(tailor.tool!.state.look).toEqual(cloth.material)

        // LEFT OPEN: an edit is in the store all the same.
        dragHem(-30)
        const later = hem(tailor.tool!.state.cut.shapes)
        await until(() => {
          const cut = readGarment(files.get('tunic')!).meta!.cut as any
          return Math.abs(hem(cut.shapes) - later) < 1e-4
        })
        expect(tailor.tool).not.toBeNull()

        // A garment that is worn takes the material it is kept with.
        cloth.material = clothRecipe({ colour: '#111111', recolour: 1 })
        toggle(false)
        await until(() => settings.hideSlot === '')
        expect((cloth.material as any).inputs.albedo).toBe('#20a040')
        expect(NEW_GARMENT in garments).toBe(false)
        scene.dispose()
        engine.dispose()
      })
    },
    60000
  )
})
