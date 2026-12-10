import * as BABYLON from '@babylonjs/core';
export interface ViewComfortEditorOptions {
    /** The XR camera: where the head is and what it measures. */
    camera: BABYLON.Camera;
    /** The scene the editor is drawn and pressed in (the UI panel layer). */
    drawScene: BABYLON.Scene;
    /**
     * World units to a metre of the room: the session's `worldScalingFactor`.
     * In passthrough you are scaled to the scene, and a box one unit away was
     * drawn a few centimetres from the eyes.
     */
    scale?: number;
    /** Save or Cancel was pressed (the editor has closed itself). */
    handleDone?: () => void;
    /**
     * Face this way was pressed: take where the head faces as forward and lay
     * the headset UI out there (the host's re-seat). The box turns there too.
     */
    handleRecentre?: () => void;
}
export interface ViewComfortEditor {
    dispose(): void;
}
/**
 * Open the Headset view editor ahead of the head. It stays until Save or
 * Cancel (or `dispose`, which cancels).
 */
export declare function openViewComfortEditor(options: ViewComfortEditorOptions): ViewComfortEditor;
//# sourceMappingURL=view-comfort-editor.d.ts.map