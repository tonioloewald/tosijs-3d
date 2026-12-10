import * as BABYLON from '@babylonjs/core';
export interface RoomPin {
    /** Posed in the room frame from the anchor, each time the runtime updates it. */
    readonly node: BABYLON.TransformNode;
    /** Babylon's anchor (for its persistent handle, where the browser has them). */
    readonly anchor: BABYLON.IWebXRAnchor;
    /** Stop tracking it, forget the anchor and dispose the node. */
    remove(): void;
}
export interface RoomAnchors {
    /**
     * Pin at a scene point, turned as `rotation` (a world turn), and resolve
     * once the runtime tracks it. Rejects where the browser has no anchors.
     */
    pin(point: BABYLON.Vector3, rotation?: BABYLON.Quaternion): Promise<RoomPin>;
    /** The pins made here and not removed. */
    readonly pins: readonly RoomPin[];
    /** Remove every pin and stop listening. */
    dispose(): void;
}
/** A world pose as the pose of a child of `room` (room metres). */
export declare function roomLocal(room: BABYLON.TransformNode, point: BABYLON.Vector3, rotation?: BABYLON.Quaternion): {
    position: BABYLON.Vector3;
    rotation: BABYLON.Quaternion;
};
/** Pins through `system` (Babylon's anchor feature), posed in the `room` frame. */
export declare function roomAnchors(system: BABYLON.WebXRAnchorSystem, room: BABYLON.TransformNode): RoomAnchors;
//# sourceMappingURL=room-anchor.d.ts.map