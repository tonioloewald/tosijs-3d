/*#
# speech

Lines spoken by the browser (the Web Speech API), for a conversation whose
lines have no recordings: `<tosi-b3d-conversation voice="on">` speaks what the
other speaker says. Each speaker keeps one voice and pitch, picked from the
device's voices by their name, so the guide sounds the same every visit on one
device (voices differ between devices: a recording is the way to sound the
same everywhere).

A browser speaks only after the page has been touched or a key pressed;
`unlockSpeech()` waits for that and lets the first line through, and a line
before it is silent (its balloon still shows it).

A page can cast its speakers: `voice="Daniel, Google UK English Male"` tries
those voices first (Apple's, then Google's), and a name the device does not
have falls through to the pick.

`pickVoice(name, voices, lang, prefer)` is the pure choice: voices in the page's
language first (by its first part, `en` for `en-GB`), then the rest; among
those the most natural kind there is (`voiceRank`: a sound effect or a 1990s
robot voice only when there is nothing else); one per name, stable while the
list is the same.
*/
/*{ "parent": "b3d-conversation" }*/
import { sendDebug } from './debug-sink.js';
function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}
/*
NOT EVERY VOICE IS A VOICE. Apple's systems list sound effects among their
voices (a sheep, bells, an organ, a whisper) and the robot voices of the
1990s (Fred, Ralph), in English, and a guide picked the sheep, then Fred. So
voices are ranked: natural ones first (a platform's neural, enhanced or
online voices, and Apple's and Google's everyday ones), then ordinary ones,
never the effects or the robots unless there is nothing else.
*/
const NOT_VOICES = new Set([
    'agnes',
    'albert',
    'bad news',
    'bahh',
    'bells',
    'boing',
    'bruce',
    'bubbles',
    'cellos',
    'deranged',
    'fred',
    'good news',
    'hysterical',
    'jester',
    'junior',
    'kathy',
    'organ',
    'pipe organ',
    'princess',
    'ralph',
    'superstar',
    'trinoids',
    'vicki',
    'whisper',
    'wobble',
    'zarvox',
]);
const NATURAL = new Set([
    'aaron',
    'allison',
    'alex',
    'ava',
    'daniel',
    'evan',
    'fiona',
    'karen',
    'kate',
    'moira',
    'nicky',
    'oliver',
    'rishi',
    'samantha',
    'serena',
    'susan',
    'tessa',
    'tom',
    'veena',
    'zoe',
]);
const NATURAL_WORDS = /\b(google|natural|neural|premium|enhanced|online|siri)\b/i;
const bare = (v) => v.name
    .toLowerCase()
    .replace(/\s*\(.*\)\s*$/, '')
    .trim();
/** How good a voice is to speak with: 2 natural, 1 ordinary, 0 an effect or a robot. */
export function voiceRank(v) {
    const n = bare(v);
    if (NOT_VOICES.has(n))
        return 0;
    if (NATURAL.has(n) || NATURAL_WORDS.test(v.name))
        return 2;
    return 1;
}
/**
 * The voice for a speaker: the first of `prefer` the device has (by name,
 * without a "(English (…))" tail), else one of the page language's, else any,
 * the best kind there is; null with none.
 */
export function pickVoice(name, voices, lang = 'en', prefer = []) {
    if (voices.length === 0)
        return null;
    for (const want of prefer) {
        const w = want.trim().toLowerCase();
        const found = voices.find((v) => bare(v) === w || v.name.toLowerCase() === w);
        if (found != null)
            return found;
    }
    const base = lang.toLowerCase().split('-')[0];
    const mine = voices.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === base);
    const inLang = mine.length > 0 ? mine : voices;
    const best = Math.max(...inLang.map(voiceRank));
    const from = inLang.filter((v) => voiceRank(v) === best);
    return from[hash(name) % from.length];
}
/** A speaker's pitch and rate, from their name: near 1, never the same twice by chance. */
export function voiceTone(name) {
    const h = hash(`${name}#tone`);
    return {
        pitch: 0.85 + ((h & 0xff) / 255) * 0.3,
        rate: 0.95 + (((h >> 8) & 0xff) / 255) * 0.1,
    };
}
const synth = () => typeof window !== 'undefined' && 'speechSynthesis' in window
    ? window.speechSynthesis
    : null;
let unlocked = false;
let unlocking = false;
/*
WHICH EVENTS COUNT. A browser lets a page speak after an event that is the
person's own act, and for a touch that is the finger LIFTING (pointerup,
touchend, click), not landing: an iPhone ignored speech unlocked on
pointerdown, while a mouse (whose press counts) worked. So all of them are
listened for, and the first that comes speaks a silent word inside it.
*/
const ACTS = ['pointerup', 'touchend', 'click', 'keydown'];
/**
 * Let speech through after the page's first touch or key: a browser speaks
 * nothing before one (iOS Safari only after `speak` has run inside one).
 */
export function unlockSpeech() {
    const s = synth();
    if (s == null || unlocked || unlocking)
        return;
    unlocking = true;
    const go = () => {
        for (const e of ACTS)
            window.removeEventListener(e, go, true);
        unlocked = true;
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        s.speak(u);
        sendDebug('speech', { unlocked: true, voices: s.getVoices().length });
    };
    for (const e of ACTS)
        window.addEventListener(e, go, true);
}
/** Say a line in a speaker's voice (or the first of `prefer` the device has), cutting off whatever was being said. */
export function speakLine(text, speaker, prefer = []) {
    const s = synth();
    if (s == null || text.trim() === '')
        return;
    // Cancelling when nothing is queued can swallow the next line (Safari).
    if (s.speaking || s.pending)
        s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const lang = document.documentElement.lang || navigator.language || 'en';
    const voice = pickVoice(speaker, s.getVoices(), lang, prefer);
    if (voice != null)
        u.voice = voice;
    u.lang = voice?.lang ?? lang;
    const { pitch, rate } = voiceTone(speaker);
    u.pitch = pitch;
    u.rate = rate;
    // What happened, for a device that cannot be watched (the dev server's
    // debug sink; nothing is sent anywhere else).
    u.onerror = (e) => sendDebug('speech', {
        error: e.error,
        speaker,
        voice: voice?.name ?? null,
        unlocked,
    });
    u.onstart = () => sendDebug('speech', { started: speaker, voice: voice?.name ?? null });
    s.speak(u);
}
/** Stop speaking. */
export function stopSpeaking() {
    const s = synth();
    if (s != null && (s.speaking || s.pending))
        s.cancel();
}
//# sourceMappingURL=speech.js.map