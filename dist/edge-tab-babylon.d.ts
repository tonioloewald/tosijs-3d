import * as BABYLON from '@babylonjs/core';
import { type TangentBounds } from './edge-tab.js';
export interface EdgeTabOptions {
    /** What the header says: the panel's title. */
    title?: string;
    /** An `svgIcons` name drawn before the title (or alone, with no title). */
    icon?: string;
    /** A tap on the tab. */
    handleTap?: () => void;
    /** The scene the tab is drawn and pressed in (a panel layer). Default `scene`. */
    drawScene?: BABYLON.Scene;
    /** See `EDGE_TAB_OVERHANG`. */
    overhang?: number;
}
export interface EdgeTab {
    /**
     * Once a frame, with the panel's plane: true while the panel is out of
     * view and drawn as this tab (the caller hides the panel).
     */
    update: (panel: BABYLON.AbstractMesh) => boolean;
    /** Not a tab, whatever the panel does (a drag, a session ending). */
    hide: () => void;
    readonly collapsed: boolean;
    /**
     * After `update`, the least turn (degrees, right and up positive) that
     * would bring the panel into view with `margin` to spare, or null when it
     * cannot fit (see `turnIntoView`).
     */
    intoView: (margin?: number) => {
        azimuthDeg: number;
        elevationDeg: number;
    } | null;
    readonly mesh: BABYLON.Mesh;
    setTitle: (title: string) => void;
    dispose: () => void;
}
/**
 * What `cam` shows, both eyes' shared view in a headset, as tangents along its
 * own axes (so the same whichever way it looks). Null until a headset's eyes
 * have their projections (its first frame), or when it shows nothing.
 */
export declare function headView(cam: BABYLON.Camera): TangentBounds | null;
/**
 * A panel's header at the edge of the view while the panel is out of it. See
 * the edge-tab page.
 */
export declare function attachEdgeTab(scene: BABYLON.Scene, options?: EdgeTabOptions): EdgeTab;
//# sourceMappingURL=edge-tab-babylon.d.ts.map