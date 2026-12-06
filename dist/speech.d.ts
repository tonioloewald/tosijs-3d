/** What `pickVoice` needs to know of a voice. */
export interface VoiceLike {
    name: string;
    lang: string;
}
/** How good a voice is to speak with: 2 natural, 1 ordinary, 0 an effect or a robot. */
export declare function voiceRank(v: VoiceLike): 0 | 1 | 2;
/**
 * The voice for a speaker: the first of `prefer` the device has (by name,
 * without a "(English (…))" tail), else one of the page language's, else any,
 * the best kind there is; null with none.
 */
export declare function pickVoice<V extends VoiceLike>(name: string, voices: readonly V[], lang?: string, prefer?: readonly string[]): V | null;
/** A speaker's pitch and rate, from their name: near 1, never the same twice by chance. */
export declare function voiceTone(name: string): {
    pitch: number;
    rate: number;
};
/**
 * Let speech through after the page's first touch or key: a browser speaks
 * nothing before one (iOS Safari only after `speak` has run inside one).
 */
export declare function unlockSpeech(): void;
/** Say a line in a speaker's voice (or the first of `prefer` the device has), cutting off whatever was being said. */
export declare function speakLine(text: string, speaker: string, prefer?: readonly string[]): void;
/** Stop speaking. */
export declare function stopSpeaking(): void;
//# sourceMappingURL=speech.d.ts.map