import * as BABYLON from '@babylonjs/core';
import { type SpringChain, type SpringParams } from './spring-chain.js';
import type { HeatBone, SkinWeights } from './bone-heat.js';
import type { SpringChainIn } from './spring-vrm.js';
export interface SpringBoneCollider {
    node: BABYLON.TransformNode;
    radius: number;
    /** World-space offset from the node (e.g. up to the middle of a skull). */
    offset?: BABYLON.Vector3;
}
export interface SpringBones {
    /** The chain's joints, one per point; the last is the tip. */
    nodes: BABYLON.TransformNode[];
    /** Live: change and the next frame uses it. */
    params: SpringParams;
    chain: SpringChain;
    /** A tube around the chain, skinned to it. */
    skinTube(options?: {
        radius?: number;
        tipRadius?: number;
        sides?: number;
        boneHeat?: (p: ArrayLike<number>, i: ArrayLike<number>, b: HeatBone[]) => SkinWeights;
    }): BABYLON.Mesh;
    /** Back to the rest shape (after a teleport). */
    reset(): void;
    /**
     * Hold the chain where it is: no simulation while true (an editor's rest
     * pose). It picks up from its rest shape when set false again.
     */
    paused: boolean;
    dispose(): void;
}
/**
 * Hang a simulated chain from `anchor` through `points` (world, rest pose):
 * one new TransformNode per point, each under the one before.
 */
export declare function springBones(scene: BABYLON.Scene, anchor: BABYLON.TransformNode, points: readonly BABYLON.Vector3[], options?: {
    params?: Partial<SpringParams>;
    colliders?: SpringBoneCollider[];
}): SpringBones;
/**
 * Simulate an EXISTING chain of nodes (a tail or hair a rig already has):
 * each node the parent of the next, the first's parent the anchor the chain
 * hangs from, the last the tip. Rest rotations are kept: the simulation
 * only swings each bone away from its own rest direction.
 *
 * With `follow`, the spring's target is the pose the clip gives the chain
 * each frame, so a tail a clip lifts and lashes still lags, overshoots and
 * settles; paused, or over, the clip's last pose stays the target. A joint the
 * clip does not key aims at its rest.
 */
export declare function springNodes(scene: BABYLON.Scene, nodes: BABYLON.TransformNode[], options?: {
    params?: Partial<SpringParams>;
    colliders?: SpringBoneCollider[];
    follow?: boolean;
}): SpringBones;
/**
 * Put a file's springs (`readSpringChains`) on a loaded model: each `bones`
 * chain's joints found by name among `nodes` (a container's transformNodes),
 * simulated with `springNodes`. With `follow`, a chain follows the pose its
 * clip gives it and adds the lag (a tail a clip lashes, ears a clip leaves
 * alone). Strands (`kind: 'strand'`) are made by rig recipes, not here. An
 * instantiated copy's nodes ("Clone of tail.1") are found by their own names;
 * a chain whose joints are not there is left out, with a warning.
 */
export declare function springChainsOn(scene: BABYLON.Scene, nodes: readonly BABYLON.TransformNode[], chains: readonly SpringChainIn[], options?: {
    follow?: boolean;
}): SpringBones[];
//# sourceMappingURL=spring-chain-babylon.d.ts.map