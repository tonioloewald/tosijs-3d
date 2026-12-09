import { describe, test, expect, beforeAll } from 'bun:test'
import { Window } from 'happy-dom'

/*
A CLICK THAT REBUILDS ITS PANEL LEAVES NO TOOLTIP BEHIND.

The headset settings panel rebuilds when one of its header icons is pressed,
and the rebuild sends the old panel a 'leave'. The old panel then finished the
release by hovering the icon again, which reopened its tip on a panel that
would never hear from the pointer again: a tooltip stuck over the new panel.
*/

let w3d: typeof import('./widgets3d.js')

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
  w3d = await import('./widgets3d.js')
})

describe('a tip on a panel a click rebuilt', () => {
  test('is closed, and not reopened by the release', () => {
    let open = 0
    let panel: any = null
    const bar = w3d.iconBar3d({
      items: [
        {
          icon: 'maximize',
          title: 'Headset view',
          // What a rebuild does to the panel it replaces.
          handleClick: () => panel.handlePointer('leave', 0, 0),
        },
      ],
    })
    panel = w3d.panel3d(
      { width: 320, header: [bar] },
      w3d.label3d({ text: 'a row' })
    )
    // A presentation that shows tips on surfaces of their own (a headset).
    const host = Object.assign(
      () => {
        open++
        return { close: () => open-- }
      },
      { tips: true }
    )
    panel.addLayerHost(host)
    // Find the icon (the header's first cell), then press and release on it.
    let at = { x: 0, y: 0 }
    for (let i = 0; i < 64 && open === 0; i++) {
      at = { x: 10 + (i % 8) * 6, y: 10 + Math.floor(i / 8) * 6 }
      panel.handlePointer('move', at.x, at.y)
    }
    expect(open).toBe(1)
    panel.handlePointer('down', at.x, at.y)
    panel.handlePointer('up', at.x, at.y)
    expect(open).toBe(0)
  })
})
