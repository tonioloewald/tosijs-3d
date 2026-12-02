import type { GlbClip, GlbClipSource } from './glb-clips.js';
/**
 * The part of `clip` between `from` and `to` (seconds, clamped to the clip),
 * as a clip of its own that starts at 0. Its keys are the clip's own keys
 * between, plus the values at both ends.
 */
export declare function trimClip(clip: GlbClip, from: number, to: number, name?: string): GlbClip;
/**
 * One moment of `clip` as a clip that holds it: a POSE. Two keys a frame
 * apart, the same, so it plays and loops as any clip does.
 */
export declare function clipFrame(clip: GlbClip, t: number, name?: string): GlbClip;
export interface BestLoopOptions {
    /** The trim's start now, seconds (default the clip's start). */
    from?: number;
    /** The trim's end now, seconds (default the clip's end). */
    to?: number;
    /** How far either end may move, seconds (default 0.5). */
    reach?: number;
    /** The loop's shortest length, seconds (default 0.5). */
    minLength?: number;
    /** Frames a second searched (default 30). */
    fps?: number;
    /** Radians of joint angle a metre a second of hip velocity counts as (default 2). */
    velocityWeight?: number;
    /** Radians of joint angle a radian a second of a joint's turning counts as (default 0.1). */
    turnWeight?: number;
}
/**
 * The best place to cut a loop near a trim: the frames within `reach` of each
 * end whose poses are closest (summed joint angles, how each joint is turning,
 * and the hips' velocity). `cost` is that distance, in radians (0: the seam is
 * invisible). Matching the turning as well as the angle is what keeps an arm
 * that passes the same angle on its way back from reading as a seam.
 */
export declare function bestLoop(source: GlbClipSource, clip: GlbClip, options?: BestLoopOptions): {
    from: number;
    to: number;
    cost: number;
};
/**
 * `clip` made to loop: its last `seconds` cross-fade into its first, so the
 * end flows into the start. The result starts where the fade's head ends, and
 * is `seconds` shorter. `seconds` is at most a third of the clip.
 */
export declare function loopBlend(source: GlbClipSource, clip: GlbClip, seconds: number, name?: string): GlbClip;
//# sourceMappingURL=clip-edit.d.ts.map