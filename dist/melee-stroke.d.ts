/** Where in a stroke a press restarts, queues or chains (fractions, 0 to 1). */
export interface StrokeRules {
    restartBefore: number;
    queueFrom: number;
    chainFrom: number;
    /** When the blow lands. */
    hitAt: number;
}
export declare const STROKE_RULES: StrokeRules;
/** What a press during a stroke does. */
export type StrokePress = 'start' | 'restart' | 'queue' | 'chain' | 'ignore';
/** What a press does at `progress` (null: no stroke playing). */
export declare function strokePress(progress: number | null, rules?: StrokeRules): StrokePress;
export interface StrokeState {
    /** Seconds into the stroke playing, or null between strokes. */
    t: number | null;
    /** The stroke's length in seconds. */
    duration: number;
    queued: boolean;
    landed: boolean;
    /** Was the trigger down last frame (a press is its edge). */
    held: boolean;
}
export declare const idleStroke: () => StrokeState;
export interface StrokeInput {
    trigger: boolean;
    dt: number;
    /** The clip's length, read when a stroke starts. */
    duration: number;
}
export interface StrokeOutcome {
    state: StrokeState;
    /** A new stroke starts this frame (play the clip from its start). */
    start: boolean;
    /** The blow lands this frame. */
    hit: boolean;
}
/** Advance a stroke by one frame. */
export declare function strokeStep(s: StrokeState, input: StrokeInput, rules?: StrokeRules): StrokeOutcome;
export interface MeleeCandidate<T> {
    item: T;
    x: number;
    z: number;
}
/**
 * What a blow from (x, z), facing `headingDeg` (0 = +z, 90 = +x), reaches:
 * within `reach` metres and `arc` degrees (the whole arc), nearest first.
 */
export declare function meleeTargets<T>(from: {
    x: number;
    z: number;
}, headingDeg: number, candidates: MeleeCandidate<T>[], options: {
    reach: number;
    arc: number;
}): T[];
//# sourceMappingURL=melee-stroke.d.ts.map