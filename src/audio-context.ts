/*
THE PAGE'S ONE AUDIO CONTEXT, shared by the effect voices ([[effect-audio]])
and recorded lines (a conversation's `audio`). A browser runs it only after a
person's act: elsewhere any later moment will do, but an iPhone starts it only
inside the touch or key event itself, so `unlockAudio()` starts it there.

Recordings (`loadClip`, `playClip`) are decoded once per URL and played
through it, so every line of a talk plays on an iPhone, not just the one the
touch started. A clip played `at` a point is heard from there (HRTF), from
where the page's ears are (`listenAt`: the camera, which in a headset is the
head).
*/

import { realNow } from './clock.js'

let ctx: AudioContext | null = null
// When the next resume may be tried. Callers ask every frame, and an iPhone
// whose audio device will not start rejects every attempt.
let nextResume = 0

function tryResume(c: AudioContext) {
  const now = realNow()
  if (now < nextResume) return
  nextResume = now + 1000
  c.resume().catch(() => {})
}

// Holds on the audio (a scene still behind its loading spinner).
const holds = new Set<symbol>()

/** The shared context in whatever state it is (made on first ask), or null where there is none. */
export function audioContext(): AudioContext | null {
  if (ctx != null) return ctx
  try {
    const C =
      (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext
    if (C == null) return null
    ctx = new C() as AudioContext
    // A hidden tab draws no frames, so nothing would ever fade a voice
    // out: it would hold its last sound for as long as the tab is away.
    const doc = (globalThis as any).document as Document | undefined
    doc?.addEventListener('visibilitychange', () => {
      if (ctx == null) return
      if (doc.hidden) ctx.suspend().catch(() => {})
      else if (holds.size === 0) tryResume(ctx)
    })
    return ctx
  } catch {
    return null
  }
}

/** The context if one has been made, without making one. */
export function currentAudio(): AudioContext | null {
  return ctx
}

/**
 * Silence the effect voices until the release is called: a scene holds them
 * while its loading spinner is up, so nothing is heard before anything is
 * seen. Voices are not started while held, and the context is suspended.
 */
export function holdEffectAudio(): () => void {
  const key = Symbol('hold')
  holds.add(key)
  ctx?.suspend().catch(() => {})
  return () => {
    if (!holds.delete(key)) return
    if (holds.size === 0 && ctx != null) {
      nextResume = 0
      tryResume(ctx)
    }
  }
}

/** The shared audio context, running, or null (no audio yet, held, or none). */
export function effectAudio(): AudioContext | null {
  if (holds.size > 0) return null
  const c = audioContext()
  if (c == null) return null
  const hidden = (globalThis as any).document?.hidden === true
  if (c.state === 'suspended' && !hidden) tryResume(c)
  return c.state === 'running' ? c : null
}

/*
WHICH EVENTS COUNT. For a touch the person's act is the finger LIFTING
(pointerup, touchend, click), not landing; a key counts on its press. The
listeners stay until the context runs, so a touch the device could not start
audio on is followed by another try.
*/
const ACTS = ['pointerup', 'touchend', 'click', 'keydown'] as const
let unlocking = false

/** Start the shared context inside the page's first touch or key (an iPhone needs it started there). */
export function unlockAudio(): void {
  if (unlocking || typeof window === 'undefined') return
  unlocking = true
  const done = () => {
    for (const e of ACTS) window.removeEventListener(e, go, true)
  }
  const go = () => {
    const c = audioContext()
    if (c == null) return done()
    if (c.state === 'running') return done()
    try {
      // A silent sample started inside the event is what an iPhone asks for.
      const s = c.createBufferSource()
      s.buffer = c.createBuffer(1, 1, c.sampleRate)
      s.connect(c.destination)
      s.start()
    } catch {
      /* no audio device */
    }
    c.resume()
      .then(() => {
        done()
        if (holds.size > 0) c.suspend().catch(() => {})
      })
      .catch(() => {})
  }
  for (const e of ACTS) window.addEventListener(e, go, true)
}

const clips = new Map<string, Promise<AudioBuffer | null>>()
const decoded = new Map<string, AudioBuffer>()

/** A recording, fetched and decoded once per URL; null if it cannot be. */
export function loadClip(url: string): Promise<AudioBuffer | null> {
  let p = clips.get(url)
  if (p != null) return p
  const c = audioContext()
  if (c == null) return Promise.resolve(null)
  p = fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
    .then((b) => c.decodeAudioData(b))
    .then((b) => {
      decoded.set(url, b)
      return b
    })
    .catch(() => {
      clips.delete(url) // a later ask tries again
      return null
    })
  clips.set(url, p)
  return p
}

/** A recording `loadClip` has finished decoding, or null. */
export function clipNow(url: string): AudioBuffer | null {
  return decoded.get(url) ?? null
}

/** A point in the scene, in metres (Babylon's frame: left-handed). */
export interface AudioPoint {
  x: number
  y: number
  z: number
}

/*
LEFT HAND TO RIGHT. Babylon is left-handed and Web Audio right-handed, so
every position and direction handed to Web Audio has its z negated.
*/
function setParams(
  x: AudioParam,
  y: AudioParam,
  z: AudioParam,
  p: AudioPoint,
  t: number,
  ease: number
): void {
  if (ease > 0) {
    x.setTargetAtTime(p.x, t, ease)
    y.setTargetAtTime(p.y, t, ease)
    z.setTargetAtTime(-p.z, t, ease)
  } else {
    x.setValueAtTime(p.x, t)
    y.setValueAtTime(p.y, t)
    z.setValueAtTime(-p.z, t)
  }
}

/** Put the page's ears at `p`, facing `forward` with `up` (scene vectors), eased over `ease` seconds (0: at once). */
export function listenAt(
  p: AudioPoint,
  forward: AudioPoint,
  up: AudioPoint,
  ease = 0.02
): void {
  const ac = currentAudio()
  if (ac == null || ac.state !== 'running') return
  const l = ac.listener
  const t = ac.currentTime
  if (l.positionX != null) {
    setParams(l.positionX, l.positionY, l.positionZ, p, t, ease)
    setParams(l.forwardX, l.forwardY, l.forwardZ, forward, t, ease)
    setParams(l.upX, l.upY, l.upZ, up, t, ease)
  } else {
    // Browsers without the listener's AudioParams (Firefox).
    l.setPosition(p.x, p.y, -p.z)
    l.setOrientation(forward.x, forward.y, -forward.z, up.x, up.y, -up.z)
  }
}

/** A recording playing; `stop()` fades it out quickly. */
export interface PlayingClip {
  stop(): void
  /** Where it is heard from, for a clip played `at` a point (eased, so a walk does not click). */
  place(p: AudioPoint): void
}

/**
 * Play a decoded recording now, if audio is running (and not held); null
 * otherwise. With `at`, it is heard from that point: full level within
 * `refDistance` metres (default 3), half at twice that.
 */
export function playClip(
  buffer: AudioBuffer,
  options: { at?: AudioPoint; refDistance?: number } = {}
): PlayingClip | null {
  const c = effectAudio()
  if (c == null) return null
  const gain = c.createGain()
  let pan: PannerNode | null = null
  if (options.at != null) {
    pan = c.createPanner()
    pan.panningModel = 'HRTF'
    pan.distanceModel = 'inverse'
    pan.refDistance = options.refDistance ?? 3
    pan.rolloffFactor = 1
    setParams(
      pan.positionX,
      pan.positionY,
      pan.positionZ,
      options.at,
      c.currentTime,
      0
    )
    gain.connect(pan).connect(c.destination)
  } else gain.connect(c.destination)
  const src = c.createBufferSource()
  src.buffer = buffer
  src.connect(gain)
  src.start()
  let stopped = false
  return {
    place(p) {
      if (pan == null || stopped) return
      setParams(
        pan.positionX,
        pan.positionY,
        pan.positionZ,
        p,
        c.currentTime,
        0.05
      )
    },
    stop() {
      if (stopped) return
      stopped = true
      const t = c.currentTime
      gain.gain.setTargetAtTime(0, t, 0.04)
      try {
        src.stop(t + 0.25)
      } catch {
        /* already ended */
      }
    },
  }
}
