import type { VirtualGamepad } from './virtual-gamepad.js';
import { type RadialItem, type RadialLook } from './radial-menu.js';
export type DpadDirection = 'down' | 'left' | 'right';
export interface DpadAction {
    /** A quick press. */
    tap?: () => void;
    /** What a hold opens: read each time. Empty or absent: a hold is a tap. */
    menu?: () => RadialItem[];
    /** Shown in the middle of the ring. */
    title?: string;
    /** An item was picked from the ring. */
    handleSelect?: (item: RadialItem, index: number) => void;
}
export interface HoldAction extends DpadAction {
    /** A keyboard key (a `KeyboardEvent.code`) that does the same. */
    key?: string;
}
export interface RadialMenuOptions {
    items: RadialItem[];
    title?: string;
    /**
     * How the ring is drawn: a key's ring passes its character as the
     * `centre`, as the keyboard's own ring draws it, so a pad's hold on a key
     * shows the ring a pointer's hold does.
     */
    look?: RadialLook;
    /**
     * Flat, its height on screen in CSS pixels (default `RADIAL_SIZE`): a key's
     * ring is drawn the size of the pointer's ring on that key.
     */
    size?: number;
    handleSelect?: (item: RadialItem, index: number) => void;
    /** Told when it closes, picked or not. */
    handleClose?: () => void;
    /**
     * Opened by a pointer press (its client x, y): the ring stays open while the
     * pointer is held, the direction you drag from this point lights a slice,
     * and letting go picks it. Pass it from a `pointerdown` handler.
     */
    pointer?: {
        x: number;
        y: number;
    };
}
/** What holds a ring open: letting go of it picks. */
export interface RadialHold {
    button?: keyof VirtualGamepad;
    key?: string;
    /** The pointer (a mouse button, a finger, a headset's trigger). */
    pointer?: boolean;
    /** Anything else that holds it (a headset's two grips): read each frame. */
    test?: () => boolean;
}
/**
 * What a press and hold on a mesh does: a tap, and a ring on a hold. Each is
 * told the mesh pressed, so one action can serve many meshes (every piece in
 * an editor, rebuilt on each edit).
 */
export interface MeshHoldAction<M = unknown> {
    /** A quick press on `mesh`. */
    tap?: (mesh: M) => void;
    /** What a hold on `mesh` opens: read when it opens. Empty or absent: a tap. */
    menu?: (mesh: M) => RadialItem[];
    /** Shown in the middle of the ring (or worked out from the mesh held). */
    title?: string | ((mesh: M) => string | undefined);
    /** An item was picked from the ring opened on `mesh`. */
    handleSelect?: (item: RadialItem, index: number, mesh: M) => void;
}
/** What the host needs from its scene. */
export interface RadialScene {
    readonly hasInputFocus: boolean;
    readonly xrActive: boolean;
    /**
     * Does the panels' gamepad UI own this button now? Then a hold on it waits:
     * the D-pad moves the focus in a panel, and must not also cycle weapons.
     */
    uiOwns(button: keyof VirtualGamepad): boolean;
    /**
     * Show an SVG over the scene, centred on `at` (client x, y) when given, else
     * in the middle; returns its close.
     */
    present(svg: SVGSVGElement, height: number, at?: {
        x: number;
        y: number;
    } | null, xrAt?: unknown): (() => void) | null;
    /**
     * In a headset: where a ring not opened by a press is drawn (a hold, a
     * grips chord, code): straight ahead of the eyes as it opens, so it is in
     * view however the rig is turned. Opaque to this module, like `xrAt`.
     */
    xrGazePoint?: () => unknown;
    /**
     * In a headset: where the press that is opening a ring landed (opaque to
     * the host, handed back to `present`), or null to hang it ahead.
     */
    xrPressPoint?(): unknown;
    /**
     * In a headset, the pressing controller's ray where it meets the ring on
     * show, in the ring's drawing units from its middle (+y down), or null.
     */
    xrPointer?(): {
        x: number;
        y: number;
    } | null;
    /**
     * In a headset, is a controller's trigger down? The press that opens a ring
     * on a panel goes to the panel's layer, so the scene never hears its
     * release: the trigger itself is the only reliable word.
     */
    xrTriggerHeld?(): boolean;
    /** The canvas (pointer picking, flat). */
    canvas(): HTMLCanvasElement | null;
    /** The headset's controllers' gamepads (either thumbstick points). */
    xrGamepads(): Gamepad[];
    /**
     * In a headset, the controllers as a pad (A/B on the right, X/Y on the
     * left, grips as bumpers), with the buttons a ring owns still down: what a
     * button's hold reads there (a headset has no D-pad).
     */
    xrPad?(): VirtualGamepad | null;
    rumble(name: 'tick'): void;
}
/** How long resting on a sub-ring item opens it (or on back goes back), ms. */
export declare const RADIAL_DWELL_MS = 500;
/** Is this a sub-ring's back slice (added by the host)? */
export declare const isRadialBack: (item: RadialItem | undefined) => boolean;
export declare function withBack(items: RadialItem[]): RadialItem[];
export declare const RADIAL_BLINK_MS: number;
export declare class RadialHost {
    private scene;
    private holds;
    private keys;
    private src;
    private open;
    private pointer;
    private offWindow;
    /** Is the pointer pressed (any button, a finger, a headset's trigger)? */
    private pointerHeld;
    /** The pointer's last client position (flat). */
    private client;
    /** Where a pointer-held ring was opened (client): it picks by the drag from here. */
    private origin;
    private meshHolds;
    /** Did a ring take the latest press (opened by it, or pressed on it)? */
    private tookPress;
    /** A press on a mesh with a hold, waiting to become a tap or a ring. */
    private pending;
    constructor(scene: RadialScene);
    /**
     * Give `button` a tap and, on a hold, a ring (`menu`). While set, the game
     * reads the button as up. Returns its undo.
     */
    setHold(button: keyof VirtualGamepad, action: HoldAction): () => void;
    setDpad(dir: DpadDirection, action: DpadAction): () => void;
    /**
     * A press and hold on a mesh (any for which `test` is true) opens a ring
     * held by the pointer: drag toward a slice and let go. A quick press is
     * `tap`; a press that moves first is left alone (it is turning the view).
     * Returns its undo.
     */
    setMeshHold(test: (mesh: unknown) => boolean, action: MeshHoldAction): () => void;
    /** The scene's pointer: a press (on `mesh`, if any) or a release. */
    scenePointer(kind: 'down' | 'up', mesh?: unknown, at?: {
        x: number;
        y: number;
    } | null): void;
    /** Open a ring held by the pointer pressed now: it picks by the drag from here. */
    openAtPointer(opts: RadialMenuOptions): () => void;
    /**
     * Open a ring; `at` (client x, y) is where a pointer opened it: it is drawn
     * there. `opener` is what opened it, when nothing holds it (two grips let go
     * at once): pressed again, it holds the ring, and letting go picks.
     */
    openMenu(opts: RadialMenuOptions, heldBy?: RadialHold | null, at?: {
        x: number;
        y: number;
    } | null, opener?: RadialHold | null): () => void;
    /** Draw `open`'s level (in place of what showed), where it was. */
    private show;
    private descend;
    /** Back up a level (at the top: dismiss). `released`: what held it was let go. */
    back(released?: boolean): void;
    /** Has a page given `button` a hold (`setHold`, `setDpad`, `holdMenu`)? */
    claims(button: keyof VirtualGamepad): boolean;
    /** Is a ring open? */
    get isOpen(): boolean;
    /**
     * Did a ring take the latest press? True when the press opened one (a hold
     * on a mesh, a hold on a panel control) or landed on one already open, until
     * the next press. A host that acts on a release reads it there and stands
     * down. A quick press on a `meshMenu` target is its `tap`, not taken.
     */
    get pressTaken(): boolean;
    /** Is the ring on show held open by the pointer (let go to pick)? */
    get heldByPointer(): boolean;
    /** A pick blinking before it acts (input waits). */
    private blink;
    /**
     * Close the ring, picking item `pick` (-1: nothing) of the level on show.
     * A pick blinks first (`RADIAL_BLINK_MS`); nothing picked closes at once.
     */
    close(pick?: number): void;
    /** What a pick does (or closing with none): a sub-ring, back, or the choice. */
    private act;
    /** Was a headset trigger down last frame (a new press re-holds a sub-ring)? */
    private xrHeldBefore;
    /** Was a stick clicked last frame (a click picks what is lit)? */
    private clickedBefore;
    /** Is what holds the open ring still down (read each frame)? */
    private holding;
    /** Once a frame. */
    tick(): void;
    /** Is the pointer over the hub (within `radius` of the middle)? A click there dismisses. */
    private hubZone;
    dispose(): void;
    private readPad;
    /** The pointing stick as a screen direction (+y down): either stick, the one pushed furthest. */
    private stick;
    private listen;
    /** `flat-ui="dom"`: the drawing over the canvas, centred. */
    private domFallback;
}
//# sourceMappingURL=radial-host.d.ts.map