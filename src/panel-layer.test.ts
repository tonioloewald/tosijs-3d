import { describe, test, expect } from 'bun:test'
import {
  attachSceneLayer,
  layerHostable,
  showOverSurface,
  showTipSurface,
} from './panel-layer.js'

/*
The scene layer is what makes a popup from a panel-on-a-plane a real popup
rather than something cropped by the panel that opened it. It is duck-typed all
the way down — an `svg` that can register a host, an `owner` that can open a
popup — precisely so it can be driven with neither Babylon nor a DOM.
*/

/** The two objects `attachSceneLayer` actually touches. */
const rig = (opts: { canRegister?: boolean; canPopup?: boolean } = {}) => {
  const registered: Array<(...a: any[]) => unknown> = []
  const opened: Record<string, unknown>[] = []
  const svg: any = {
    viewBox: { baseVal: { width: 320, height: 620 } },
  }
  if (opts.canRegister !== false) {
    svg.addLayerHost = (fn: any) => {
      registered.push(fn)
      return () => {}
    }
  }
  const owner: any = {}
  if (opts.canPopup !== false) {
    owner.openPopup = (o: Record<string, unknown>) => {
      opened.push(o)
      return { close: () => {} }
    }
  }
  return { svg, owner, registered, opened }
}

const attach = (r: ReturnType<typeof rig>) =>
  attachSceneLayer({
    svg: r.svg,
    owner: r.owner,
    openerMesh: { name: 'panel' },
    planeW: 1,
    planeH: 1.94,
  })

describe('attachSceneLayer', () => {
  test('registers exactly one host', () => {
    const r = rig()
    expect(attach(r)).toBe(true)
    expect(r.registered).toHaveLength(1)
  })

  test('marks it as CHROME-DRAWING, which is what reserves the band', () => {
    /*
    `popup-surface` draws move and close glyphs into the top of whatever SVG it
    is handed, so a sheet mounted by this host must keep a band clear for them.
    A DOM layer draws none and marks nothing, which is what lets a flat-only
    panel skip the band and not carry an empty strip above every menu.

    Asserted HERE rather than only through the panel, because a test that sets
    the flag on a fake host proves what the flag buys and nothing about whether
    this function sets it — and that gap is real: removing the marking left the
    panel-side tests green.
    */
    const r = rig()
    attach(r)
    expect(
      (r.registered[0] as unknown as { drawsChrome?: boolean }).drawsChrome
    ).toBe(true)
  })

  test('a registered host opens a popup, owned by the panel', () => {
    const r = rig()
    attach(r)
    const handle = r.registered[0](
      { getAttribute: () => '360', viewBox: { baseVal: {} } },
      { anchor: { x: 0, y: 0, width: 320, height: 40 } }
    ) as { close: () => void }
    expect(r.opened).toHaveLength(1)
    expect(r.opened[0].opener).toEqual({ name: 'panel' })
    expect(typeof handle.close).toBe('function')
  })

  test('passes handleClosed through, so one face closing closes them all', () => {
    const r = rig()
    attach(r)
    const seen = () => {}
    r.registered[0](
      { getAttribute: () => '360', viewBox: { baseVal: {} } },
      { anchor: { x: 0, y: 0, width: 320, height: 40 }, handleClosed: seen }
    )
    expect(r.opened[0].handleClosed).toBe(seen)
  })

  test("a popup is drawn at the PANEL's scale, not the panel's width", () => {
    /*
    It took `width * 0.95` whatever it contained — right for a keyboard, which
    is about as wide as a panel, and grotesque for a small select menu, which
    came out at twice the text size of the thing that opened it. Tonio: "The
    popup in VR is a completely different scale."

    The rule is that one viewBox unit is the same physical size on the panel and
    on its popup, so a menu reads as part of the same UI.
    */
    const r = rig() // panel viewBox is 320 wide, plane is 1 world unit
    attach(r)
    const open = (popWidth: number) => {
      r.opened.length = 0
      r.registered[0](
        {
          getAttribute: (n: string) =>
            n === 'width' ? String(popWidth) : '180',
          viewBox: { baseVal: {} },
        },
        { anchor: { x: 0, y: 0, width: 320, height: 40 } }
      )
      return r.opened[0].width as number
    }
    // A 160-unit menu on a 320-unit panel is half the panel's width.
    expect(open(160)).toBeCloseTo(0.5, 6)
    // A 360-unit keyboard is WIDER than the panel, so it is capped rather than
    // allowed to dwarf what opened it.
    expect(open(360)).toBeCloseTo(0.95, 6)
  })

  test('is a NO-OP, not a throw, when it cannot attach', () => {
    // So a caller can wire it unconditionally — which is the point of returning
    // a boolean rather than making every call site test the preconditions.
    expect(attach(rig({ canPopup: false }))).toBe(false)
  })

  test('an SVG that is not a panel3d is given a host list', () => {
    const r = rig({ canRegister: false })
    expect(attach(r)).toBe(true)
    expect(r.svg.__layerHosts).toHaveLength(1)
  })
})

describe('a panel that has grown since it was built', () => {
  /*
  A frame panel grows by STRETCHING its plane: the built height spans the whole
  viewBox, however tall that is now. The Clothes tab, opened from a shorter
  one, drew a material's popup at half size and below its swatch, because the
  popup was measured against the plane's first height.
  */
  const grown = (nowH: number) => {
    const r = rig()
    r.svg.viewBox.baseVal = { width: 320, height: nowH }
    r.svg.__layerHosts = r.registered
    attachSceneLayer({
      svg: r.svg,
      owner: r.owner,
      openerMesh: { name: 'panel' },
      planeW: 0.32,
      planeH: 0.2, // built at 320 × 200
      screenRoom: () => ({ top: -70, bottom: 640 }),
    })
    return r
  }
  const sheet = (w: number, h: number): any => ({
    getAttribute: (k: string) => String(k === 'width' ? w : h),
    viewBox: { baseVal: { width: w, height: h } },
  })
  /** The top and bottom of what opened, in the panel's units now. */
  const span = (o: any, w: number, h: number, nowH: number) => {
    const scale = o.width / (0.32 * (w / 320))
    const middle = (0.5 - o.offset.y / 0.2) * nowH
    return {
      scale,
      top: middle - (h * scale) / 2,
      bottom: middle + (h * scale) / 2,
    }
  }

  test('its popup keeps its size and hangs from its field', () => {
    for (const nowH of [200, 540]) {
      const r = grown(nowH)
      r.registered[0](sheet(240, 270), {
        anchor: { x: 200, y: 100, width: 60, height: 30 },
      })
      const at = span(r.opened[0], 240, 270, nowH)
      expect(at.scale).toBeCloseTo(1, 6)
      expect(at.top).toBeCloseTo(130, 6)
    }
  })

  test('its tip sits just under what it names', () => {
    for (const nowH of [200, 540]) {
      const r = grown(nowH)
      showTipSurface(r.svg, sheet(80, 21), {
        x: 100,
        y: 100,
        width: 30,
        height: 30,
      })
      const at = span(r.opened[0], 80, 21, nowH)
      expect(at.top).toBeCloseTo(133, 6)
      expect(at.bottom).toBeCloseTo(154, 6)
    }
  })

  test("a popup's own tip knows it is on a screen, as its panel does", () => {
    const depth = (onScreen: boolean): number => {
      const r = rig()
      const inner: any = { ...sheet(240, 270), __layerHosts: [] }
      inner.addLayerHost = (fn: any) => {
        inner.__layerHosts.push(fn)
        return () => {}
      }
      r.owner.openPopup = (o: any) => {
        r.opened.push(o)
        return { close: () => {}, plane: { mesh: { name: 'popup' } } }
      }
      r.owner.screenRoomOn = () => ({ left: -1, top: -1, right: 2, bottom: 2 })
      attachSceneLayer({
        svg: r.svg,
        owner: r.owner,
        openerMesh: { name: 'panel' },
        planeW: 0.32,
        planeH: 0.62,
        screenRoom: onScreen ? () => ({ top: -70, bottom: 640 }) : undefined,
      })
      r.registered[0](inner, { anchor: { x: 0, y: 0, width: 9, height: 9 } })
      showTipSurface(inner, sheet(80, 21), { x: 9, y: 9, width: 9, height: 9 })
      return (r.opened[1].offset as { z: number }).z
    }
    // Flat, nearer the eye is parallax: a tip a hand's breadth out was drawn
    // off to one side of its button.
    expect(depth(true)).toBeCloseTo(-0.02, 6)
    // In a headset there is no screen, and depth is what it looks like.
    expect(depth(false)).toBeCloseTo(-0.1, 6)
  })
})

describe('showTipSurface', () => {
  test('a tip opens on its own surface, unpickable, beside its anchor', () => {
    const r = rig()
    attach(r)
    r.svg.__layerHosts = r.registered
    const sheet: any = {
      getAttribute: (k: string) => (k === 'width' ? '100' : '40'),
    }
    const tip = showTipSurface(
      r.svg,
      sheet,
      { x: 10, y: 20, width: 50, height: 30 },
      'right'
    )
    expect(tip).not.toBeNull()
    expect(r.opened).toHaveLength(1)
    expect(r.opened[0].tip).toBe(true)
    expect(r.opened[0].svg).toBe(sheet)
    // Right of the anchor: its left edge at 10 + 50 + 8 of the panel's 320.
    const off = r.opened[0].offset as { x: number }
    expect(off.x).toBeCloseTo(((68 + 50) / 320 - 0.5) * 1)
  })

  test('null when no presentation holds tips (draw it in the panel)', () => {
    const svg: any = {}
    layerHostable(svg)
    svg.addLayerHost(() => ({ close: () => {} }))
    expect(
      showTipSurface(svg, {} as any, { x: 0, y: 0, width: 1, height: 1 })
    ).toBeNull()
  })
})

describe('layers that outlive their panel, and drawings on several surfaces', () => {
  test('a layer whose panel plane is disposed takes itself off and opens nothing', () => {
    const hosts: any[] = []
    const svg: any = {
      viewBox: { baseVal: { width: 320, height: 620 } },
      addLayerHost: (fn: any) => {
        hosts.push(fn)
        return () => hosts.splice(hosts.indexOf(fn), 1)
      },
    }
    const opened: unknown[] = []
    let disposed = false
    attachSceneLayer({
      svg,
      owner: { openPopup: (o: any) => (opened.push(o), { close: () => {} }) },
      openerMesh: { isDisposed: () => disposed },
      planeW: 1,
      planeH: 1.94,
    })
    disposed = true
    const sheet: any = {
      getAttribute: () => '100',
      viewBox: { baseVal: { width: 100, height: 100 } },
    }
    hosts[0](sheet, { anchor: { x: 0, y: 0, width: 10, height: 10 } })
    expect(opened).toHaveLength(0)
    expect(hosts).toHaveLength(0)
  })

  test('one drawing on two surfaces: the first to close closes both, and the owner hears once', () => {
    const closes: string[] = []
    const mk = (name: string) => {
      const h: any = (_s: unknown, c: any) => {
        h.closed = c.over.handleClosed
        return { close: () => closes.push(name) }
      }
      h.over = true
      return h
    }
    const a = mk('a')
    const b = mk('b')
    const root: any = { __layerHosts: [a, b] }
    let heard = 0
    showOverSurface(
      root,
      {} as any,
      { x: 0, y: 0, width: 1, height: 1 },
      {
        handleClosed: () => heard++,
      }
    )
    a.closed() // copy a closed on its own (a press counted as outside it)
    expect(closes.sort()).toEqual(['a', 'b'])
    expect(heard).toBe(1)
  })
})
