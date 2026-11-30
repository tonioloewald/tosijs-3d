import * as BABYLON from '@babylonjs/core';
import { type B3dSvgPlane } from './b3d-svg-plane.js';
import { chromeLayout } from './popup-chrome.js';
import type { B3d } from './tosi-b3d.js';
export interface PopupSurfaceOptions {
    /** The panel's content. Its viewBox aspect sets the plane's height. */
    svg: SVGSVGElement;
    /**
     * What this popup belongs to. Parented to it, so it travels with it and dies
     * with it. Omit for a popup that is born free.
     */
    opener?: BABYLON.TransformNode | BABYLON.AbstractMesh | null;
    /** World width; height follows the svg's aspect. Default 1. */
    width?: number;
    /** Texture resolution. Default 512 — each surface is a texture, see Budget. */
    resolution?: number;
    /** Position relative to the opener (or world, if there is none). */
    offset?: {
        x?: number;
        y?: number;
        z?: number;
    };
    /**
     * Extra nudge toward the viewer, in world units. Depth is what makes a popup
     * read as "on top" without a z-index. Default 0.02 — enough to beat
     * co-planar z-fighting, small enough not to look detached.
     */
    lift?: number;
    /**
     * Can it be grabbed and moved? Default true.
     *
     * Dragging an OWNED popup moves it relative to its opener; it stays owned
     * and keeps travelling with it. `tearOff()` is how it is let go.
     */
    draggable?: boolean;
    /**
     * Told when it goes because its opener went (Babylon disposes a child with
     * its parent): closed, but nobody dismissed it, so `handleClosed` is not.
     */
    handleGone?: () => void;
    /**
     * Told whenever this popup closes — including from its OWN × glyph.
     *
     * A popup shown in two presentations is ONE popup wearing two faces, and only
     * its opener knows about the other face. Without this, pressing × on the
     * in-scene one closed that plane and left the flat one up, and the opener
     * still believed it had a popup open. Tonio, from a headset: "closing the
     * keyboard using the close button doesn't close it in both contexts… it's
     * just closing that particular panel, which is kind of weird."
     *
     * Fires ONCE — `close()` is idempotent.
     */
    handleClosed?: () => void;
    /**
     * Close on a press that lands on neither this popup nor its opener (a
     * menu). A press on the opener is the opener's: its panel decides.
     */
    dismissOutside?: boolean;
    /**
     * With `dismissOutside`: a press anywhere off it, its opener included,
     * closes it and does nothing else (a key's ring of choices: a tap beside it
     * on the keyboard puts it away rather than typing, and one on the scene does
     * not also close the panel behind).
     */
    spendDismiss?: boolean;
    /**
     * Fraction of the panel's height that acts as the TITLE BAR — the only place
     * a drag starts. Default 0.2; `0` makes the whole panel draggable.
     *
     * A grip rather than the whole surface, because a popup with controls in it
     * needs its own pointer events: if dragging started anywhere, every button
     * press would try to move the panel. Tonio: "indicate you can only drag them
     * by the title bar in case the popup needs pointer stuff".
     */
    gripHeight?: number;
    /** Draw the move / close glyphs into the title bar. Default true — an
     * affordance nobody can see is not an affordance. */
    chrome?: boolean;
    /**
     * A modal blocks pointer interaction with everything BEHIND it until it
     * closes. The camera still moves — a modal owns the UI, not your head, and in
     * a headset you cannot take someone's view away without making them ill.
     */
    modal?: boolean;
    /**
     * A TIP: a tooltip or an info card. Drawn beside what it is about and in
     * front of it, so nothing clips it, but it is not a window: no chrome, no
     * drag, never picked (a ray or a click passes through to what is under it),
     * and outside the popup stack (it neither raises nor dismisses anything).
     */
    tip?: boolean;
    /**
     * Where it was put, even partly off the screen: not moved back into view.
     * For a drawing that means something where it is (a key's ring, centred on
     * the key), whose owner fits it to the screen itself (`screenRoomOn`).
     */
    stay?: boolean;
}
/**
 * Where the screen is on a plane that faces it, as fractions of the plane
 * (u across, v down; past 0 or 1 where the screen runs beyond it), less a
 * margin in CSS pixels. Null with no flat screen (a headset), where nothing
 * frames the view.
 */
export declare function screenRoomOn(mesh: BABYLON.AbstractMesh, margin?: number): {
    left: number;
    top: number;
    right: number;
    bottom: number;
} | null;
export interface PopupSurface {
    /** The plane element (an `AbstractMesh`, so it has x/y/z and rx/ry/rz). */
    plane: B3dSvgPlane;
    /** What it hangs from, if anything. */
    readonly opener?: BABYLON.TransformNode | BABYLON.AbstractMesh | null;
    /** Closed by a press on neither it nor its opener (`dismissOutside`). */
    readonly dismissOutside?: boolean;
    /** A press off it, its opener included, only closes it (`spendDismiss`). */
    readonly spendDismiss?: boolean;
    /** Dispose it. Safe to call twice. */
    close(): void;
    /**
     * Has it closed: closed, or gone with its opener (a panel that closed took
     * its popups with it, and they close too, without `handleClosed`).
     */
    readonly closed: boolean;
    /**
     * Promote to world space, preserving world pose: it stops being owned, stays
     * where it is, and becomes draggable. Idempotent.
     */
    tearOff(): void;
    readonly tornOff: boolean;
    /** Internal: the depth offset currently applied by the stack, so restacking
     * replaces it rather than accumulating. */
    stackLift?: {
        x: number;
        y: number;
        z: number;
    };
    /** Internal: does this one block what is behind it? */
    modal?: boolean;
    /** Internal: the panel's viewBox and the chrome geometry derived from it —
     * shared by the drawing and the hit testing so they cannot disagree. */
    vbWidth: number;
    vbHeight: number;
    chromeLayout: ReturnType<typeof chromeLayout>;
    /** Internal: no chrome and no drag, so every press on it is its content's. */
    bare?: boolean;
    /** Internal: start the move gesture (called after the grip hit test). */
    /**
     * Internal: start a drag, grabbing at `pickedPoint` so the panel keeps the
     * offset you grabbed it by instead of jumping to centre on the pointer.
     */
    beginDrag(pointerId: number, pickedPoint?: BABYLON.Vector3, ray?: BABYLON.Ray): void;
    /** Internal: end it on pointerup — the behaviour's own release is disabled. */
    endDrag(): void;
    /** Bring this popup to the front of the stack. */
    toFront(): void;
}
/**
 * Make everything behind the topmost modal un-pickable, and restore it when the
 * modal goes away.
 *
 * ⚠️ The obvious implementation is to cancel the pointer event
 * (`skipOnPointerObservable = true`) when the press is not on the modal. I did
 * that first and it BROKE MOUSE CONTROL: Babylon's camera pointer inputs route
 * through `onPointerObservable` too, so cancelling there kills orbit along with
 * the UI. Tonio, immediately: "I can only rotate the view in some places. Other
 * places mouse doesn't work at all."
 *
 * So the block is expressed as what it actually means — those panels are not
 * targets right now — instead of as a veto over the whole pointer pipeline. The
 * camera is untouched, which matters more in a headset than anywhere: a modal
 * owns the UI, not your head, and freezing someone's view is how you make them
 * ill.
 */
/**
 * WHO IS PICKABLE while a modal is open — the pure decision, extracted so the
 * rule can be tested without a scene.
 *
 * `true` for everything when no modal is open (which is what makes `close()`
 * restore the stack — regress that and every popup becomes permanently
 * untargetable while the camera still works, which reads as "the UI died").
 * With a modal open, only the FIRST modal in the list is pickable.
 */
export declare function modalPickable(popups: {
    modal?: boolean;
}[]): boolean[];
export declare function openPopup(owner: B3d, opts: PopupSurfaceOptions): PopupSurface;
//# sourceMappingURL=popup-surface.d.ts.map