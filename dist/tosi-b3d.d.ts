import { Component } from 'tosijs';
import * as BABYLON from '@babylonjs/core';
import * as GUI from '@babylonjs/gui';
import '@babylonjs/loaders';
import type { VirtualGamepad } from './virtual-gamepad.js';
import { type DpadAction, type DpadDirection, type HoldAction, type MeshHoldAction, type RadialHold, type RadialMenuOptions } from './radial-host.js';
import { type RumbleEffect, type RumbleName } from './rumble.js';
import { type Widget3d, type IconBarItem } from './widgets3d.js';
import { type AgentExposure, type B3dAgentTool } from './b3d-agent.js';
import { type ControlNode } from './widget-semantics.js';
import type { Medium } from './medium.js';
import { type Makers } from './make-mesh.js';
import { screenRoomOn, type PopupSurface, type PopupSurfaceOptions } from './popup-surface.js';
import { type Wind } from './wind.js';
import { type WeatherCell, type WeatherSample } from './weather.js';
import { CombatWorld } from './destroyable.js';
import { XrFrames } from './xr-frames.js';
import { type FramePanelSpec } from './frame-panel.js';
import { type RoomPin } from './room-anchor.js';
import { type FogState, type FogLayer } from './atmosphere.js';
import { type QualitySetting } from './b3d-quality.js';
import { type SsaoSetting } from './b3d-ssao.js';
import { type SweepRow } from './cost-sweep.js';
import { type AmbientEffect } from './ambient-budget.js';
export declare const showB3dStats: (on?: boolean) => void;
/**
 * A contributor to the Perf Stats panel (see `B3d.addDebugSource`). The panel is
 * dual-presence — flat overlay AND in-headset — which is the whole point: there's no
 * console in VR, and VR is where the frame budget is tightest.
 */
export type DebugPanelSource = {
    /** Short header, e.g. `'terrain'`. */
    name: string;
    /** Called on every refresh — return LIVE values, not a snapshot. */
    lines: () => string[];
    /** Rendered as buttons. This is how you toggle a profiler on from inside a headset. */
    actions?: Array<{
        label: string | (() => string);
        handleClick?: () => void;
    }>;
    /** Icon for this source's toggle in the panel's debug icon-bar (an `iconGlyph`
     * name — see [[svg-icons]]). Defaults to `'bug'`. */
    icon?: string;
    /**
     * Has this source nothing to report right now?
     *
     * Its icon is DIMMED when true, so the bar says "nothing here" without being
     * pressed. Tonio: "The errors popup should be dimmed unless it has errors to
     * report." A diagnostic you must open to discover is empty costs something
     * every time you check it — and in a headset, where that bar is the only
     * console there is, you check constantly.
     *
     * Absent means "always lit", which is right for a readout that is always
     * saying something: the crowd's figure count, the perf stats.
     */
    quiet?: () => boolean;
};
/**
 * The per-frame package handed to update callbacks and published on the scene.
 *
 * One object rather than a growing argument list, so adding a field later is
 * additive for every consumer instead of a signature change.
 */
export interface FrameInfo {
    /** SIM seconds since the last frame — scaled by `timeScale`, 0 when paused.
     * This is the one to integrate motion with. */
    dt: number;
    /** WALL-CLOCK seconds since the last frame. Ignores `timeScale` and pause —
     * for UI animation, spinners, anything that must not slow with the world. */
    realDt: number;
    /** Sim seconds since the scene started. Does not advance while paused. */
    elapsed: number;
    /** Wall-clock seconds since the scene started. Always advances. */
    realElapsed: number;
    /** Current `timeScale`. */
    scale: number;
    /** Is the world stopped (paused or frozen)? `dt` is 0 when true. */
    paused: boolean;
    /** Frames rendered since the scene started. */
    frame: number;
}
export type SceneAdditionHandler = (additions: SceneAdditions) => void;
export type SceneAdditions = {
    meshes?: BABYLON.AbstractMesh[];
    lights?: BABYLON.Light[];
};
/** Radar alignment — matches the HUD's `TraceKind` so a blip's faction maps
 * straight to a radar-trace colour/template. Extend freely; these are the seed. */
export type RadarFaction = 'friendly' | 'neutral' | 'hostile' | 'waypoint';
/** Anything detectable on radar — a target, the player's own missile, a waypoint.
 * A radar platform (e.g. the aircraft HUD) enumerates `B3d.radarBlips`, gates each
 * by its `radarProfile` against the platform's range, and plots the survivors. */
export interface RadarBlip {
    /** Detectability multiplier: 1 = detectable at the platform's nominal range,
     * 2 = out to 2× range, 0.05 = very stealthy; NEGATIVE = always detectable
     * regardless of range (e.g. waypoints). */
    radarProfile: number;
    faction: RadarFaction;
    /** Current world position (floating-origin-corrected), or null if not yet placed
     * (mesh still loading, etc.) — the platform skips a null. */
    radarPosition(): {
        x: number;
        y: number;
        z: number;
    } | null;
    /** The mesh a homing weapon should chase when this blip is locked, or null (a
     * positional-only blip like a waypoint — a missile fired at it goes ballistic). */
    radarMesh(): BABYLON.AbstractMesh | null;
}
type B3dCallback = ((element: B3d, BABYLON: typeof import('@babylonjs/core')) => void) | ((element: B3d, BABYLON: typeof import('@babylonjs/core')) => Promise<void>);
/** A registered fog contributor: underwater, cloud, space… (see atmosphere.ts). */
type FogContributor = () => FogLayer | null;
export declare class B3d extends Component {
    static preferredTagName: string;
    static initAttributes: {
        glowLayerIntensity: number;
        clearColor: string;
        flatUi: "scene" | "dom";
        frameRate: number;
        minElevation: number;
        maxElevation: number;
        minDistance: number;
        maxDistance: number;
        noXr: boolean;
        xrGrid: "on" | "off" | "auto";
        xrReticle: "on" | "off";
        scenePanelOpen: boolean;
        panelTitle: string;
        panelIcon: string;
        /** How collapsible sections present: 'fold' (headers you open and close,
         * one open at a time), 'folds' (several open) or 'tabs' (file tabs). */
        panelSections: "fold" | "folds" | "tabs";
        /** The Pause button on the settings panel's icon bar: 'off' leaves it
         * out (a tool page whose own play and pause would be confused with it). */
        panelPause: "on" | "off";
        /** What an agent may do with this scene (see [agents](/b3d-agent/)):
         * '' follows the page (`enableSceneAgents`, closed by default), 'read'
         * offers the read tools, 'on' everything, 'off' nothing. */
        agent: "" | "off" | "read" | "on";
        gamepadScale: number;
        /** `'off'` stops the glass gamepad fading when a mouse/keyboard/pad is
         * used (see b3d-gamepad's `fade`). */
        gamepadFade: "on" | "off";
        quality: QualitySetting;
        ssao: SsaoSetting;
        /** How hard `rumble()` buzzes: 0 off, 1 as the effect says. */
        rumbleStrength: number;
        ssaoStrength: number;
        ssaoRadius: number;
        ssaoMethod: "screen" | "projected";
        ssaoRate: number;
        xrRenderScale: number;
        xrFoveation: number;
        xrMultiview: "on" | "off";
        xrAnchors: "on" | "off";
        xrPassthrough: "on" | "off" | "offer";
        groundDetail: "auto" | "full" | "lite";
        pixelRatio: number;
        stats: boolean;
        /** `'on'`: pause automatically when the tab/window goes to the background. */
        pauseWhenHidden: "on" | "off";
        /** Come up paused, showing the pause panel — the "press Start" shape. */
        startPaused: boolean;
        /**
         * Freeze the clock while the **re-seat** dialog is up (`'on'` default).
         *
         * Re-seating is a comfort action, and being shot while you do it is unfair.
         * But freezing is a decision only a LOCAL world can make — a networked one
         * cannot stop the other players — so set `'off'` for multiplayer and the
         * dialog still gates YOUR input, which is the half that always works.
         *
         * A string enum rather than a boolean because an HTML boolean attribute
         * cannot default to true (absent ⇒ false), and this one wants to.
         */
        reseatFreeze: "on" | "off";
        /**
         * How fast SIM time runs against wall time. `1` is real time, `0.25` is
         * slow motion, `0` stops the simulation while the scene keeps rendering.
         *
         * The gap this closes: a consumer could scale its own effect timing but not
         * craft motion, because velocity comes from integrating the engine delta —
         * so a "slow motion" control was a lie by omission, the explosions slowing
         * and the aircraft not (tosijs-3d-ensemble, #41).
         *
         * Everything already integrating with `sceneDelta` scales for free, since
         * that is now the SIM delta. Anything that must not slow — UI animation, a
         * spinner, a countdown in wall seconds — reads `realDt` from the frame
         * package instead.
         */
        timeScale: number;
        windSpeed: number;
        /** Where the wind is GOING, north-up and clockwise. `0` blows toward +Z. */
        windBearingDeg: number;
        /** Gust size as a fraction of `windSpeed`. `0` is dead steady. */
        windGust: number;
        /**
         * On resume, enter immersive VR if the device supports it. This is why
         * starting paused matters: `enterXRAsync` REQUIRES a user gesture, and the
         * Continue tap is one. A scene that tried to enter XR on load would be
         * refused by the browser.
         *
         * Leaving VR puts back only a pause the scene had when you entered.
         */
        enterXrOnResume: "on" | "off";
    };
    static shadowStyleSpec: {
        ':host': {
            display: string;
            position: string;
            overflow: string;
            background: string;
            height: string;
            maxHeight: string;
            touchAction: string;
        };
        ':host([data-maximized])': {
            position: string;
            inset: string;
            width: string;
            height: string;
            maxWidth: string;
            maxHeight: string;
            margin: string;
            border: string;
            padding: string;
            zIndex: string;
        };
        ':host .spinner': {
            position: string;
            top: string;
            left: string;
            width: string;
            height: string;
            marginTop: string;
            marginLeft: string;
            border: string;
            borderTopColor: string;
            borderRadius: string;
            animation: string;
            transition: string;
            zIndex: string;
            pointerEvents: string;
        };
        ':host .spinner.hidden': {
            opacity: string;
            pointerEvents: string;
        };
        ':host .loading-caption': {
            position: string;
            top: string;
            left: string;
            right: string;
            textAlign: string;
            color: string;
            font: string;
            textShadow: string;
            zIndex: string;
            pointerEvents: string;
            transition: string;
        };
        ':host .loading-caption.hidden': {
            opacity: string;
        };
        '@keyframes tosi-spin': {
            to: {
                transform: string;
            };
        };
        ':host canvas': {
            position: string;
            top: string;
            left: string;
            width: string;
            height: string;
            opacity: string;
            transition: string;
        };
        ':host canvas.ready': {
            opacity: string;
        };
        ':host .babylonVRicon': {
            height: number;
            width: number;
            backgroundColor: string;
            filter: string;
            backgroundPosition: string;
            backgroundRepeat: string;
            border: string;
            borderRadius: number;
            borderStyle: string;
            outline: string;
            transition: string;
        };
        ':host .babylonVRicon:hover': {
            transform: string;
        };
        ':host .scene-lozenge': {
            position: string;
            top: string;
            left: string;
            transform: string;
            zIndex: string;
            display: string;
            alignItems: string;
            background: string;
            border: string;
            borderRadius: string;
            overflow: string;
            '--tosi-icon-size': string;
        };
        ':host .scene-lozenge:not(:has(.lozenge-button:not([hidden])))': {
            display: string;
        };
        ':host .lozenge-button': {
            minWidth: string;
            height: string;
            boxSizing: string;
            display: string;
            alignItems: string;
            justifyContent: string;
            padding: string;
            background: string;
            border: string;
            color: string;
            cursor: string;
            transition: string;
        };
        ':host .lozenge-button:hover': {
            background: string;
        };
        ':host .lozenge-button[aria-pressed="true"]': {
            background: string;
        };
        ':host .aria-mirror-host': {
            position: string;
            inset: string;
            pointerEvents: string;
            zIndex: string;
        };
        ':host .aria-mirror-host input[type=range]::-webkit-slider-thumb': {
            appearance: string;
            webkitAppearance: string;
            opacity: string;
        };
        ':host .aria-mirror-host input[type=range]::-moz-range-thumb': {
            opacity: string;
        };
        ':host .aria-mirror-host [data-placed] *': {
            background: string;
            color: string;
            borderColor: string;
            boxShadow: string;
            appearance: string;
            webkitAppearance: string;
        };
        ':host .aria-mirror-host [data-key]:focus-visible': {
            outline: string;
            outlineOffset: string;
            borderRadius: string;
        };
        ':host .sr-only, :host .describe-button:not(:focus)': {
            position: string;
            width: string;
            height: string;
            overflow: string;
            clipPath: string;
            whiteSpace: string;
        };
        ':host .describe-button:focus': {
            position: string;
            left: string;
            bottom: string;
            zIndex: string;
            padding: string;
            color: string;
            background: string;
            border: string;
            borderRadius: string;
        };
        ':host .scene-lozenge[data-mirror]': {
            top: string;
            left: string;
            padding: string;
            gap: string;
            border: string;
            background: string;
        };
        ':host .scene-lozenge[data-mirror]:not(:focus-within)': {
            opacity: string;
            pointerEvents: string;
        };
        ':host .scene-lozenge[data-mirror] .lozenge-button:not([hidden])': {
            width: string;
            minWidth: string;
            height: string;
            padding: string;
            borderLeft: string;
        };
        ':host([data-assistive]) .scene-lozenge[data-mirror]': {
            opacity: string;
        };
        '@media (pointer: coarse)': {
            ':host([data-assistive]) .scene-lozenge[data-mirror]': {
                pointerEvents: string;
            };
        };
        '@media (pointer: fine)': {
            ':host([data-assistive]) .scene-lozenge[data-mirror]': {
                pointerEvents: string;
            };
        };
        ':host([data-assistive]) .scene-lozenge[data-mirror] .lozenge-button': {
            background: string;
            color: string;
        };
        ':host([data-assistive]) .scene-lozenge[data-mirror] .lozenge-button > *': {
            opacity: string;
        };
        ':host .lozenge-button[hidden]': {
            display: string;
        };
        ':host .lozenge-button[data-attention]': {
            background: string;
        };
        ':host .scene-lozenge:not([data-mirror]) .lozenge-button:not([hidden]) + .lozenge-button:not([hidden])': {
            borderLeft: string;
        };
        ':host .lozenge-button:disabled': {
            opacity: string;
            cursor: string;
            pointerEvents: string;
        };
        ':host .scene-panel-overlay': {
            position: string;
            top: string;
            left: string;
            zIndex: string;
            filter: string;
        };
        ':host .scene-panel-overlay[hidden]': {
            display: string;
        };
        ':host .pause-overlay': {
            position: string;
            inset: string;
            zIndex: string;
            display: string;
            alignItems: string;
            justifyContent: string;
            background: string;
        };
        ':host .pause-overlay[hidden]': {
            display: string;
        };
        ':host .pause-overlay > svg': {
            maxWidth: string;
            height: string;
            filter: string;
        };
        ':host .scene-panel-head': {
            position: string;
            top: string;
            right: string;
            left: string;
            zIndex: string;
            display: string;
            alignItems: string;
            gap: string;
        };
        ':host .scene-panel-title': {
            flex: string;
            textAlign: string;
            minWidth: string;
            overflow: string;
            textOverflow: string;
            whiteSpace: string;
            color: string;
            fontWeight: string;
            fontSize: string;
        };
        ':host .scene-panel-btn': {
            width: string;
            height: string;
            border: string;
            borderRadius: string;
            background: string;
            color: string;
            cursor: string;
            fontSize: string;
            lineHeight: string;
            display: string;
            alignItems: string;
            justifyContent: string;
            padding: string;
            flex: string;
        };
        ':host .scene-panel-btn svg': {
            width: string;
            height: string;
            fill: string;
            stroke: string;
            strokeWidth: string;
            strokeLinecap: string;
            strokeLinejoin: string;
        };
        ':host .scene-panel-btn:hover': {
            background: string;
        };
        ':host .scene-panel-btn.active': {
            background: string;
            color: string;
        };
    };
    content: (HTMLCanvasElement | HTMLDivElement | HTMLButtonElement | HTMLSlotElement)[];
    engine: BABYLON.Engine;
    scene: BABYLON.Scene;
    camera?: BABYLON.Camera;
    gui?: GUI.GUI3DManager;
    glowLayer?: BABYLON.GlowLayer;
    private static _warnedSsaoAlways;
    private _ssao?;
    /** Whether occlusion is actually being drawn (the setting can say `on` where it cannot run). */
    private _ssaoRunning;
    private _projectedAo?;
    private _ssaoCamObs?;
    xrHelper?: BABYLON.WebXRDefaultExperience;
    private _unpickLayers;
    xrActive: boolean;
    /** True during an immersive-ar (passthrough) session. */
    passthrough: boolean;
    private _arSupported;
    private _vrSupported;
    /** Which immersive sessions this device offers (known once XR is set up). */
    get xrSupport(): {
        vr: boolean;
        ar: boolean;
    };
    private _xrFrameObs;
    /** The free viewer has yet to be turned to face what the flat view showed. */
    private _xrYawNeeded;
    /** What `xrFrame` framed this session, and where it left the viewer. */
    private _xrFramed;
    /** True from ENTERING_XR to the end of EXITING_XR: wider than `xrActive`. */
    private _xrPresenting;
    /** Whether a page is holding the spinner up (`setLoading`). */
    private _loadingHeld;
    /** What is still building before the scene is first shown (`holdLoading`). */
    private _loadingHolds;
    private _holdCount;
    /**
     * Keep the scene hidden behind its spinner while something builds itself
     * after its files have loaded (a city laying out its blocks, a body being
     * rigged), so the scene is never shown half made. Returns the release; call
     * it when built, or if the build fails. Only the first showing waits, and
     * for at most 20 s.
     */
    holdLoading(label?: string): () => void;
    private _terrainBusy;
    private _terrains?;
    /**
     * Is ground still to come at this point? True while a terrain is building
     * and has no tile there yet: something that would fall (a biped) waits
     * instead, or it falls through the world before the ground arrives. False
     * with no terrain, and once the terrain has built what it will.
     */
    groundPending(x: number, z: number): boolean;
    /**
     * The loading spinner, for a page that loads its own content after the
     * scene is up: `true` shows it, a string shows it with that message below,
     * `false` hides it. Until it is called the spinner is the scene's own and
     * goes when the scene first renders; once a page holds it, that page lets
     * it go. `{ spin: false }` shows the message alone (a load that failed).
     */
    setLoading(message: string | boolean, options?: {
        spin?: boolean;
    }): void;
    private static _active;
    /** True when this scene should consume shared keyboard/gamepad input — it's the
     * active (last hovered/clicked) scene, or none has been touched yet. Controllables
     * gate their input on this so one gamepad doesn't drive every demo on a page. */
    get hasInputFocus(): boolean;
    /**
     * Flat, where the system bar is drawn over the view, in CSS pixels from the
     * canvas's top left: centred at the top (null with no bar, and in a headset). Something kept in
     * view on screen keeps out from under it, as a conversation's balloon does.
     */
    get barRect(): {
        left: number;
        top: number;
        right: number;
        bottom: number;
    } | null;
    private _isBarMenu;
    private _flatDefaultSpot;
    /** A bar menu's left edge flat (CSS px): centred under its button, on the canvas. */
    private _flatMenuLeft;
    /** A bar menu's seat in a headset: under its button, its top just under the bar. */
    private _xrMenuSeat;
    /** The flat bar's left edge, CSS pixels: centred on the canvas. */
    private _flatBarLeft;
    /** True only once the pointer has entered or pressed this scene (and no
     * other since). Keys it uses are kept from the page only then: before that,
     * an arrow key still scrolls the page past a demo. */
    get isActiveScene(): boolean;
    /** Make this the input-focused scene (also happens on pointerenter/pointerdown). */
    takeInputFocus(): void;
    private _freeTouchSlot;
    /** Reference frames (world/rig/body/neck/face) for spatial UI, live only while
     * an XR session is running. Parent in-scene UI to `xrFrames.body` etc. */
    xrFrames: XrFrames | null;
    static BABYLON: typeof BABYLON;
    BABYLON: typeof BABYLON;
    private _xrSessions;
    private _xrBaseline;
    private _makers?;
    /**
     * Babylon primitives with the easy-to-forget parts done: material from
     * `color`/`glow`, `register()` so the sun and reflections see it, and
     * `computeWorldMatrix` so a ray this frame doesn't find it at the origin.
     *
     * `el.make.box({ y: 1, color: '#c33' })`. Same shape as a library's
     * `lib.make.scout({ y: 1 })` — one vocabulary whether you're making a
     * primitive or a model. See `make-mesh`.
     */
    get make(): Makers;
    /**
     * Open a popup as its own SURFACE — another plane, floating above the opener,
     * rather than more rows crammed into the panel you already have.
     *
     * See `popup-surface`: it can be owned (travels and dies with its opener) or
     * torn off (promoted to world space, preserving pose, and draggable).
     */
    openPopup(opts: PopupSurfaceOptions): PopupSurface;
    /** Where the screen is on a plane facing it, as fractions of the plane; null in a headset (`popup-surface`). */
    screenRoomOn(mesh: unknown): ReturnType<typeof screenRoomOn>;
    minElevation: number;
    maxElevation: number;
    minDistance: number;
    maxDistance: number;
    noXr: boolean;
    xrMultiview: 'on' | 'off';
    xrAnchors: 'on' | 'off';
    xrPassthrough: 'on' | 'off' | 'offer';
    xrGrid: 'on' | 'off' | 'auto';
    xrReticle: 'on' | 'off';
    scenePanelOpen: boolean;
    panelTitle: string;
    panelIcon: string;
    panelSections: 'fold' | 'folds' | 'tabs';
    panelPause: 'on' | 'off';
    /**
     * The on-screen "glass" gamepad. Absent/`false` = none; `true` or an empty
     * string = the full default layout; any other string selects and positions
     * controls (`'a,b,right_stick(40,0),menu'`). Markup: `gamepad` or
     * `gamepad="…"`.
     *
     * A PLAIN property, deliberately not in `initAttributes`: it is read once,
     * at setup (property or attribute), and it is genuinely `boolean | string`.
     * As an attribute tosijs typed it by its `false` default and warned on
     * every string layout: one console error per demo, of the kind that means
     * a call site was left behind by a type change. That trains people to
     * ignore that warning.
     */
    gamepad: boolean | string;
    stats: boolean;
    pauseWhenHidden: 'on' | 'off';
    startPaused: boolean;
    reseatFreeze: 'on' | 'off';
    enterXrOnResume: 'on' | 'off';
    private _paused;
    private _pauseModal;
    private _modals;
    private _pauseWatch;
    private _cameraWasAttached;
    private _flatOrbitState;
    /** Is the simulation held? Rendering continues — the panel has to be drawn. */
    get paused(): boolean;
    /**
     * HOLD THE SIMULATION. Rendering keeps going (a frozen frame plus a panel is
     * the point; stopping the render loop would leave the panel invisible and the
     * canvas stale), but time does not advance: no combat tick, no fog, no
     * `update` hook, and `B3dControllable` sees an empty input so nothing drifts
     * while you are away.
     *
     * `reason` is carried on the `pause` event so a game can tell "the player
     * asked" from "the tab went away" — a settings menu and an interruption
     * deserve different handling.
     */
    /**
     * Modal input gate — the controls go dead, the world does NOT stop.
     *
     * For a dialog that borrows a control you also play with: the re-seat prompt
     * asks for a trigger pull, and without this that same pull fires the gun.
     * Deliberately not `pause()`: a pause raises the pause panel, can enter XR on
     * resume, and clobbers an existing pause when it lifts. Read by
     * `B3dControllable._update`.
     */
    private _inputSuppressed;
    get inputSuppressed(): boolean;
    suppressInput(on: boolean): void;
    /**
     * Stop the CLOCK for a transient modal — no pause panel, no resume semantics.
     *
     * `pause()` is a user-facing state: it raises the panel, can enter XR on
     * resume, and lifting it would clobber a pause the user set themselves. A
     * dialog that lasts two seconds wants none of that; it just wants the world
     * to hold still. This publishes `b3dFrameDelta = 0` exactly as a pause does,
     * so everything on `sceneDelta` stops, and lifts without touching pause state
     * (a scene paused underneath STAYS paused).
     *
     * **Local only, by definition.** Freezing is a decision your machine can make
     * and a networked world cannot honour — you cannot stop other players'
     * clocks. So `suppressInput` is the floor (your controls go dead, the world
     * carries on) and this is policy on top, which is why the re-seat dialog
     * always gates input and only optionally freezes (`reseatFreeze`).
     */
    private _frozen;
    get frozen(): boolean;
    freeze(on: boolean): void;
    /**
     * Stop BABYLON'S OWN clocks too, not just ours.
     *
     * Publishing `b3dFrameDelta = 0` pauses everything that simulates on
     * `sceneDelta` — which is every component in this library. It does nothing
     * whatever to the engine's own time: `AnimationGroup`s keep playing and the
     * physics engine keeps stepping. So a paused scene held its projectiles and
     * its water still while every character carried on walking, every door kept
     * opening and anything with a rigid body kept falling. Tonio: "There are a
     * LOT of examples where pause doesn't seem to pause anything."
     *
     * That is most of what a demo actually shows moving, which is why the pause
     * read as doing nothing rather than as doing half.
     *
     * The previous values are REMEMBERED rather than assumed: a scene may have
     * turned either of these off for its own reasons, and resuming must not hand
     * it back something it never had. Only transitions write, so an app that
     * disables animations mid-pause keeps its own choice on resume.
     */
    /** Was the scene paused when the session began (leaving puts it back)? */
    private _pausedBeforeXr;
    private _engineTimeStopped;
    private _animationsWere;
    private _physicsWere;
    private _stopEngineTime;
    /**
     * SLOW MOTION REACHES BABYLON'S CLOCKS TOO: animation groups
     * (`scene.animationTimeScale`) and particle ageing (each system's
     * `updateSpeed`). Physics already steps on `sceneDelta`.
     *
     * Each is the app's own value TIMES `timeScale`. What was written last is
     * remembered with the value it came from, so a value that differs from it
     * is the app's new choice, and becomes the base: an app's own speed-up
     * still works, and resuming hands back what it set.
     */
    private _animationScale;
    private _particleScale;
    private _scaleEngineTime;
    pause(reason?: 'user' | 'hidden' | 'xr' | 'start' | string): void;
    /** Let time run again, and (if `enterXrOnResume`) take the user into VR —
     * this call is expected to be inside a user gesture, which is what makes
     * entering XR legal at all. */
    resume(): void;
    /**
     * The default pause panel: a title and a Continue button, centred in front of
     * the camera. Camera-relative so it works flat AND in a headset without a
     * second implementation — the same choice `b3d-death` makes.
     */
    /** Ask the glass gamepad to step aside for a menu, or come back. Named
     * reasons, so the pause panel and a death panel do not undo each other. */
    /** Every glass pad that serves this scene: inside it (`gamepad: true` mounts
     * it there) or mounted beside it, which is how the gamepad page's own demo
     * does it. */
    private _gamepads;
    _suppressGamepad(reason: string, on: boolean): void;
    private _showPausePanel;
    /** The pause where the scene's modal is not available: the DOM flat
     * (`flat-ui="dom"`), else a plane in the world. Returns its dispose. */
    private _pauseOwn;
    /**
     * Show `svg` (a `fitPanel`, `height` its viewBox height) as the scene's
     * MODAL: over the world and over the ui layer, drawn and picked first.
     * Flat it is centred on the screen and square to it; in a headset it hangs
     * in front of you at a comfortable distance, a little below eye level, and
     * follows your body round. Where the scene has no modal to give
     * (`flat-ui="dom"` on a monitor, a custom `setupXr` with no frames) it calls
     * `fallback`, the caller's own presentation, which returns its dispose; and
     * again whenever entering or leaving a headset leaves no modal to give.
     * Returns its close, or `null` if there was neither.
     *
     * The pause and a death's respawn panel both come through here, so they are
     * one thing in one place. One that is open when you enter or leave a
     * headset moves across with you.
     */
    showModal(svg: SVGSVGElement, height: number, fallback?: () => (() => void) | null): (() => void) | null;
    private _mirrorModal;
    /** Open modals' mirrors: placed again (now touchable) when the scene goes assistive. */
    private _modalMirrors;
    private _focusQuiet;
    private _quietFocus;
    private _syncModalInert;
    /** Put each open modal in the presentation now running (flat or headset). */
    private _representModals;
    /** One modal, in the presentation now running; returns its dispose. */
    private _presentModal;
    private _hidePausePanel;
    /**
     * Watch the things that should pause a scene without being asked.
     *
     * BACKGROUNDING: a hidden tab's rAF is throttled to nothing anyway, so the
     * value here isn't saving work — it's that the player comes back to a held
     * frame and a panel rather than to a world that carried on without them.
     *
     * ORIENTATION: reported, not acted on. A phone rotating is sometimes a pause
     * ("I put it down") and sometimes nothing at all, and only the game knows
     * which — so this dispatches `orientation` with the new value and lets the
     * game decide. Note that TILT (deviceorientation) is a different, permissioned
     * API on iOS and deliberately not touched here.
     */
    private _watchPause;
    /** Flip it. What the default panel's button and a pause key both want. */
    togglePause(): void;
    sceneCreated: B3dCallback;
    update: B3dCallback;
    setupXr: B3dCallback;
    /**
     * A dual-presence settings panel. Return the widgets to show; the SAME
     * definitions are drawn flat (in the scene, opened by the owl on the system
     * bar; `flat-ui="dom"` makes it an HTML overlay) AND in a headset (under the
     * system bar, which carries Exit VR). Both bind to the same reactive values,
     * so they stay in sync. Rebuilt each time it opens, so a hook that reads
     * async state is current; `refreshScenePanel()` updates an open one.
     */
    scenePanel: (host: B3d) => Widget3d[];
    /**
     * Buttons of your own on the settings panel's icon bar (undo, redo…), at its
     * right end after the scene's diagnostics. Each is an `iconBar3d` item
     * (`icon`, `title`, `dim`, `active`, `handleClick`); rebuilt with the panel,
     * so `refreshScenePanel()` brings a changed `dim` up to date.
     */
    panelActions: (host: B3d) => IconBarItem[];
    /**
     * The centred in-scene panel shown while paused. Return your own rows to
     * replace the default (a title and a Continue button) — a title screen, a
     * settings menu, a "you were away" summary.
     *
     * `resume` is passed in rather than left to be found: whatever you build must
     * be able to let the player back in, and a pause panel with no way out is the
     * failure mode this whole feature exists to avoid.
     *
     * Defaults to a function (not undefined) so the element creator treats it as
     * a settable prop, like `scenePanel`.
     */
    pausePanel: (host: B3d, resume: () => void) => Widget3d[] | null;
    bodyPanels: (host: B3d) => FramePanelSpec[];
    private lastRender;
    /** Seconds of wall clock since the previous rendered frame (clamped to
  
     * 100ms so a backgrounded tab can't teleport the sim). Use this — NOT
  
     * `engine.getDeltaTime()` — for anything advancing state inside a scene
  
     * observer; see the note in `_update`. */
    /** SIM seconds since the last rendered frame — scaled, and 0 while paused. */
    frameDelta: number;
    private _realDelta;
    private _simElapsed;
    private _realElapsed;
    private _frameCount;
    /**
     * Everything a per-frame callback should need, in one object.
     *
     * Tonio's framing: *"make it easy to do the right thing."* A bare `dt` makes
     * you go and find the rest — which clock am I on, is the world paused, how
     * long has this actually been running — and each caller answers it slightly
     * differently. Handing over the package means the correct choice is the one
     * already in your hand.
     *
     * Reach for `dt` unless you know why not; `realDt` is for the things that
     * must not slow down when the world does.
     */
    /**
     * The scene's wind right now, gusts included. See [[wind]].
     *
     * Zero speed means "no scene wind", and children fall back to their own
     * attributes — which is what makes this additive rather than a migration.
     */
    get wind(): Wind;
    private _weatherCells;
    private _weatherDebugOff;
    /**
     * **The weather at (x, z), now** — the scene's base (its wind, gusts
     * included) plus every weather cell that reaches the point. The one
     * question every weather consumer asks; see [[weather]] and
     * WEATHER-DESIGN.md. Consumers read it at THEIR position, which is what
     * makes a lee calm and a storm local.
     */
    weatherAt(x: number, z: number): WeatherSample;
    /** The weather cells in force (read-only; add with `addWeatherCell`). */
    get weatherCells(): readonly WeatherCell[];
    /** The weather where the viewer is (the active camera). */
    weatherHere(): WeatherSample;
    /** A region whose weather differs (`<tosi-b3d-weather-cell>` uses this).
     * The cell is read live, so moving it moves its weather. Returns a remover. */
    addWeatherCell(cell: WeatherCell): () => void;
    frameInfo(): FrameInfo;
    private sceneListeners;
    private pastAdditions;
    private _sceneReady;
    private _readyQueue;
    private _disposeHandlers;
    private _libraries;
    /**
     * Run `cb` when the scene is ready — now if it already is, else on scene-ready.
     *
     * **It is a promise, not a hope.** A queued callback survives a teardown and
     * fires against the NEXT scene, because the alternative is the failure this
     * whole area specialises in: register, have the scene torn down before it was
     * ready, and your callback is dropped with no error and nothing to observe.
     * If the element is never re-added the callback is simply garbage along with
     * it, which costs nothing.
     */
    whenReady(cb: () => void): void;
    /**
     * Run `cb` when the scene is torn down — the other half of `whenReady`, and
     * the half that did not exist. Returns an unsubscribe.
     *
     * Anything holding a reference INTO the scene (a mesh, a material, an
     * observer, a timer closing over one) needs this: after teardown those
     * references are to a disposed scene, and Babylon's failure mode there is a
     * black material that still reports `isReady()` — silent, not loud.
     *
     * Subscriptions are durable across a rebuild; scene STATE is not. So a
     * handler registered once keeps working for every subsequent scene, and does
     * not need re-registering.
     */
    whenDisposed(cb: () => void): () => void;
    addSceneListener(callback: SceneAdditionHandler): void;
    removeSceneListener(callback: SceneAdditionHandler): void;
    register(additions: SceneAdditions): void;
    private _worldRoots;
    private _originShiftListeners;
    private _originOffset;
    /**
     * How far the floating origin has moved in all: a scene point plus this is
     * where it is in the world, which a rebase does not change.
     */
    get originOffset(): {
        x: number;
        z: number;
    };
    private _radarBlips;
    readonly combat: CombatWorld;
    private _scenePanelWired;
    private _nameplates;
    private _nameplateList;
    private _nameplateScan;
    /**
     * CAVITIES — open air that lives INSIDE the ground (a bore, a cavern).
     *
     * Anything that navigates by "terrain is a heightfield below me" needs to
     * know when that stopped being true: a flat ground-plane floor, a downward
     * ray, a landing gate. A cavity predicate is how a volumetric patch tells
     * the rest of the engine "here, the rule is suspended" without either side
     * knowing about the other — the same shape as the origin listeners above,
     * and for the same reason.
     */
    addCavity(predicate: (x: number, y: number, z: number) => boolean): void;
    removeCavity(predicate: (x: number, y: number, z: number) => boolean): void;
    /** Is this world point inside open air within the ground? False when no
     * patch has claimed it — so a scene with no cavities pays one array-length
     * check and behaves exactly as it always did. */
    insideCavity(x: number, y: number, z: number): boolean;
    private _cavities;
    registerWorldRoot(node: BABYLON.TransformNode): void;
    unregisterWorldRoot(node: BABYLON.TransformNode): void;
    addOriginListener(callback: (dx: number, dz: number) => void): void;
    removeOriginListener(callback: (dx: number, dz: number) => void): void;
    registerRadarBlip(blip: RadarBlip): void;
    unregisterRadarBlip(blip: RadarBlip): void;
    /** Every radar-detectable blip in the scene (targets, own missiles, waypoints). */
    get radarBlips(): ReadonlySet<RadarBlip>;
    /**
     * Move every world-space thing by (-dx, -dz) so the viewpoint returns near the
     * origin with no visible motion. Called by the terrain AFTER it has rebased its
     * own tiles by (dx, dz). Shifts: the camera CARRIER (the piloted entity if one is
     * driven — the chase rig re-derives from it each frame, so shifting the rig would
     * be overwritten; else the camera's parent; else the camera), every registered
     * world root, and every addOriginListener listener (which fixes its own node + JS).
     * Skybox/water are viewer/origin-centred and intentionally NOT shifted.
     */
    shiftOrigin(dx: number, dz: number): void;
    registerLibrary(type: string, library: any): void;
    unregisterLibrary(type: string, library: any): void;
    getLibrary(type: string): any | null;
    getLibraries(type: string): any[];
    setActiveCamera(camera: BABYLON.Camera, options?: {
        attach?: boolean;
        preventDefault?: boolean;
    }): void;
    /**
     * Switch the **gameplay viewpoint** — chase↔cockpit, a death spectator orbit, climbing into a
     * vehicle. This is the ONE sanctioned way to change what the player looks through, and the ONE
     * place that knows the XR rule:
     *
     * > **In an XR session the WebXR camera OWNS the view. Never swap `scene.activeCamera` — that
     * > steals it from the headset and blanks the display.** Instead the piloted entity moves the
     * > XR *rig* (it parents the rig to itself), so the head rides along.
     *
     * So: flat → swap to `camera` (returns `true`); XR → **no-op on the camera** (returns `false`,
     * so the caller can skip building a flat-only camera and let the rig handle the view). Every
     * gameplay camera change must route through here rather than `setActiveCamera` /
     * `scene.activeCamera` directly — that's what stops "it breaks in VR" from recurring
     * (it bit the chase camera, then the death orbit; centralising the rule is the fix).
     */
    setGameplayCamera(camera: BABYLON.Camera, options?: {
        attach?: boolean;
        preventDefault?: boolean;
    }): boolean;
    private _flatFrames;
    private _flatPanels;
    /** The camera the flat panels' frames follow (a new one rebuilds them all). */
    private _flatCam;
    private _flatSig;
    private _flatCheckIn;
    private _flatHandWarned;
    private _flatPoseObs;
    private _sceneBar;
    private _padUi;
    /** The open panel's focus, by a key that survives its rebuilds. */
    private _panelNav;
    private _padSrc;
    private _padPulse;
    private _padUpSince;
    private _padUpFired;
    /** Both bumpers down (L1 and R1): since when, and whether it opened the ring. */
    private _padChordSince;
    private _padChordFired;
    private _padBumpersDown;
    /**
     * Does the game have the bumpers (a driven player, or a hold given to one)?
     * Then both held together are the game's, not the system ring's.
     */
    private _gameHasBumpers;
    /** B's tap or hold, on a control that has a menu. */
    private _padHold;
    /** The control (its path) B went down on: its release acts only there. */
    private _padPressOn;
    private _padRing;
    /** The pad, not the mouse or keys, was the last thing used. */
    private _padLastUsed;
    /** Tab moved the focus (the ring shows until the mouse is used). */
    private _keyNav;
    private _offPadKeys;
    /** Is the gamepad UI mode on (D-pad and B drive the bar and panels)? */
    get padUiActive(): boolean;
    /** Turn the gamepad UI mode on (focus on the bar) or off. */
    setPadUi(on: boolean): void;
    /** The panel focus can go into: a stable key, where to draw, its controls. */
    private _padPanel;
    /**
     * Where the pad's focused control is on the page (client x, y of its
     * middle), when its panel is a system panel shown flat; else null.
     */
    /**
     * Where a focused control is on screen (its middle, client pixels), and how
     * big `size` of its own units is there. A control in a popup has its box in
     * the popup's units, so it is mapped through the popup's own plane: through
     * the panel, a key's ring opened far from the key.
     */
    private _padFocusPlace;
    /** Draw the focus ring round `box` in `root` (null: none). */
    private _padRingAt;
    /** Tab, shift-Tab and Enter on an open panel; a mouse press hides the ring. */
    private _listenPadKeys;
    /** Once a frame: which panel has the focus, the pad's hold, its moves. */
    private _padUiTick;
    /** The pad's part: the hold on up, then its moves in the mode. */
    /** The bar button focus left to go into a panel (-1: none). */
    private _padBarFrom;
    private _padTick;
    private _sceneBarButtons;
    private _sceneBarVersion;
    private _systemEntries;
    private _systemCards;
    private _systemButtonOf;
    /** One HTML button per system panel, mirrored by both system bars. */
    private _systemButtons;
    /** The open system panels, by their `<tosi-b3d-panel>`. */
    private _sysPanels;
    /** System panels already opened by their `open` attribute (once each). */
    private _sysOpened;
    /** The headset's settings panel closer, while a session has one. */
    private _closeXrSettings;
    /** Open or close the headset's settings panel, while a session has one. */
    private _toggleXrSettings;
    /** The headset's controllers as a pad (a button's ring reads it in a session). */
    private _xrPadSource;
    /** The headset bar's buttons, in order, while a session shows it (the ring is built from them). */
    private _xrBarButtons;
    private _toggleSystemPanel;
    /** Is this system panel open? (`panel.isOpen`) */
    _systemPanelOpen(el: Element): boolean;
    /** A tool's lit state changed (`panel.pressed`): its button on both bars. */
    _systemPressed(el: Element): void;
    /** Back where it first opened, and open (`panel.home()`, a hold on its button). */
    _homeSystemPanel(el: Element): void;
    /** Open or close a system panel (`panel.show()` / `hide()`). */
    _setSystemPanel(el: Element, open: boolean): void;
    /**
     * Blink a system panel's button on both bars, for `ms` (`panel.attention()`):
     * something in it changed (an objective met) while it was closed.
     */
    _systemAttention(el: Element, ms?: number): void;
    private _attention;
    private _panelToggled;
    /**
     * New content on a system panel's element: if it is open, show the new
     * content in the same place, IN PLACE: under its title bar, or (with
     * `chrome="none"`) on the same plane. Never closed and reopened, so a press
     * mid-swap is not lost and nothing blinks.
     */
    private _swapSystemContent;
    /**
     * A new `screenAnchor` on a system panel's element: an open one that no one
     * has dragged moves there now (a host re-stacking its panels as they grow);
     * a dragged one stays where it was put, until its button is held.
     */
    private _reanchorSystemPanel;
    /**
     * Where a point of a system panel's content (its own viewBox units, what
     * its `handlePointer` takes) is on the page, flat; null when closed or in a
     * headset (#113).
     */
    _systemContentToClient(el: Element, x: number, y: number): {
        x: number;
        y: number;
    } | null;
    /**
     * `byUser`: opened by its button (the person asked to look at it), not by
     * code. That decides whether the glass pad stands aside and whether
     * `systempanels` counts it (#3436).
     */
    private _openSystemPanel;
    private _spotStoreKey;
    private _storedSpots;
    private _storeSpot;
    /** Where each system panel was dragged to, flat. */
    private _systemSpots;
    /** …and in a headset. */
    private _systemXrSpots;
    /** `flat-ui="dom"`; anything but 'scene' or 'dom' warns once and is 'scene'. */
    private _flatDom;
    private _flatUiWarned;
    /** Close every system panel, or only the exclusive ones. */
    private _closeSystemPanels;
    /**
     * Close them all for a change of presentation (a headset session starting
     * or ending), and open the non-exclusive ones again once the other side is
     * up: an app's chrome follows you into the headset and back.
     */
    private _carrySystemPanels;
    private _closeSystemPanel;
    /** The system panels' buttons last put in the HTML bar. */
    private _seatedButtons;
    private _sceneToolbarSpec;
    private _disposeFlatPanels;
    private _updateFlatPanels;
    private _update;
    private _resizing;
    _resizeCount: number;
    handleResize(): void;
    get debugState(): {
        renderWidth: number | null;
        renderHeight: number | null;
        cssWidth: number;
        cssHeight: number;
        devicePixelRatio: number | null;
        hardwareScaling: number | null;
        tier: import("./perf-probe.js").PerfTier;
        fps: number | null;
        resizeCount: number;
        xrActive: boolean;
    };
    loadScene: (path: string, file: string, processCallback?: (scene: BABYLON.Scene) => void) => Promise<void>;
    private _qualityOff;
    private static _probeStarted;
    private _setupQuality;
    /**
     * Run the device probe once the scene has actually settled.
     *
     * It used to go out on `setTimeout(…, 0)`, described as "deferred" — but a 0 ms
     * timeout defers by ONE TASK, so the benchmark ran inside the host scene's
     * heaviest moment: terrain building, shaders compiling, GLBs parsing. The probe
     * times GPU and CPU work against a fixed reference, so contention inflates every
     * measurement, and `classify()` puts anything scoring below 0.6 — under ~1.67×
     * the medium baseline — in the LOW tier. The result is then cached for 30 days.
     *
     * So the machine most able to show the engine off got the most conservative
     * budgets, because it loads the biggest scene and therefore contends the most,
     * and it stayed that way for a month. (tosijs-3d#11, reported on an M5 Max
     * holding 120fps.) Measuring an idle machine is the entire point of measuring.
     *
     * A spin-up sequence would let us measure a KNOWN workload during load instead
     * of waiting for quiet — see DECISIONS.md. This is the fix that doesn't need one.
     */
    private _probeWhenIdle;
    private _xrViewportOff;
    /** What a session is drawn at right now: `{ scale, foveation }`. */
    xrResolution: {
        scale: number;
        foveation: number;
    };
    private _applyXrResolution;
    private _xrLeverExperiments;
    private _applyGroundDetail;
    private _applyHardwareScaling;
    private _appliedPixelRatio;
    private _pixelRatioQuery;
    private _pixelRatioListener;
    private _watchPixelRatio;
    private _unwatchPixelRatio;
    private _ambient;
    /** Rationed by the watchdog: shed fast (`ratchetPool`), recovered slowly
     * (`recoverPool`) once the machine has held a good frame rate for 20 settled
     * seconds. The asymmetry is the damping — a transient must not cost the
     * session its weather, and a rebound must not cost it its frame rate. */
    private _ambientPoolScale;
    private _ambientSampleMs;
    private _ambientBadSamples;
    /** Sustained GOOD seconds, for the recovery path — see `_ambientWatchdog`. */
    private _ambientGoodSamples;
    private _ambientCooldownMs;
    /** Don't judge the frame rate until the scene has settled — see `_ambientWatchdog`.
     * A FLOOR, not the whole rule: `sceneBusy` holds the countdown while assets are
     * still landing, so this is the quiet time required AFTER loading finishes. */
    private _ambientWarmupMs;
    /**
     * Is the scene still building itself? Any frame-rate judgement taken while this
     * is true says nothing about the hardware.
     *
     * A fixed timer can't answer this: a streaming world loads for longer than any
     * number you'd pick, and a trivial scene settles sooner. `getWaitingItemsCount`
     * is what `reveal()` already trusts for exactly this question, and terrain
     * publishes its own settle state, so this asks THEM rather than the clock.
     * (tosijs-3d#11, manta-recon: ambient was shed during the loading screen and
     * ratcheted to zero for the session, on hardware that then ran fine.)
     */
    get sceneBusy(): boolean;
    /**
     * The ambient pool multiplier the watchdog has ratcheted down (1 = untouched,
     * 0 = garnish shed for the session).
     *
     * Settable because the watchdog's verdict is one-way by design, and a game may
     * legitimately know better — "that was the loading screen, try again". Manta
     * was reaching into two privates to say exactly that (#11).
     */
    get ambientPoolScale(): number;
    set ambientPoolScale(scale: number);
    /** An ambient effect joins the scene's pool. Returns its unregister. */
    registerAmbient(effect: AmbientEffect): () => void;
    /** Divide the pool and tell everyone what they got (0 = switch off). */
    private _reallocAmbient;
    /**
     * Garnish is the first thing to go. If the frame stays under target we shrink the ambient
     * pool — effects that fall below their honest minimum switch themselves off.
     *
     * This needs NO cost attribution, which is the point: we can't measure what the rain costs
     * (Babylon has no per-system counter, and the real cost is GPU fill), but we don't have to.
     * We only need to know that ambient is the cheapest thing in the scene to give up.
     */
    private _ambientWatchdog;
    private _statsBaseScale;
    private _sweepRuns;
    private _sweepRun;
    private get _sweepLines();
    private _sweepNow;
    private _sweepStep;
    /** The rows of the last {@link costSweep}, for reading over a debug bridge. */
    lastCostSweep: SweepRow[];
    /**
     * Where this scene's frame goes, measured here: see [[cost-sweep]]. Also the
     * **Cost sweep** button in Perf Stats, so it runs inside a headset session.
     */
    costSweep(seconds?: number, what?: 'scene' | 'shaders'): Promise<SweepRow[]>;
    private _perfMeter;
    private _svgCostAt;
    private _svgCostText;
    private _svgCostLine;
    /**
     * JS heap now and against the first reading, with the redraw count: a number
     * that climbs while the scene sits still is a leak on this side. GPU memory
     * is not in it (no browser reports that to a page).
     */
    private _heapWas;
    private _heapLine;
    private _debugOpen;
    private _debugSources;
    private _liveDebug;
    private _liveDebugTimer;
    /** Set while an XR panel exists; rewrites its contents in place so debug numbers stay
     * live in the headset. No-op flat (the flat panel rebuilds on open). */
    /**
     * Where the in-XR panel was last dragged to — kept on the ELEMENT so it
     * survives the dispose-and-re-attach a structural refresh does.
     */
    private _xrPanelSeat;
    private _refreshXrPanel;
    /**
     * Write into the **Perf Stats panel** — the only debug readout that exists BOTH as a
     * flat overlay and as a floating panel inside a headset. There is no console in VR, so
     * without this a profiler's numbers are unreadable on the one device whose budget is
     * tightest.
     *
     * Any code can contribute: a scene child, a demo, an ad-hoc investigation. `lines()` is
     * re-called on every panel refresh, so return live values, not a snapshot. `actions`
     * become buttons — which is how you turn a profiler ON from inside a headset.
     *
     * Returns an unregister function.
     *
     * ```js
     * const off = b3d.addDebugSource({
     *   name: 'terrain',
     *   lines: () => [`worst ${t.debugState.worstFrameMs.toFixed(1)}ms`],
     *   actions: [{ label: () => (t.profiling ? 'Profiling ON' : 'Profile'), handleClick: () => t.setProfiling(!t.profiling) }],
     * })
     * ```
     */
    private _fogLayers;
    private _fogVeil;
    private _fogBase;
    private _fogNow;
    /**
     * **Paint the fog a colour nothing else is** (`'#ff00ff'`), to see what is
     * fog and what is surface. Composited fog in a murky scene is the same hue
     * as half the things in it, so "I can't see X" cannot be told apart from
     * "X is fogged out", "X is not drawn" or "that's the sky". Tonio suggested
     * it mid-hunt for a missing water underside, and it answered the question
     * in one screenshot. Also a toggle in the Perf Stats panel's Fog row, for
     * a headset. Empty = the real fog.
     */
    debugFogColor: string;
    private _fogDebugOff;
    /**
     * Contribute a fog layer — underwater, inside a cloud, out in space. Return `null` (or
     * `weight: 0`) when you're not contributing. Returns an unregister function.
     *
     * `b3d-fog` sets the BASE (and the mode, once). Everyone else leans on it.
     */
    /**
     * THE MEDIA IN THIS SCENE — what things are moving through.
     *
     * A live list, not a snapshot: a water element registers itself here and
     * anything that cares (projectiles wanting drag, a vehicle wanting a regime,
     * a shader wanting depth) asks the scene rather than re-deriving the surface
     * from a mesh it had to go and find. Two subsystems deriving "am I under
     * water" separately is how they end up disagreeing at the boundary — the
     * failure that produced the fogged-sky/transparent-window conflict.
     *
     * See [[medium]] for the geometry (plane or sphere: a sea, or a planet's
     * ocean and atmosphere) and the queries.
     */
    readonly media: Medium[];
    /** Register a medium. Returns its unregister, like `addFogLayer`. */
    addMedium(m: Medium): () => void;
    /**
     * How much a MEDIUM is between you and everything, `0…1` — and therefore how
     * much of the SKY it should hide.
     *
     * Distance fog and a medium are not the same thing and must not be summed.
     * Haze thickens with distance, so it is right that it never erases the sky —
     * the sky IS the far distance and Babylon's fog already handles it. Being
     * INSIDE cloud, water or a dust storm is the other case: there is white a
     * metre from your face, and a blue sky above it is simply wrong. That was
     * the "the cloud whiteout is not whiting out the skybox" report, and the
     * reason it could not be fixed by turning fog on for the sky mesh is exactly
     * this distinction — the base fog would then eat the sky too.
     *
     * So this is the composited weight of the LAYERS only, never the base, and
     * the colour to pair it with is `scene.fogColor` (already composited and
     * smoothed by the same pass).
     */
    get fogVeil(): number;
    addFogLayer(layer: FogContributor): () => void;
    /** The fog everything else blends FROM. `b3d-fog` owns this; without one we still keep a
     * whisper of fog on, so a layer can ramp up without ever switching the mode. */
    setFogBase(base: FogState | null): void;
    /**
     * Apply `clearColor` if the author gave one.
     *
     * Empty means "leave Babylon's default alone" rather than "black", because a
     * scene that never mentions the attribute should not change appearance for
     * having gained one.
     */
    private _applyClearColor;
    private _updateFog;
    private _recenterXr;
    /**
     * Re-seat the head: take your CURRENT head yaw as "facing forward". The same thing the
     * headset's own recentre (holding the Meta button) asks for — we listen for that too, so
     * it now works; this is the manual door, e.g. a panel button.
     */
    recenterXr(): void;
    /**
     * Capture the current view as a PNG **data URL**. Resolution-independent — it
     * renders through an offscreen render target at the requested size (default: the
     * canvas size), so you can grab a large still from a small canvas, and it never
     * depends on the drawing buffer being preserved. Works in the flat view,
     * including **in-scene 3D panels** — which is how you eyeball the SVG-texture UI
     * (the same raster path the VR panels use) without a headset.
     *
     * Returns a `data:image/png;base64,…` string (handy from the console or a dev
     * channel); for a Blob, `await (await fetch(url)).blob()`.
     */
    snapshot(opts?: {
        width?: number;
        height?: number;
    }): Promise<string>;
    /**
     * SAVE THE VIEW AS A PNG: what the canvas shows, `ui` true with the panels
     * and the system bar, false without them (the `ui` and `modal` layers and
     * world-layer panels are hidden for the frame and put back). Read straight
     * after a frame ends, so it needs no preserved drawing buffer. Downloads
     * `name` (default: the panel title, or "scene", and the time).
     */
    saveScreenshot(opts?: {
        ui?: boolean;
        name?: string;
    }): Promise<Blob | null>;
    /** The panel's screenshot buttons: close their own popup first, so "with
     * panels" does not photograph the button you pressed. */
    private _screenshotFromPanel;
    /** Repaint BOTH presentations of the panel. The flat one rebuilds; the XR one rewrites
     * its contents in place. Unified on purpose — see `_panelWidgets`. */
    private _repaintPanels;
    /**
     * A buzz in a headset's controller (`hand`: 'right', 'left' or 'both'):
     * `strength` 0…1 for `ms`. Nothing in a flat view, or where the controller
     * has no haptics.
     */
    haptic(strength?: number, ms?: number, hand?: 'left' | 'right' | 'both'): void;
    /**
     * A buzz in the player's hands: a named effect (`'hit'`, `'shot'`, …) or
     * `{ strong, weak, ms }`, on every gamepad that can and on the headset's
     * controllers (`hand`). Scaled by `rumbleStrength`; a scene another demo
     * has the input focus of stays still.
     */
    rumble(effect: RumbleName | RumbleEffect, hand?: 'left' | 'right' | 'both'): void;
    private _radial;
    private _radialHost;
    private _systemRingItems;
    /**
     * Open the system bar as a ring: its buttons as slices, a bar menu as a
     * sub-ring. Held by D-pad up on a gamepad; `heldBy` is what holds it open
     * (let go to pick), else it stays open to click. `opener`, when nothing
     * holds it, is what pressed again holds it. Returns its close.
     */
    openSystemRing(heldBy?: RadialHold | null, opener?: RadialHold | null): () => void;
    /**
     * Give a D-pad direction (`'down'`, `'left'` or `'right'`) a quick press
     * (`tap`) and a ring of choices on a hold (`menu`, read each time it opens,
     * picked by pointing a stick or the mouse and letting go). While set, the
     * game reads that button as up. Returns its undo. See [radial menu](/radial-menu/).
     */
    setDpad(direction: DpadDirection, action: DpadAction): () => void;
    /**
     * Give any pad button a tap and a ring of choices on a hold, as `setDpad`
     * does for the D-pad (`key`: a keyboard key that does the same). GTA V's
     * weapon wheel is `holdMenu('leftBumper', …)`. In a headset the
     * controllers are the pad (A and B on the right, X and Y on the left, the
     * grips as bumpers; there is no D-pad, so `setDpad` holds wait there).
     * Returns its undo.
     */
    holdMenu(button: keyof VirtualGamepad, action: HoldAction): () => void;
    /**
     * Open a radial menu now: point a stick (a thumbstick in a headset) or the
     * mouse, and a click or A picks. Given `pointer` (a press's client x, y),
     * it is held by that press instead: drag toward a slice and let go. Returns
     * its close.
     */
    openRadialMenu(options: RadialMenuOptions): () => void;
    /**
     * A press and hold on `target` (a mesh, which counts its children, or a
     * test on the mesh pressed) opens a ring held by the press: drag toward a
     * slice and let go (in a headset, the right thumbstick points). A quick
     * press is `tap`; a press that moves first turns the view as usual.
     * `tap`, `menu`, `handleSelect` and a `title` function are told the mesh
     * pressed. The sky is a mesh (the skybox), in a headset as flat.
     * Returns its undo.
     */
    meshMenu(target: BABYLON.Node | ((mesh: BABYLON.AbstractMesh) => boolean), action: MeshHoldAction<BABYLON.AbstractMesh>): () => void;
    /** Is a radial menu open (a held ring, a `meshMenu`, the system ring)? */
    get radialOpen(): boolean;
    /**
     * Did a radial menu take the latest press? True when it opened one (a hold
     * on a `meshMenu` target or a panel control) or landed on one already open,
     * until the next press. Read it in a pointerup handler and stand down. A
     * quick press on a `meshMenu` target is its `tap`, and is not taken.
     */
    get ringTookPress(): boolean;
    /**
     * In a headset: is `hand`'s trigger the UI's? True from a press with its ray
     * on a panel or an open ring, or once its hold opened a ring, until it is
     * let go (and always, for a trigger given to `holdMenu`). The game reads
     * that trigger as up meanwhile; a host's own XR pointer should stand down.
     */
    uiHolds(hand: 'left' | 'right'): boolean;
    private _xrPress;
    private _ringPanel;
    private _xrPressPoint;
    /**
     * Where a ring no press opened goes: 75 cm of the room straight ahead of
     * the eyes, centred in view however the rig is turned (a reseat that left
     * the rig askew put one under the system bar, off to the side).
     */
    private _xrGazePoint;
    private _presentRingAt;
    private _xrRingPointer;
    private _radialPointerOn;
    /** The scene's presses and releases, to the radial host (flat and headset alike). */
    private _radialPointer;
    private _skyMesh;
    addDebugSource(source: DebugPanelSource): () => void;
    private _errors;
    private _errorCaptureOff;
    /**
     * A node that is its own ancestor, if the scene has one: the names round the
     * loop. Babylon does not refuse such a parent, and the next `setEnabled` or
     * `dispose` anywhere on the loop recurses until the stack runs out (#3135).
     */
    private _parentCycle;
    private _cycleReported;
    private _reportParentCycle;
    private _installErrorCapture;
    private _debugRing;
    private _debugCapture;
    private _debugFrame;
    /** Monotone frame counter for ordering diagnostic events (NOT a clock). */
    get debugFrame(): number;
    /** The captured diagnostic events, oldest first. Read over haltija/DevTools. */
    get debugLog(): ReadonlyArray<Record<string, unknown>>;
    /** Arm (or, with on=false, disarm) diagnostic capture for a tag. */
    debugCapture(tag: string, on?: boolean): void;
    /** Record a diagnostic event if its tag is armed. Cheap no-op otherwise. */
    logDebug(tag: string, event: Record<string, unknown>): void;
    private _sourceRows;
    /**
     * ICON-BAR GADGETS — items that FLIP something rather than expanding a
     * readout. Same bar as the debug tools (one row of small icons, one UI in
     * both presentations), different job.
     *
     * The glass gamepad's fade is production-correct and development-hostile: as
     * soon as a mouse or trackpad is present it goes away and doesn't come back,
     * so checking it on a laptop meant switching Chrome into responsive mode.
     * This is the one-tap way back, and it works in a headset too.
     */
    private _panelGadgets;
    /** Popups currently open, by tool id — see `_syncDebugPopups`. */
    private _debugPopups;
    private _rebuildingXrPanel;
    /** The live rows each open popup registered, so closing can retire them. */
    private _popupLive;
    /**
     * The live flat panel's SVG, if the panel is open.
     *
     * Not held on a field, because the panel is REBUILT on every structural
     * change — a stored reference would be a handle to a detached element, which
     * is the same class of bug as the orphaned observers in `B3dChild`. Asking
     * the host each time cannot go stale.
     */
    /** The in-scene panel, while a session is running. See `_attachXrPanel`. */
    private _xrPanelEl;
    /** The XR rig node: the camera's parent, and what a vehicle carries. */
    private _xrRig;
    private _livePanelEl;
    /**
     * Open and close debug popups so they match `_debugOpen`.
     *
     * Driven from the SET rather than from the click, so the icon's active state
     * and the popup cannot drift apart — including when a popup is dismissed from
     * outside, which clears the flag on its way out.
     *
     * There used to be an `afterRebuild` flag that dropped every handle on the
     * floor, because a repaint replaced the panel's SVG and took the popup layers
     * with it. It does not any more — `_openScenePanel` re-appends the holders —
     * so this is now purely a reconciliation and can run after any repaint.
     */
    private _syncDebugPopups;
    /**
     * Forget a popup: its handle, and the live rows it registered.
     *
     * The rows matter — without this the ticker keeps rewriting text nodes that
     * are no longer on screen, and the list grows by a block every time the popup
     * is reopened.
     */
    private _retirePopup;
    private _debugTools;
    private _startLiveDebug;
    private _perfReadoutRows;
    /**
     * The icon-bar items — diagnostics first, then gadgets.
     *
     * ONE list, two presentations, which is the panel's standing contract. Flat,
     * these render as small round buttons in the panel's header beside the close
     * button; in XR they render as an `iconBar3d` row, because a headset has no
     * DOM header to put them in. Same items, same handlers, different layout —
     * that is presentation, not divergence. What must never happen is the LIST
     * differing between the two.
     *
     * They moved out of the flat panel BODY because a full-width row per toggle
     * is a lot of panel for a thing you press once: "the graph button in the
     * standard panel is a waste of space" (Tonio).
     */
    private _barItems;
    private _disposeWidgets;
    private _builtWidgets;
    private _foldSections;
    private _panelWidgets;
    private _installXrRafPump;
    connectedCallback(): void;
    /** Request (or stop requesting) the layers feature with multiview, for the next session. */
    private _applyXrMultiview;
    /** Request (or stop requesting) WebXR anchors, for the next session. */
    private _applyXrAnchors;
    private _roomAnchors;
    /**
     * Pin a node to a place in the real room: `point` (and `rotation`, a world
     * turn) as the scene shows it now. The node stays on that place however
     * you are moved or scaled; parent a panel or a mesh to it. Needs a session
     * with anchors (`xr-anchors="on"`, and a browser that has them); resolves
     * null otherwise. Pins go with the session.
     */
    pinInRoom(point: BABYLON.Vector3, rotation?: BABYLON.Quaternion): Promise<RoomPin | null>;
    /** What multiview is doing: off, asked for, or drawing. */
    private _multiviewState;
    /**
     * In a session, show `centre` a step ahead of you at chest height, `radius`
     * world units as `across` metres (default 0.75: something a metre and a half
     * wide), by moving and scaling the VIEWER (WebXR's worldScalingFactor). The
     * scene is untouched. The default AR session frames what the flat view was
     * looking at; call it again (on `xrenter`, or from a "look at") to choose.
     * `ms` eases there from what is in front of you now (the camera glides
     * rather than jumps); 0 (the default) goes at once. `height` puts the centre
     * that many metres over your floor instead of `above` below your eyes: with
     * `across` equal to `radius` (life size) and `height` the centre's height
     * over its ground, a thing stands on your floor.
     */
    xrFrame(centre: {
        x: number;
        y: number;
        z: number;
    }, radius: number, opts?: {
        across?: number;
        distance?: number;
        above?: number;
        height?: number;
        ms?: number;
    }): void;
    /**
     * The headset was recentred: what `xrFrame` framed goes ahead of you again.
     * Not once you have walked, turned or dragged it somewhere: that is yours.
     */
    private _xrReframe;
    /** The session Enter VR starts: AR where passthrough is asked for and offered. */
    private _xrSessionMode;
    /** Start a session (`mode`, else what Enter VR starts), or end the one running. */
    private _enterXr;
    private _xrModeMenu;
    private _syncXrModeMenu;
    /**
     * Passthrough: the room is the backdrop. The clear colour goes transparent
     * and every sky mesh (they are `infiniteDistance`) is hidden for the session;
     * the skybox stops writing the clear colour while `passthrough` is set.
     */
    private _enterPassthrough;
    private _setupXR;
    private _startDefaultXrExperience;
    private _makePanel;
    private _setupNameplates;
    private _scanNameplates;
    private _fullscreenWired;
    private _setupFullscreen;
    private _fullscreenOff;
    private _zoomBlocked;
    private _blockPageZoom;
    private _setupScenePanel;
    /**
     * Open the flat scene panel: a header row of small round buttons pinned
     * top-right — the icon-bar items, then close — over the panel body.
     *
     * The toggles used to be a full-width `iconBar3d` row inside the body, which
     * spent a whole row of a small panel on things you press once. They are the
     * same items either way (`_barItems`); only the flat LAYOUT changed.
     */
    private _flatScenePanel;
    private _flatPanelSpot;
    private _scenePanelOpen;
    private _disposeFlatScenePanel;
    private _syncGamepadCover;
    private _holdPanelEvents;
    /** The panel pressed or opened last: `'settings'` or a system panel's key. */
    private _panelFocus;
    private _openFlatScenePanel;
    /** The flat settings panel's popups go on their own surface in front of it. */
    private _attachFlatLayer;
    private _openScenePanel;
    private _assistive;
    /** Has anyone used the scene's assistive surface (so it is being kept up)? */
    get assistive(): boolean;
    private _goAssistive;
    private _holdSideways;
    private _pressedAt;
    private _notePointer;
    private _focusAtBlur;
    private _noteWindowBlur;
    private _wakeOnFocus;
    private _traceBuffer;
    private _traceInput;
    private _traceOff;
    private _wakeOnClick;
    private _ariaMirror;
    private _syncAriaMirror;
    private _panelToHost;
    private _disposeAriaMirror;
    private _panelHeightKey;
    private _settledSize;
    private _panelResizeTimer;
    /**
     * The height in CSS pixels a flat system panel's CONTENT has: from its top
     * (under the system bar, or where `panelEl`, its `<tosi-b3d-panel>`, was
     * dragged to) to the bottom of the view, less its title bar. Cap a panel's
     * `maxHeight` with it and rebuild on `resizeend`.
     */
    panelRoom(panelEl?: Element): number;
    private _flatPanelMax;
    private _closeScenePanel;
    agent: '' | 'off' | 'read' | 'on';
    private _agentOff;
    private _checklistOff;
    /** The scene in words, into the canvas's description; `aloud` also speaks it. */
    private _describe;
    private _describeAloud;
    private _sceneTitle;
    private _agentKey;
    private _agentRows;
    private _disposeAgentRows;
    /** The name in this scene's tool names: its id, else its panel title. */
    agentName(): string;
    agentExposure(): AgentExposure | '';
    agentTools(): B3dAgentTool[];
    agentPanelOpen(): boolean;
    agentControls(fresh?: boolean): ControlNode[];
    /** Rebuild the flat scene panel from the current rows, if it's open.
     * Call after async state the panel reflects has changed (e.g. a library loaded,
     * or XR availability / session state) so an already-open panel updates. */
    refreshScenePanel(): void;
    /** The settings panel element showing now, in whichever presentation. */
    private _livePanel;
    private _held;
    private _whenReleased;
    private _setupGamepad;
    /** No pad over the spinner: hidden until the scene is revealed. */
    private _holdGamepadForLoading;
    private _xrToolbar;
    /** The Headset view editor, while it is open (headset only). */
    private _viewEditor;
    private _openViewEditor;
    /** The VR toolbar's SVG while a session has one (for tests and tools). */
    private _xrBarSvg;
    /** The headset's system bar while a session has one. */
    private _xrBar;
    /**
     * In a headset, close the settings panel and the one-at-a-time system
     * panels (a press on nothing while they show). True if any closed. A
     * panel that stays beside others (`exclusive: false`, a HUD, a tool) stays.
     */
    private _dismissXrPanels;
    /** Where the headset's system bar is (degrees up) and half its height. */
    private _xrBarElev;
    private _xrBarHalfDeg;
    /** Half the headset's system bar's width, in degrees. */
    private _xrBarHalfWideDeg;
    /** A panel's middle (in the eye frame) moved down out from behind the headset's bar, if it was behind it. */
    private _clearOfXrBar;
    /** How far down the headset's view reaches, looking level (degrees). */
    private _xrViewBottomDeg;
    /** Half the headset's shared view across, looking level (degrees). */
    private _xrViewHalfWideDeg;
    private _xrLayoutSeat;
    /**
     * Lay the open system panels out again in a headset (the view measured,
     * a host re-stacking them), except those a person put somewhere.
     */
    private _reseatXrSystemPanels;
    private _attachXrPanel;
    disconnectedCallback(): void;
    private _teardownTimer;
    /** The canvas's context was lost by teardown — see `connectedCallback`. */
    private _canvasSpent;
    /** True once the scene has first appeared (it dispatches `shown` then). */
    shown: boolean;
    /** The audio held until the scene is first shown (see reveal). */
    private _audioHold;
    private _releaseAudio;
    private _audioUnmute;
    private _teardown;
    /**
     * Bring the SSAO pipeline in line with the `ssao*` attributes, the device
     * tier, the XR state and the active camera. Cheap when nothing changed, so it
     * is called from every place one of those can change.
     */
    private _applySsao;
    private _panelIconKey;
    private _applyPanelIcon;
    render(): void;
}
export declare const b3d: import("tosijs").ElementCreator<B3d>;
export {};
//# sourceMappingURL=tosi-b3d.d.ts.map