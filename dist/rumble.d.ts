/** Two motors, 0…1 each, for `ms` milliseconds. */
export interface RumbleEffect {
    strong: number;
    weak: number;
    ms: number;
}
export declare const RUMBLE: {
    tick: {
        strong: number;
        weak: number;
        ms: number;
    };
    shot: {
        strong: number;
        weak: number;
        ms: number;
    };
    blow: {
        strong: number;
        weak: number;
        ms: number;
    };
    hit: {
        strong: number;
        weak: number;
        ms: number;
    };
    landing: {
        strong: number;
        weak: number;
        ms: number;
    };
    crash: {
        strong: number;
        weak: number;
        ms: number;
    };
};
export type RumbleName = keyof typeof RUMBLE;
/**
 * The effect to play: a name or an effect, scaled by `strength` (0 is off),
 * each motor kept within 0…1. Null when there is nothing to feel.
 */
export declare function rumbleEffect(effect: RumbleName | RumbleEffect, strength?: number): RumbleEffect | null;
/** What a headset's one motor gets: the larger of the two. */
export declare function oneMotor(effect: RumbleEffect): number;
/**
 * Rumble every connected gamepad that can. Returns how many were asked.
 */
export declare function rumblePads(effect: RumbleEffect): number;
//# sourceMappingURL=rumble.d.ts.map