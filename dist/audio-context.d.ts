/** The shared context in whatever state it is (made on first ask), or null where there is none. */
export declare function audioContext(): AudioContext | null;
/** The context if one has been made, without making one. */
export declare function currentAudio(): AudioContext | null;
/**
 * Silence the effect voices until the release is called: a scene holds them
 * while its loading spinner is up, so nothing is heard before anything is
 * seen. Voices are not started while held, and the context is suspended.
 */
export declare function holdEffectAudio(): () => void;
/** The shared audio context, running, or null (no audio yet, held, or none). */
export declare function effectAudio(): AudioContext | null;
/** Start the shared context inside the page's first touch or key (an iPhone needs it started there). */
export declare function unlockAudio(): void;
/** A recording, fetched and decoded once per URL; null if it cannot be. */
export declare function loadClip(url: string): Promise<AudioBuffer | null>;
/** A recording `loadClip` has finished decoding, or null. */
export declare function clipNow(url: string): AudioBuffer | null;
/** A point in the scene, in metres (Babylon's frame: left-handed). */
export interface AudioPoint {
    x: number;
    y: number;
    z: number;
}
/** Put the page's ears at `p`, facing `forward` with `up` (scene vectors), eased over `ease` seconds (0: at once). */
export declare function listenAt(p: AudioPoint, forward: AudioPoint, up: AudioPoint, ease?: number): void;
/** A recording playing; `stop()` fades it out quickly. */
export interface PlayingClip {
    stop(): void;
    /** Where it is heard from, for a clip played `at` a point (eased, so a walk does not click). */
    place(p: AudioPoint): void;
}
/**
 * Play a decoded recording now, if audio is running (and not held); null
 * otherwise. With `at`, it is heard from that point: full level within
 * `refDistance` metres (default 3), half at twice that.
 */
export declare function playClip(buffer: AudioBuffer, options?: {
    at?: AudioPoint;
    refDistance?: number;
}): PlayingClip | null;
//# sourceMappingURL=audio-context.d.ts.map