import * as BABYLON from '@babylonjs/core';
import { AbstractMesh } from './b3d-utils.js';
import { SvgTexture } from './svg-texture.js';
import type { B3d } from './tosi-b3d.js';
export declare class B3dSvgPlane extends AbstractMesh {
    static preferredTagName: string;
    static shadowStyleSpec: {
        ':host': {
            display: string;
        };
    };
    static initAttributes: {
        width: number;
        height: number;
        resolution: number;
        url: string;
        updateInterval: number;
        materialChannel: string;
        cameraRelative: boolean;
        /**
         * `'world'` places this panel at a real spot with clear line of sight and
         * lets it FOLLOW you — if it has been out of view for a couple of seconds
         * it eases to a fresh spot in front of you (see `dialog-placement.ts`).
         *
         * The right mode for a MODAL: depth is XR's window frame, so a dialog that
         * composites over the world paints in front and cannot be touched, while a
         * head-locked one chases your eyes and can never be looked away from.
         * Requires `cameraRelative` (it is a placement strategy, not a parenting
         * one). `'camera'` (default) keeps the existing behaviour.
         */
        placement: "camera" | "world";
        /**
         * When `cameraRelative` AND in a headset, parent to this XR reference frame
         * instead of the head camera. `'body'` (torso, damped yaw) keeps a panel in
         * front of you WITHOUT jittering on every head movement — right for a menu
         * you read, wrong for a HUD (leave it '' so a HUD stays head-locked). Flat,
         * or with no frame set, `cameraRelative` behaves exactly as before.
         */
        xrFrame: string;
        pointerEvents: "on" | "off";
        /**
         * Which layer it is drawn and picked in: `'world'` (default), or `'ui'` /
         * `'modal'`, over the world and given the pointer first (see frame-panel's
         * `layer`). A popup takes its opener's layer, so a popup from a ui panel is
         * ui too and can hang from it. Set at build time.
         */
        layer: "world" | "ui" | "modal";
        doubleSided: "on" | "off";
        /**
         * Corner radius in world units. `0` = a plain rectangle.
         *
         * Rounds the MESH, so the corners cost triangles instead of alpha. Pair it
         * with `transparent="off"` and the panel is opaque, which is the point: an
         * opaque mesh writes depth and is sorted by the z-buffer, where a
         * transparent one is re-sorted per frame by distance and flickers between
         * near-coplanar panels. See `rounded-rect`.
         */
        cornerRadius: number;
        /**
         * Whether the SVG's alpha drives the mesh's opacity. `'on'` (default,
         * unchanged) is what a panel with rounded corners drawn IN the SVG needs.
         * `'off'` makes the panel opaque — use it with `cornerRadius`.
         * `'depth'` blends AND writes depth: pixels with (almost) no alpha are
         * discarded, the rest blend and land in the z-buffer, so near-coplanar
         * panels are ordered by depth rather than re-sorted by distance, and a
         * translucent theme still shows through. What popups use.
         */
        transparent: "on" | "off" | "depth";
        x: number;
        y: number;
        z: number;
        rx: number;
        ry: number;
        rz: number;
        axes: boolean;
        /** Cast shadows onto the scene. Off by default — see `_meshName`. */
        castShadow: boolean;
        /**
         * Take the world's shading. Off by default, so a panel reads the same
         * whatever passes in front of the sun.
         *
         * Turn it on for UI that genuinely IS in the world — a cockpit instrument
         * surface lit by the same sun as the dashboard around it.
         */
        receiveShadows: boolean;
    };
    width: number;
    height: number;
    resolution: number;
    url: string;
    updateInterval: number;
    materialChannel: string;
    cameraRelative: boolean;
    placement: 'camera' | 'world';
    xrFrame: string;
    pointerEvents: 'on' | 'off';
    doubleSided: 'on' | 'off';
    cornerRadius: number;
    transparent: 'on' | 'off' | 'depth';
    /** True only while WE have parented the mesh to the camera — so the
     * cameraRelative sync never clears a parent somebody else set. */
    private _camParented;
    /** Set to a live SVG element for dynamic mode. */
    svgElement: SVGSVGElement | null;
    private _svgTexture;
    private _material;
    private _pointerObserver;
    private _pressing;
    /** The pointer that is pressing (each hand in a headset has its own). */
    private _pressId;
    /** The pointer is over the plane with nothing pressed (hover moves go to the SVG). */
    private _hovering;
    private _lastSvgX;
    private _lastSvgY;
    private _offPlaneUv;
    /**
     * WORLD-PLACED MODAL, with gaze recovery — the `placement="world"` strategy.
     *
     * The panel is NOT parented: it sits at a real point, so it occludes and is
     * occluded like anything else and stacks with other UI by ordinary depth.
     * It is placed where there is clear line of sight, faces the viewer, and if
     * you look away for a couple of seconds it eases to a fresh spot in front of
     * you — findability without the panel chasing your eyes.
     *
     * The rules live in `dialog-placement.ts` (pure, tested); this is the Babylon
     * plumbing: cast the candidate rays, move the mesh, aim it.
     */
    private _gaze;
    private _dialogObs;
    private _dialogTarget;
    private _offOrigin;
    private _installWorldDialog;
    /** Nominal camera-local Z (the author's `z`), before any occlusion pull-in. */
    private _nominalZ;
    private _depthObs;
    /**
     * Keep a camera-relative panel in FRONT of whatever is between you and it —
     * see the note at the call site. Apparent size is preserved by scaling with
     * the distance, so the panel reads identically whether it sits at its nominal
     * depth or has been pulled in to clear a hillside.
     */
    private _installDepthGuard;
    content: () => string;
    /**
     * The mesh name, which is how a panel opts into the world's lighting.
     *
     * **By default a panel neither casts nor receives.** Both fell out of
     * `register()` rather than from a decision: registering is the shadow-caster
     * contract AND makes `b3d-shadows` set `receiveShadows`, so a panel joined
     * the lighting merely by existing — throwing a hard-edged rectangle across
     * whatever it faced, and picking up shadows from scenery in front of it.
     *
     * Tonio's framing, which is the right one: *"by default the UI should live
     * outside the world."* A HUD or an inspector is something you look THROUGH
     * the world at. Shading it as though it were furniture makes it ambiguous
     * whether it is IN the scene — and worse, unreadable exactly when something
     * passes between it and the sun.
     *
     * Casting is also the worst case for the shadow map: a large flat quad which,
     * camera-relative, sits permanently inside `activeDistance` and never culls.
     *
     * The two are separate because the cases are. A **cockpit instrument
     * surface** genuinely is in the world and should receive — it is lit by the
     * same sun as the dashboard around it — while still not needing to cast. A
     * sign on a wall or a screen in a room wants both.
     */
    private _meshName;
    /** The scene it draws in: the owner's, or a panel layer over it. */
    private _drawScene;
    sceneReady(owner: B3d, mainScene: BABYLON.Scene): void;
    /**
     * Where a point of its SVG (viewBox units) is on screen, in client pixels:
     * null when it is not shown, or in a headset (there is no screen).
     */
    toClient(x: number, y: number): {
        x: number;
        y: number;
    } | null;
    sceneDispose(): void;
    render(): void;
    /** Get the SvgTexture instance for programmatic access. */
    get svgTexture(): SvgTexture | null;
    private _applyChannel;
    private _attachPointerObserver;
    private _dispatchSyntheticEvent;
}
export declare const b3dSvgPlane: import("tosijs").ElementCreator<B3dSvgPlane>;
/**
 * The common **dual-presentation wiring, packaged**: a plane textured from a
 * live `svg` plus a `sceneCreated` hook that sets up an orbit camera and routes
 * scene picks — mouse AND XR-controller — as uv → viewBox coords →
 * `target.handlePointer(kind, x, y)`.
 *
 * **One consistent gesture contract, every demo** (this used to be bespoke
 * per demo, so lessons didn't transfer):
 *
 * - A down on the plane that the UI **claims** (the `claim` predicate; default:
 *   every panel press) detaches the orbit camera — a press on UI is a gesture,
 *   not an orbit. Dragging the background always orbits.
 * - A claimed gesture's moves and release are collected on an invisible
 *   **catcher quad** via the event's **pick ray** — NOT the visual mesh and NOT
 *   `scene.pointerX/pointerY`. The visual mesh may move or rescale under the
 *   pointer (a resize grip!), and a gesture must never sample the thing it is
 *   changing; screen coordinates don't exist meaningfully for an XR controller
 *   ray, which is exactly why bespoke screen-coordinate code worked flat and
 *   died in the headset. Coordinates map through the plane's world matrix
 *   **captured at the down**, so the whole gesture shares one stable frame.
 * - A release off the plane still ends the gesture (`leave`) — the capture
 *   contract flat surfaces get free from `setPointerCapture`.
 *
 * ```js
 * const { plane, sceneCreated } = panelScene({ svg: svgEl, target: mySurface })
 * const scene = b3d({ sceneCreated }, b3dLight({ intensity: 1 }), plane)
 * ```
 *
 * The svg's viewBox is re-read per event, so an svg that resizes (hugging its
 * content) keeps mapping correctly.
 */
/** uv (Babylon, origin bottom-left) → viewBox coords (origin top-left). */
export declare function uvToViewBox(uv: {
    x: number;
    y: number;
}, vbW: number, vbH: number): {
    x: number;
    y: number;
};
/**
 * A point in the GESTURE-START plane frame (world point already transformed by
 * the frozen inverse world matrix) → viewBox coords. The plane is `planeW` ×
 * `planeH` world units centred on its origin; viewBox y grows downward.
 */
export declare function planeLocalToViewBox(local: {
    x: number;
    y: number;
}, planeW: number, planeH: number, vbW: number, vbH: number): {
    x: number;
    y: number;
};
/** One pointer event, reduced to what the gesture policy needs. */
export interface PanelGestureEvent {
    kind: 'down' | 'move' | 'up';
    /** The pick landed on the panel plane (with `x`/`y` in viewBox coords). */
    onPlane: boolean;
    x?: number;
    y?: number;
    /** While a gesture is ACTIVE: the ray∩catcher point in gesture-start viewBox
     * coords, or null if the ray missed the catcher entirely. */
    catcher?: {
        x: number;
        y: number;
    } | null;
    /** For a down on the plane: does the claim policy take it? */
    claims?: boolean;
}
export type PanelGestureAction = {
    do: 'route';
    kind: 'down' | 'move' | 'up' | 'leave';
    x: number;
    y: number;
} | {
    do: 'begin';
} | {
    do: 'end';
};
/**
 * The gesture policy, pure: `active` is the only state; the shell executes the
 * returned actions in order. Pinned behaviours (each burned us on device):
 * routed moves/ups ride the catcher (never the live mesh, never screen
 * coordinates); an up that missed the catcher still ends the gesture with
 * `leave`; an unclaimed press routes but never yields the camera; a move
 * off-plane with no gesture is a hover `leave`.
 */
export declare function panelGesture(active: boolean, ev: PanelGestureEvent): {
    active: boolean;
    actions: PanelGestureAction[];
};
export interface PanelSceneOptions {
    /** The live svg shown flat — the SAME element becomes the plane's texture. */
    svg: SVGSVGElement;
    /** Where events land: a `surface`, `box`, or anything with `handlePointer`. */
    target: {
        handlePointer: (kind: 'down' | 'move' | 'up' | 'leave', x: number, y: number) => void;
        /** If present (box/surface have it), the DEFAULT claim policy asks it. */
        interactiveAt?: (x: number, y: number) => boolean;
    };
    /**
     * Given viewBox coords of a down on the plane: does the UI claim the gesture
     * (camera yields, moves ride the catcher)? Default: ask the target's
     * `interactiveAt` — a press on a button/panel claims, a press on static
     * prose orbits — falling back to claim-everything for targets without it.
     * A resize grip passes its own hit-test here instead.
     */
    claim?: (x: number, y: number) => boolean;
    /** World width of the plane; height follows the svg's aspect. Default 2.4. */
    width?: number;
    /** Texture resolution. Default 640. */
    resolution?: number;
    /**
     * Ms between texture re-render checks (each is a clone + serialize, with the
     * rasterize skipped when nothing changed). Default 30 — interaction-crisp;
     * pass slower for panels that mostly sit still.
     */
    updateInterval?: number;
    /** Orbit camera placement overrides. */
    /**
     * The orbit camera. `minRadius` is as close as it zooms (default: half its
     * starting radius), so a wheel or a pinch cannot pass through the panel.
     */
    camera?: {
        alpha?: number;
        beta?: number;
        radius?: number;
        minRadius?: number;
    };
}
export declare function panelScene(opts: PanelSceneOptions): {
    plane: B3dSvgPlane;
    sceneCreated: (el: B3d) => void;
};
//# sourceMappingURL=b3d-svg-plane.d.ts.map