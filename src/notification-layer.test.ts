import { beforeAll, describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'
import type { PostedNotification } from './notifications.js'

// The layer draws with tosijs's SVG elements, which need a DOM before import.
let layer: typeof import('./notification-layer.js')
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
  layer = await import('./notification-layer.js')
})

const note = (over: Partial<PostedNotification> = {}): PostedNotification => ({
  id: 1,
  message: 'Saved',
  type: 'info',
  posted: 0,
  ...over,
})

describe('a toast drawn', () => {
  test('it says its message, at the toast width', () => {
    const svg = layer.toastSvg(note())
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${layer.TOAST_WIDTH} 40`)
    expect(svg.textContent).toContain('Saved')
  })
  test('a long message wraps, and the toast is as tall as it needs', () => {
    const long = layer.toastSvg(
      note({
        message:
          'The ferry leaves from the north pier at dawn, and it does not wait for anybody.',
      })
    )
    const h = Number(long.getAttribute('height'))
    expect(h).toBeGreaterThan(40)
    expect(long.querySelectorAll('tspan').length).toBeGreaterThan(1)
  })
})

describe("a notification's look", () => {
  test('each type has a mark and a colour of its own', () => {
    const looks = (['info', 'success', 'log', 'warn', 'error'] as const).map(
      (type) => layer.notificationLook(note({ type }))
    )
    expect(new Set(looks.map((l) => l.color)).size).toBe(5)
    expect(new Set(looks.map((l) => l.icon)).size).toBe(5)
  })
  test('its own icon and colour win, if the icon exists', () => {
    expect(
      layer.notificationLook(note({ icon: 'trash', color: '#123456' }))
    ).toEqual({ icon: 'trash', color: '#123456' })
    expect(
      layer.notificationLook(note({ type: 'warn', icon: 'no-such-icon' })).icon
    ).toBe('warn')
  })
})
