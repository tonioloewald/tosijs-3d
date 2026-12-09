/*
The Babylon side of view-comfort (see view-comfort.ts for the page): the
Headset view editor. The view a person is happy to use is drawn as a box in
front of them, and they drag its edges to taste. Outside the box is dimmed;
the dashed lines are where the headset draws. A card in the middle has the
fold point, Restore defaults, Face this way, Cancel and Save.

The box is world-locked where the head was facing when it opened, and level,
so it holds still while an edge is dragged and its edges are where the view's
are when you look level (as the bar and the panel layout assume); turn your
head to reach an edge at the side and look level again to judge it. An edge
goes no further than either eye draws. Every
change shows at once (the edge tabs, the bar and the panel layout follow) and
is kept for the site only on Save; Cancel, or leaving the session, puts back
what was kept. Face this way turns the box, and the scene's headset UI (the
host's re-seat), to where the head faces now.
*/

import * as BABYLON from '@babylonjs/core'
import { svgElements } from 'tosijs'
import { SvgTexture } from './svg-texture.js'
import { markUiMesh } from './b3d-utils.js'
import { w3dTheme } from './w3d-theme.js'
import { panelRim } from './panel-rim.js'
import { claimPointer, excludeFromGlow } from './frame-panel.js'
import { eyeViews, headView } from './edge-tab-babylon.js'
import { unionBounds, type TangentBounds } from './edge-tab.js'
import {
  VIEW_FOLD_RANGE,
  comfortViewOf,
  dragViewEdge,
  editViewComfort,
  onViewComfort,
  viewComfort,
  viewEdgeAt,
  type ViewComfort,
  type ViewEdge,
} from './view-comfort.js'

export interface ViewComfortEditorOptions {
  /** The XR camera: where the head is and what it measures. */
  camera: BABYLON.Camera
  /** The scene the editor is drawn and pressed in (the UI panel layer). */
  drawScene: BABYLON.Scene
  /**
   * World units to a metre of the room: the session's `worldScalingFactor`.
   * In passthrough you are scaled to the scene, and a box one unit away was
   * drawn a few centimetres from the eyes.
   */
  scale?: number
  /** Save or Cancel was pressed (the editor has closed itself). */
  handleDone?: () => void
  /**
   * Face this way was pressed: take where the head faces as forward and lay
   * the headset UI out there (the host's re-seat). The box turns there too.
   */
  handleRecentre?: () => void
}

export interface ViewComfortEditor {
  dispose(): void
}

/** How far ahead the box is drawn, metres of the room. */
const DIST_M = 1
/** How far the dimmed field reaches from ahead, as a tangent (about 67°). */
const FIELD = 2.4
/** Drawn over the app's panels, under tips. */
const GROUP = 2
/** The card's drawing's size, and its width in tangents (its text the settings panel's size). */
const CARD_VB = { w: 300, h: 192 }
const CARD_W = 0.6 * (CARD_VB.w / 276)

type CardButton = 'less' | 'more' | 'defaults' | 'here' | 'cancel' | 'save'
const CARD_BUTTONS: Record<CardButton, { x: number; y: number; w: number }> = {
  less: { x: 136, y: 70, w: 34 },
  more: { x: 250, y: 70, w: 34 },
  defaults: { x: 16, y: 108, w: 130 },
  here: { x: 154, y: 108, w: 130 },
  cancel: { x: 16, y: 146, w: 130 },
  save: { x: 154, y: 146, w: 130 },
}
const BUTTON_H = 30
/** How near an edge a press takes it, degrees (its handle is inside it). */
const GRAB_DEG = 7

function cardSvg(
  comfort: ViewComfort,
  hover: CardButton | null
): SVGSVGElement {
  const { svg, rect, text, g } = svgElements
  const ink = w3dTheme.text
  const font = w3dTheme.fontFamily
  const root = svg({
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: `0 0 ${CARD_VB.w} ${CARD_VB.h}`,
    width: CARD_VB.w,
    height: CARD_VB.h,
  }) as unknown as SVGSVGElement
  const label = (
    x: number,
    y: number,
    s: string,
    size: number,
    o: Record<string, string | number> = {}
  ) =>
    text({ x, y, fill: ink, 'font-family': font, 'font-size': size, ...o }, s)
  const button = (id: CardButton, caption: string) => {
    const b = CARD_BUTTONS[id]
    return g(
      rect({
        x: b.x,
        y: b.y,
        width: b.w,
        height: BUTTON_H,
        rx: 8,
        ry: 8,
        fill: hover === id ? w3dTheme.buttonHover : w3dTheme.buttonBg,
      }),
      label(b.x + b.w / 2, b.y + 20, caption, caption.length > 12 ? 14 : 15, {
        'text-anchor': 'middle',
        'font-weight': id === 'save' ? 700 : 400,
      })
    )
  }
  root.append(
    rect({
      x: 0,
      y: 0,
      width: CARD_VB.w,
      height: CARD_VB.h,
      rx: 14,
      ry: 14,
      fill: w3dTheme.panelBg,
    }),
    panelRim(CARD_VB.w, CARD_VB.h, 14) as unknown as SVGElement,
    label(CARD_VB.w / 2, 28, 'Headset view', 17, {
      'text-anchor': 'middle',
      'font-weight': 700,
    }),
    label(CARD_VB.w / 2, 50, 'Drag an edge to where you see comfortably', 11, {
      'text-anchor': 'middle',
      fill: w3dTheme.muted,
    }),
    label(16, 91, 'Fold when', 15),
    button('less', '−'),
    label(210, 91, `${Math.round(comfort.fold)}% out`, 15, {
      'text-anchor': 'middle',
    }),
    button('more', '+'),
    button('defaults', 'Restore defaults'),
    button('here', 'Face this way'),
    button('cancel', 'Cancel'),
    button('save', 'Save')
  )
  return root
}

const signed = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)}°`

function handleSvg(edge: ViewEdge, comfort: ViewComfort, lit: boolean) {
  const { svg, rect, text } = svgElements
  const v = edge === 'left' || edge === 'right' ? comfort.sides : comfort[edge]
  const W = 96
  const H = 36
  const root = svg({
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
  }) as unknown as SVGSVGElement
  root.append(
    rect({
      x: 1,
      y: 1,
      width: W - 2,
      height: H - 2,
      rx: H / 2 - 1,
      ry: H / 2 - 1,
      fill: lit ? w3dTheme.accent : w3dTheme.panelBg,
      stroke: w3dTheme.accent,
      'stroke-width': 2,
    }),
    text(
      {
        x: W / 2,
        y: 24,
        fill: lit ? w3dTheme.panelBg : w3dTheme.text,
        'font-family': w3dTheme.fontFamily,
        'font-size': 17,
        'font-weight': 700,
        'text-anchor': 'middle',
      },
      signed(v)
    )
  )
  return root
}

/** A plane in the editor, drawn over the panels and never in a glow. */
function plane(
  name: string,
  scene: BABYLON.Scene,
  parent: BABYLON.TransformNode,
  colour: string,
  alpha: number
): BABYLON.Mesh {
  const m = BABYLON.MeshBuilder.CreatePlane(
    name,
    { size: 1, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  )
  const mat = new BABYLON.StandardMaterial(`${name}-mat`, scene)
  mat.disableLighting = true
  mat.emissiveColor = BABYLON.Color3.FromHexString(colour.slice(0, 7))
  mat.diffuseColor = BABYLON.Color3.Black()
  mat.alpha = alpha
  mat.backFaceCulling = false
  m.material = mat
  m.parent = parent
  m.renderingGroupId = GROUP
  m.isPickable = false
  markUiMesh(m)
  excludeFromGlow(scene, m)
  return m
}

/** A plane showing an SVG (the card, a handle's label). */
function picture(
  name: string,
  scene: BABYLON.Scene,
  parent: BABYLON.TransformNode,
  el: SVGSVGElement,
  resolution: number
) {
  const tex = new SvgTexture({
    scene,
    element: el,
    resolution,
    updateInterval: 100000,
    premultiplied: true,
  })
  const mat = new BABYLON.StandardMaterial(`${name}-mat`, scene)
  mat.backFaceCulling = false
  mat.emissiveTexture = tex.texture
  mat.opacityTexture = tex.texture
  mat.diffuseColor = BABYLON.Color3.Black()
  mat.disableLighting = true
  mat.alphaMode = BABYLON.Constants.ALPHA_SRC_DSTONEMINUSSRCALPHA
  const m = BABYLON.MeshBuilder.CreatePlane(
    name,
    { size: 1, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  )
  m.material = mat
  m.parent = parent
  m.renderingGroupId = GROUP
  m.isPickable = false
  markUiMesh(m)
  excludeFromGlow(scene, m)
  return {
    mesh: m,
    show(next: SVGSVGElement) {
      tex.setElement(next)
      tex.render()
    },
    dispose() {
      tex.dispose()
      mat.dispose()
      m.dispose()
    },
  }
}

/**
 * Open the Headset view editor ahead of the head. It stays until Save or
 * Cancel (or `dispose`, which cancels).
 */
export function openViewComfortEditor(
  options: ViewComfortEditorOptions
): ViewComfortEditor {
  const { camera: cam, drawScene: scene } = options
  const DIST = DIST_M * (options.scale ?? 1)
  // The headset's own view, measured once: the box's edges are set against it.
  const measured: TangentBounds = headView(cam, null) ?? {
    left: -1,
    right: 1,
    bottom: -1,
    top: 1,
  }
  // Each eye's view, and what either draws: an edge is never shown or set
  // past it, since nothing would be placed there.
  const eyes = eyeViews(cam)
  const reach = unionBounds(eyes.length > 0 ? eyes : [measured])
  const personView = (c: ViewComfort) =>
    comfortViewOf(eyes.length > 0 ? eyes : [measured], c)

  /*
  WORLD-LOCKED AND LEVEL: ahead the way the head faces now, but upright, as
  if looking level. The bar's height and the panel layout are worked out for
  a level gaze, and the box is opened while looking down at the settings
  panel: tilted with the head, its top edge sat that far below the bar.
  */
  const root = new BABYLON.TransformNode('view-comfort-editor', scene)
  const placeAhead = () => {
    cam.computeWorldMatrix()
    const look = cam.getDirection(
      cam.getScene().useRightHandedSystem
        ? new BABYLON.Vector3(0, 0, -1)
        : BABYLON.Axis.Z
    )
    const fwd = new BABYLON.Vector3(look.x, 0, look.z)
    if (fwd.lengthSquared() < 1e-6) fwd.set(0, 0, 1)
    fwd.normalize()
    const xAxis = BABYLON.Vector3.Cross(BABYLON.Axis.Y, fwd).normalize()
    const yAxis = BABYLON.Vector3.Cross(fwd, xAxis).normalize()
    root.position.copyFrom(cam.globalPosition)
    root.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(
      xAxis,
      yAxis,
      fwd
    )
  }
  placeAhead()
  // Shown at once, kept only on Save.
  const edit = editViewComfort()
  const toLocal = new BABYLON.Matrix()
  const local = new BABYLON.Vector3()
  // A world point as tangents of the box's frame.
  const tangentsOf = (p: BABYLON.Vector3) => {
    root.computeWorldMatrix(true).invertToRef(toLocal)
    BABYLON.Vector3.TransformCoordinatesToRef(p, toLocal, local)
    if (local.z <= 1e-3) return null
    return { x: local.x / local.z, y: local.y / local.z }
  }
  // Place a plane flat in the box at tangents (x, y), w by h tangents.
  const put = (m: BABYLON.Mesh, x: number, y: number, w: number, h: number) => {
    m.position.set(x * DIST, y * DIST, DIST)
    m.scaling.set(Math.max(1e-4, w * DIST), Math.max(1e-4, h * DIST), 1)
  }

  // What catches the pointer: the whole field, invisible.
  const field = plane('view-editor-field', scene, root, '#000000', 0.001)
  field.isPickable = true
  put(field, 0, 0, FIELD * 2, FIELD * 2)
  field.position.z = DIST * 1.002

  const veil = (['left', 'right', 'top', 'bottom'] as ViewEdge[]).map((e) => ({
    edge: e,
    mesh: plane(`view-editor-veil-${e}`, scene, root, '#000000', 0.45),
  }))
  const lines = (['left', 'right', 'top', 'bottom'] as ViewEdge[]).map((e) => ({
    edge: e,
    mesh: plane(`view-editor-edge-${e}`, scene, root, w3dTheme.accent, 1),
  }))
  // Where the headset draws: thin and dim, seen by turning the head.
  const lens = (['left', 'right', 'top', 'bottom'] as ViewEdge[]).map((e) => ({
    edge: e,
    mesh: plane(`view-editor-lens-${e}`, scene, root, w3dTheme.muted, 0.6),
  }))
  const handles = (['left', 'right', 'top', 'bottom'] as ViewEdge[]).map(
    (e) => ({
      edge: e,
      pic: picture(
        `view-editor-handle-${e}`,
        scene,
        root,
        handleSvg(e, viewComfort(), false),
        256
      ),
      shown: '',
    })
  )
  const card = picture(
    'view-editor-card',
    scene,
    root,
    cardSvg(viewComfort(), null),
    1024
  )
  put(card.mesh, 0, 0, CARD_W, CARD_W * (CARD_VB.h / CARD_VB.w))
  card.mesh.position.z = DIST * 0.995
  let cardShown = ''

  let hoverEdge: ViewEdge | null = null
  let dragEdge: ViewEdge | null = null
  let dragPointer = -1
  let hoverButton: CardButton | null = null
  let pressedButton: CardButton | null = null

  const LINE = 0.006 // tangents, about a third of a degree
  const layout = () => {
    const c = viewComfort()
    const v = personView(c)
    const midX = (v.left + v.right) / 2
    const midY = (v.bottom + v.top) / 2
    for (const { edge, mesh } of veil) {
      if (edge === 'left')
        put(mesh, (-FIELD + v.left) / 2, 0, v.left + FIELD, FIELD * 2)
      else if (edge === 'right')
        put(mesh, (v.right + FIELD) / 2, 0, FIELD - v.right, FIELD * 2)
      else if (edge === 'top')
        put(mesh, midX, (v.top + FIELD) / 2, v.right - v.left, FIELD - v.top)
      else
        put(
          mesh,
          midX,
          (-FIELD + v.bottom) / 2,
          v.right - v.left,
          v.bottom + FIELD
        )
    }
    for (const { edge, mesh } of lines) {
      const w = edge === dragEdge || edge === hoverEdge ? LINE * 2.5 : LINE
      if (edge === 'left' || edge === 'right')
        put(mesh, v[edge], midY, w, v.top - v.bottom)
      else put(mesh, midX, v[edge], v.right - v.left, w)
      ;(mesh.material as BABYLON.StandardMaterial).emissiveColor =
        BABYLON.Color3.FromHexString(
          (edge === dragEdge || edge === hoverEdge
            ? w3dTheme.text
            : w3dTheme.accent
          ).slice(0, 7)
        )
    }
    const m = measured
    for (const { edge, mesh } of lens) {
      if (edge === 'left' || edge === 'right')
        put(mesh, m[edge], (m.bottom + m.top) / 2, LINE * 0.6, m.top - m.bottom)
      else
        put(mesh, (m.left + m.right) / 2, m[edge], m.right - m.left, LINE * 0.6)
      mesh.position.z = DIST * 1.001
    }
    // Just inside its edge, so it shows when the edge is at the lens's.
    const hw = 0.11
    const hh = hw * (36 / 96)
    const IN = 0.012
    for (const h of handles) {
      const x =
        h.edge === 'left'
          ? v.left + hw / 2 + IN
          : h.edge === 'right'
          ? v.right - hw / 2 - IN
          : midX
      const y =
        h.edge === 'top'
          ? v.top - hh / 2 - IN
          : h.edge === 'bottom'
          ? v.bottom + hh / 2 + IN
          : midY
      put(h.pic.mesh, x, y, hw, hh)
      h.pic.mesh.position.z = DIST * 0.997
      const lit = h.edge === dragEdge || h.edge === hoverEdge
      const key = `${JSON.stringify(c)}|${lit}`
      if (key !== h.shown) {
        h.shown = key
        h.pic.show(handleSvg(h.edge, c, lit))
      }
    }
    const key = `${c.fold}|${hoverButton}`
    if (key !== cardShown) {
      cardShown = key
      card.show(cardSvg(c, hoverButton))
    }
  }
  layout()
  const offComfort = onViewComfort(() => layout())

  // The card's button under a point (tangents), if any.
  const buttonAt = (p: { x: number; y: number }): CardButton | null => {
    const ch = CARD_W * (CARD_VB.h / CARD_VB.w)
    const sx = (p.x / CARD_W + 0.5) * CARD_VB.w
    const sy = (0.5 - p.y / ch) * CARD_VB.h
    for (const [id, b] of Object.entries(CARD_BUTTONS))
      if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + BUTTON_H)
        return id as CardButton
    return null
  }
  const onCard = (p: { x: number; y: number }) =>
    Math.abs(p.x) <= CARD_W / 2 &&
    Math.abs(p.y) <= (CARD_W * (CARD_VB.h / CARD_VB.w)) / 2

  let closed = false
  /*
  FACE THIS WAY: the host's re-seat takes the head's yaw as forward on the
  next posed frame, which turns the world under the box. So the box follows
  the head for a few frames, then holds still again.
  */
  let follow = 0
  const camScene = cam.getScene()
  const following = camScene.onBeforeRenderObservable.add(() => {
    if (follow <= 0) return
    follow--
    placeAhead()
  })
  const press = (b: CardButton) => {
    const c = viewComfort()
    const step = 5
    if (b === 'less')
      edit.set({ fold: Math.max(VIEW_FOLD_RANGE.min, c.fold - step) })
    else if (b === 'more')
      edit.set({ fold: Math.min(VIEW_FOLD_RANGE.max, c.fold + step) })
    else if (b === 'defaults') edit.restoreDefaults()
    else if (b === 'here') {
      options.handleRecentre?.()
      placeAhead()
      follow = 12
    } else {
      if (b === 'save') edit.save()
      else edit.cancel()
      editor.dispose()
      options.handleDone?.()
    }
  }

  const { POINTERDOWN, POINTERUP, POINTERMOVE } = BABYLON.PointerEventTypes
  const pointer = scene.onPointerObservable.add((info) => {
    if (closed) return
    const pick = info.pickInfo
    const onField =
      pick?.hit === true && pick.pickedMesh === field && pick.pickedPoint
    const id = (info.event as PointerEvent | undefined)?.pointerId ?? 0
    const p = onField ? tangentsOf(pick!.pickedPoint!) : null
    if (info.type === POINTERMOVE) {
      if (dragEdge != null) {
        if (id !== dragPointer || p == null) return
        const inReach = {
          x: Math.min(reach.right, Math.max(reach.left, p.x)),
          y: Math.min(reach.top, Math.max(reach.bottom, p.y)),
        }
        const next = dragViewEdge(dragEdge, inReach, measured)
        const c = viewComfort() as unknown as Record<string, number>
        const [k, val] = Object.entries(next)[0]
        if (c[k] !== val) edit.set(next)
        return
      }
      const nextButton = p != null && onCard(p) ? buttonAt(p) : null
      const nextEdge =
        p != null && !onCard(p)
          ? viewEdgeAt(p, personView(viewComfort()), GRAB_DEG)
          : null
      if (nextButton !== hoverButton || nextEdge !== hoverEdge) {
        hoverButton = nextButton
        hoverEdge = nextEdge
        layout()
      }
    } else if (info.type === POINTERDOWN) {
      if (p == null) return
      claimPointer(info.event as unknown as Event)
      if (onCard(p)) {
        pressedButton = buttonAt(p)
        return
      }
      const edge = viewEdgeAt(p, personView(viewComfort()), GRAB_DEG)
      if (edge != null) {
        dragEdge = edge
        dragPointer = id
        layout()
      }
    } else if (info.type === POINTERUP) {
      if (dragEdge != null) {
        if (id !== dragPointer) return
        claimPointer(info.event as unknown as Event)
        dragEdge = null
        dragPointer = -1
        layout()
        return
      }
      if (p != null) claimPointer(info.event as unknown as Event)
      const b = pressedButton
      pressedButton = null
      if (b != null && p != null && onCard(p) && buttonAt(p) === b) press(b)
    }
  })

  const editor: ViewComfortEditor = {
    dispose() {
      if (closed) return
      closed = true
      // Closed without Save (the session ended): what was kept comes back.
      edit.cancel()
      camScene.onBeforeRenderObservable.remove(following)
      offComfort()
      scene.onPointerObservable.remove(pointer)
      for (const h of handles) h.pic.dispose()
      card.dispose()
      for (const x of [...veil, ...lines, ...lens]) {
        x.mesh.material?.dispose()
        x.mesh.dispose()
      }
      field.material?.dispose()
      field.dispose()
      root.dispose()
    },
  }
  return editor
}
