import * as BABYLON from '@babylonjs/core';
import { type PoseBoneChange, type PoseDrag, type PoseMove, type Triple } from './pose-solve.js';
/**
 * A bone marked as one a pose seldom needs: `"pose": "minor"` in its glTF node's
 * `extras`, which Babylon's loader keeps at `metadata.gltf.extras`.
 */
export declare function isMinorBone(node: {
    metadata?: any;
}): boolean;
export interface PoseEditorOptions {
    scene: BABYLON.Scene;
    /** The camera the person looks through: drags happen on a plane facing it. */
    camera: BABYLON.Camera;
    /** The skin's bone nodes. */
    joints: BABYLON.TransformNode[];
    /** The node whose space is the file's (a glTF's `__root__`): moves are recorded in it. */
    model: BABYLON.TransformNode;
    /** The model's largest extent. */
    size: number;
    drag?: PoseDrag;
    /** How many bones a reach bends (2; `Infinity` up to where the limb meets the body). */
    chain?: number;
    /** Each drag on one side turns the other side's bones the same way, mirrored. */
    mirror?: boolean;
    /**
     * Each bone's rest rotation (local, as its node's `rotationQuaternion`):
     * `copyAcross` mirrors turns from rest. A glTF skin's are its bones'
     * `getRestMatrix()`.
     */
    rest?: Map<BABYLON.TransformNode, BABYLON.Quaternion>;
    /** The file's clips: bones marked `follow` read their movement from the one they name. */
    clips?: BABYLON.AnimationGroup[];
    /** Bones drawn small and faint until used; by default the file says (`isMinorBone`). */
    minor?: (node: BABYLON.TransformNode) => boolean;
    /** After each drag (and undo). */
    handleChange?: () => void;
}
export interface PoseEditor {
    drag: PoseDrag;
    /** How many bones a reach bends (2; `Infinity` up to where the limb meets the body). */
    chain: number;
    /** Drags on one side turn the other side too (bones paired by name). */
    mirror: boolean;
    /** The bones changed on this frame: local rotation before and now. */
    changes(): Record<string, PoseBoneChange>;
    /** The drags made on this frame, in order. */
    moves(): PoseMove[];
    /** Put every override back on its bone (after a clip writes its frame). */
    apply(): void;
    /**
     * Forget this frame's changes and put its bones back; `restore` false only
     * forgets them (the clip has already written another frame over them).
     */
    clear(restore?: boolean): void;
    /** Start from changes kept earlier (they replace this frame's). */
    load(changes: Record<string, PoseBoneChange>, moves: PoseMove[]): void;
    /** Take back the last drag; false when there is none. */
    undo(): boolean;
    readonly canUndo: boolean;
    /** A point in the model's space (metres, the file's axes). */
    modelPoint(p: BABYLON.Vector3): Triple;
    /** The move handle on the joint last pressed (Babylon's position gizmo), for a test or an agent. */
    readonly handle: BABYLON.PositionGizmo;
    /** The joint last pressed (`name`, or `name tip`), or null when none is. */
    readonly selected: string | null;
    /** Let go of the joint last pressed: its handle goes and the colours clear. */
    deselect(): void;
    /** Select a joint by name (`name`, or `name tip`) as a press would; false if there is none. */
    select(joint: string): boolean;
    /**
     * Copy the selected (or last moved) dot onto the other side, mirrored: in reach
     * as a target, bending `chain` bones (one step of undo). Null when the dot has no
     * other side or `rest` was not given.
     */
    copyAcross(): PoseCopy | null;
    /** Remove the handles and listeners, and put the bones back. */
    dispose(): void;
}
/** What `copyAcross` did. */
export interface PoseCopy {
    /** The bones on the other side that took the pose, top first (not what follows them). */
    bones: string[];
    /** Whether anything turned (false: that side was already the same). */
    changed: boolean;
    /** How far the other side's joint is from the mirrored place, metres in the model. */
    miss: number;
}
export declare function poseEditor(options: PoseEditorOptions): PoseEditor;
//# sourceMappingURL=pose-editor.d.ts.map