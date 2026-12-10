export type Pace = 'walk' | 'jog' | 'run';
export declare const PACES: readonly Pace[];
/** The share of running a pace gives: walk none, jog half, run all. */
export declare function paceShare(pace: string): number;
/** The pace after this one (run goes back to walk). */
export declare function nextPace(pace: string): Pace;
/** Start sprinting above this share of full speed… */
export declare const SPRINT_ENTER = 0.8;
/** …and keep sprinting until below this one. */
export declare const SPRINT_LEAVE = 0.7;
export interface ForwardGait {
    state: 'sprint' | 'run' | 'walk';
    /** The clip's speed ratio. */
    scale: number;
    /** Pass back as `wasSprinting` next frame. */
    sprinting: boolean;
}
export declare function forwardGait(speed: number, sprintSpeed: number, wasSprinting: boolean, hasSprint: boolean): ForwardGait;
/** Below this a clip looks frozen, so it plays no slower (a small stick). */
export declare const MIN_CLIP_RATE = 0.3;
/**
 * The speed ratio that makes a clip covering `metresPerSecond` keep up with a
 * body moving at `travel` metres per second, so its feet do not slide.
 */
export declare function clipRate(travel: number, metresPerSecond: number): number;
//# sourceMappingURL=gait.d.ts.map