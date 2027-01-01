/*
THE TOASTS: each notification in flight, drawn where the scene is being looked
at. Flat it is a small plane pinned to the screen, a little above the middle,
that moves to the bell on the system bar; in a headset it is ahead, a little
above the eyeline, and rises to the bar up there. One drawing (`toastSvg`),
one flight (`notifications.ts`), two ways of placing it.

A toast takes no pointer: what can be done with a notification is on the
bar's list, which stays still.

The page for this is `notifications.ts`.
*/
import type * as BABYLON from '@babylonjs/core'
import { svgElements } from 'tosijs'
import {
  attachFramePanel,
  presentationSpec,
  type FramePanelSpec,
  type ScreenAnchor,
} from './frame-panel.js'
import { box, textBlock } from './box.js'
import { panelRim } from './panel-rim.js'
import { iconExists, iconGlyph } from './svg-icons.js'
import { w3dTheme } from './w3d-theme.js'
import type {
  NotificationCenter,
  NotificationType,
  PostedNotification,
} from './notifications.js'

/** A toast's width in its own units (a CSS pixel each, flat). */
export const TOAST_WIDTH = 300
const PAD = 10
const MARK = 20
/** Where a toast appears flat: this far down the view (the middle is 0.5). */
const REST_FLAT = 0.4
/** Where it appears in a headset: degrees above the eyeline. */
const REST_DEG = 6
/** Between two toasts in view, in a toast's units. */
const GAP = 8

const LOOKS: Record<NotificationType, { icon: string; color: string }> = {
  info: { icon: 'info', color: '#39c5ff' },
  success: { icon: 'checkCircle', color: '#5fd38d' },
  log: { icon: 'messageSquare', color: '#9aa0a6' },
  warn: { icon: 'warn', color: '#ffbe3c' },
  error: { icon: 'close', color: '#ff6b5e' },
  progress: { icon: 'info', color: '#39c5ff' },
}

/** A notification's mark and colour: its own, else its type's. */
export function notificationLook(note: PostedNotification): {
  icon: string
  color: string
} {
  const look = LOOKS[note.type] ?? LOOKS.info
  return {
    icon: note.icon != null && iconExists(note.icon) ? note.icon : look.icon,
    color: note.color ?? look.color,
  }
}

/** A notification as it is drawn in flight: its mark, then what it says. */
export function toastSvg(note: PostedNotification): SVGSVGElement {
  const { svg, g, rect } = svgElements
  const look = notificationLook(note)
  const words = box(
    { width: TOAST_WIDTH - PAD * 3 - MARK },
    textBlock(note.message, {
      font: { size: 15, family: w3dTheme.fontFamily },
      color: w3dTheme.text,
    })
  )
  const h = Math.max(MARK + PAD * 2, Math.ceil(words.contentHeight) + PAD * 2)
  return svg(
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 0 ${TOAST_WIDTH} ${h}`,
      width: TOAST_WIDTH,
      height: h,
    },
    rect({
      width: TOAST_WIDTH,
      height: h,
      rx: 12,
      fill: w3dTheme.panelBg,
    }),
    iconGlyph(look.icon, {
      color: look.color,
      size: MARK,
      x: PAD,
      y: (h - MARK) / 2,
    }),
    g(
      {
        transform: `translate(${PAD * 2 + MARK} ${
          (h - words.contentHeight) / 2
        })`,
      },
      words.el
    ),
    panelRim(TOAST_WIDTH, h, 12)
  ) as unknown as SVGSVGElement
}

export interface ToastHost {
  scene: BABYLON.Scene
  /** Flat: what a screen-pinned panel hangs on. Null in a headset, or before there is one. */
  flat: () => {
    frame: BABYLON.TransformNode
    camera: BABYLON.TargetCamera
  } | null
  /** In a headset: the frame the system bar is in, how far off it is and the size of one of its units (metres). */
  xr: () => {
    frame: BABYLON.TransformNode
    camera: BABYLON.TargetCamera
    distance: number
    unit: number
  } | null
  /** The bell on the flat bar, in CSS pixels from the canvas's top left. */
  flatTarget: () => { x: number; y: number } | null
  /** The bell on the headset's bar, in degrees. */
  xrTarget: () => { azimuthDeg: number; elevationDeg: number } | null
  /** One has risen into the bar. */
  handleArrive?: (note: PostedNotification) => void
}

export interface ToastLayer {
  /** Draw what is in flight at `now` (the centre's clock, seconds). */
  frame: (now: number) => void
  /** How many are drawn. */
  readonly shown: number
  /**
   * Where each is drawn now, for a test or a debug readout: flat, its middle
   * in CSS pixels from the canvas's top left; in a headset, degrees.
   */
  readonly placed: Array<{
    message: string
    rise: number
    scale: number
    x?: number
    y?: number
    azimuthDeg?: number
    elevationDeg?: number
  }>
  dispose: () => void
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Draws a notification centre's flights in a scene. */
export function toastLayer(
  center: NotificationCenter,
  host: ToastHost
): ToastLayer {
  interface Toast {
    note: PostedNotification
    height: number
    panel: ReturnType<typeof attachFramePanel>
    /** Flat: its screen anchor, moved in place. */
    anchor: ScreenAnchor | null
    /** How far up it had got when last drawn. */
    rise: number
    /** Where it was last put (see `placed`). */
    at: ToastLayer['placed'][number]
  }
  const toasts = new Map<number, Toast>()
  let mode: 'flat' | 'xr' | null = null
  const clear = () => {
    for (const t of toasts.values()) t.panel.dispose()
    toasts.clear()
  }
  const make = (
    note: PostedNotification,
    flat: ReturnType<ToastHost['flat']>,
    xr: ReturnType<ToastHost['xr']>
  ): Toast => {
    const svg = toastSvg(note)
    const height = svg.viewBox.baseVal.height
    if (xr != null)
      return {
        note,
        height,
        anchor: null,
        rise: 0,
        at: { message: note.message, rise: 0, scale: 1 },
        panel: attachFramePanel(host.scene, xr.camera, xr.frame, {
          frame: 'eye',
          anchor: {
            azimuthDeg: 0,
            elevationDeg: REST_DEG,
            distance: xr.distance,
          },
          reveal: 'always',
          layer: 'ui',
          stack: 'top',
          svg,
          width: TOAST_WIDTH * xr.unit,
          resolution: 512,
          focusable: false,
        }),
      }
    const anchor: ScreenAnchor = {
      left: 0,
      top: 0,
      anchorX: 0.5,
      anchorY: 0.5,
      height,
    }
    const spec: FramePanelSpec = {
      frame: 'face',
      anchor: { position: [0, 0, 1] },
      presence: 'both',
      reveal: 'always',
      layer: 'ui',
      svg,
      width: 0.1,
      resolution: 512,
      screenAnchor: anchor,
      stack: 'top',
      focusable: false,
    }
    return {
      note,
      height,
      anchor,
      rise: 0,
      at: { message: note.message, rise: 0, scale: 1 },
      panel: attachFramePanel(
        host.scene,
        flat!.camera,
        flat!.frame,
        presentationSpec(spec, true)
      ),
    }
  }
  return {
    frame(now) {
      const up = center.fly(now)
      const xr = host.xr()
      const flat = xr == null ? host.flat() : null
      const next = xr != null ? 'xr' : flat != null ? 'flat' : null
      // A session began or ended: what is in flight is drawn the other way.
      if (next !== mode) {
        clear()
        mode = next
      }
      const live = new Set<number>()
      if (mode != null)
        for (const f of up) {
          live.add(f.note.id)
          let t = toasts.get(f.note.id)
          if (t == null) {
            t = make(f.note, flat, xr)
            toasts.set(f.note.id, t)
          }
          const { rise, scale } = f.pose
          t.rise = rise
          if (xr != null) {
            const to = host.xrTarget() ?? { azimuthDeg: 0, elevationDeg: 20 }
            const step =
              (Math.atan2((t.height + GAP) * xr.unit, xr.distance) * 180) /
              Math.PI
            const azimuthDeg = mix(0, to.azimuthDeg, rise)
            const elevationDeg = mix(
              REST_DEG - f.slot * step,
              to.elevationDeg,
              rise
            )
            t.panel.setAnchor({ azimuthDeg, elevationDeg }, scale)
            t.at = {
              message: t.note.message,
              rise,
              scale,
              azimuthDeg,
              elevationDeg,
            }
          } else if (t.anchor != null) {
            const canvas = host.scene.getEngine().getRenderingCanvas()
            const W =
              canvas?.clientWidth || host.scene.getEngine().getRenderWidth()
            const H =
              canvas?.clientHeight || host.scene.getEngine().getRenderHeight()
            const to = host.flatTarget() ?? { x: W / 2, y: 30 }
            t.anchor.left = mix(W / 2, to.x, rise)
            t.anchor.top = mix(
              H * REST_FLAT + f.slot * (t.height + GAP),
              to.y,
              rise
            )
            t.anchor.height = t.height * scale
            t.at = {
              message: t.note.message,
              rise,
              scale,
              x: t.anchor.left as number,
              y: t.anchor.top as number,
            }
          }
          t.panel.update()
        }
      for (const [id, t] of toasts)
        if (!live.has(id)) {
          t.panel.dispose()
          toasts.delete(id)
          // Risen, not dismissed on the way.
          if (t.rise > 0.5) host.handleArrive?.(t.note)
        }
    },
    get shown() {
      return toasts.size
    },
    get placed() {
      return Array.from(toasts.values(), (t) => t.at)
    },
    dispose() {
      clear()
      mode = null
    },
  }
}
