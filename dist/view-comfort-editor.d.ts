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
    /** Done was pressed (the editor has closed itself). */
    handleDone?: () => void;
}
export interface ViewComfortEditor {
    dispose(): void;
}
/**
 * Open the Headset view editor ahead of the head. It stays until Done (or
 * `dispose`).
 */
export declare function openViewComfortEditor(options: ViewComfortEditorOptions): ViewComfortEditor;
//# sourceMappingURL=view-comfort-editor.d.ts.map