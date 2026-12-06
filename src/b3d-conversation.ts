/*#
# b3d-conversation

**Talk to someone in the scene.** Nest it in a `<tosi-b3d-biped>` and give it
a [[conversation]] script; `start(player)` begins the talk. The speaker turns
to face you and talks (UAL's talking loop) or gestures while a line plays,
the line appears in a speech balloon over its head, your replies appear in the
balloon as its line nears its end, and your character's own line goes in a
balloon over you. Pick a reply with the pointer (flat or a controller in a
headset), its number key, or on a gamepad the D-pad and **B**. Walk away and the talk ends: you are never held
in place.

```javascript
import { b3dBiped, b3dConversation, ualAnimationStates } from 'tosijs-3d'

const talk = b3dConversation()
talk.script = shopScript // see [[conversation]]
talk.host = {
  has: (kind, qty) => count(kind) >= qty,
  give: (kind, qty) => addToBag(kind, qty), // null, or why not
  take: (kind, qty) => takeFromBag(kind, qty),
  trade: (done) => openShop(done), // the talk resumes when it closes
}
const keeper = b3dBiped({ url, animationStates: ualAnimationStates() }, talk)
// when the player presses interact at the counter:
talk.start(hero)
```

A line's `gesture` is one of the biped's states (`yes`, `no`, `give`, `show`,
`surprise`, `foldArms` in `ualAnimationStates`), or any state you add; without
one the speaker talks for the line's length. A line with `audio` plays it (a
URL) and lasts as long as it; a line without one is spoken by the browser
with `voice` on (see [[speech]]). Recordings are fetched once the scene is
showing and play through the page's audio once a touch or key has started it
(an iPhone starts audio only inside that event, so every line plays there
too, and with the ringer on silent, as a video's sound does). The speaker's
recorded lines are heard from its mouth (`spatial`): off to the side as you
turn, quieter as you step back, and in a headset from where the speaker
stands. While a trade is open the balloons are hidden.
A balloon hangs in the world but is drawn over it (the UI layer), so a head,
a counter or a wall between you and it never cuts through it. On a screen it
stays in view, below the system bar: with no room above the speaker it comes
down beside the head, its tail turned to the speaker. Lines that follow one
another leave a short pause (the script's `pause`, see [[conversation]]).
A speaker that is busy (an [[b3d-npc]] walking about) stops to talk and goes
back to what it was doing when the talk ends.

| Attribute | Default | Description |
| --- | --- | --- |
| `reach` | `4` | Metres: walk further than this from the speaker and the talk ends |
| `balloonWidthDeg` | `26` | The balloon's width in view, in degrees, whatever the distance (UI size: a comic's balloons do not shrink with distance); `0` uses `balloonWidth` |
| `balloonWidth` | `1.2` | The balloon's width in metres, when `balloonWidthDeg` is 0 |
| `spatial` | `'on'` | The speaker's recorded lines are heard from its mouth, from where the camera is (in a headset, your head): full level within 3 m, half at 6. `'off'` plays them straight, as a radio or a narrator would be. The player's own lines are never placed |
| `voice` | `'off'` | `'on'`: a line of the other speaker's without `audio` is spoken by the browser, in a voice kept for that speaker ([[speech]]). Or the names of voices to try first, comma-separated (`'Daniel, Google UK English Male'`) |

`whenEvent(event, talk)` sees every [[conversation]] event; `whenEnded(talk)`
is called when it ends. `talk` (the property) is the running conversation.
*/
/*{ "parent": "b3d-npc" }*/

import * as BABYLON from '@babylonjs/core'
import { svgElements } from 'tosijs'
import { B3dChild, semanticParent, sceneDelta, isOff } from './b3d-utils.js'
import { b3dSvgPlane, type B3dSvgPlane } from './b3d-svg-plane.js'
import { w3dTheme } from './w3d-theme.js'
import {
  startConversation,
  type Conversation,
  type ConversationEvent,
  type ConversationHost,
  type ConversationLine,
  type ConversationReply,
  type ConversationScript,
} from './conversation.js'
import type { B3d } from './tosi-b3d.js'
import {
  BALLOON_H,
  BALLOON_W,
  BALLOON_FONT as FONT,
  BALLOON_PAD as PAD,
  balloonLayout,
  fitBalloon,
  holdBalloon,
  rowAt,
  type BalloonLayout,
  followHead,
  glideBalloon,
  type BalloonPoint,
  type BalloonRoom,
} from './balloon-layout.js'
import { emptyInput, type InputProvider } from './control-input.js'
import { gamepadFocus } from './gamepad-focus.js'
import { HardwareGamepadSource } from './hardware-gamepad.js'
import { isTyping } from './text-entry.js'
import { speakLine, stopSpeaking, unlockSpeech } from './speech.js'
import {
  audioContext,
  clipNow,
  listenAt,
  loadClip,
  playClip,
  unlockAudio,
  type PlayingClip,
} from './audio-context.js'

const { svg, g, path, text, rect } = svgElements

/** A balloon: one live SVG, redrawn in place, that hit-tests its own rows. */
class Balloon {
  readonly svg: SVGSVGElement
  plane: B3dSvgPlane | null = null
  private layout: BalloonLayout = {
    box: { x: 0, y: 0, w: 0, h: 0 },
    lines: [],
    rows: [],
  }
  private hover: string | null = null
  /*
  THE PAD'S FOCUS is its own, apart from the pointer's hover: a mouse
  wandering over the balloon (or leaving it) must not move or clear what the
  D-pad chose. Drawn as the ring every panel's focus wears, once the pad is
  in use; it starts on the first reply.
  */
  private focus: string | null = null
  /** The pad is being used: its ring shows. A pointer move hides it. */
  padActive = false
  private pressed: string | null = null
  private caption = ''
  private replies: ConversationReply[] = []
  pick: (id: string) => void = () => {}
  /** Where its tail points along its bottom (0 left, 1 right), and the side it last moved aside to. */
  private tail = 0.5
  side: -1 | 1 = 1
  /** Where it sits from the head in view (eased, so it does not swim), and whether that is set. */
  dx = 0
  dy = 0
  /** Where it is going (what `dx`, `dy` ease toward): kept while it fits. */
  goal = { dx: 0, dy: 0 }
  placed = false
  /** The room it was last fitted in and its size there, metres (for debugging). */
  room: (BalloonRoom & { width: number; height: number }) | null = null
  /** What it hangs from: the head, without the head's small movements (`followHead`). */
  anchor: BalloonPoint | null = null

  constructor() {
    this.svg = svg({
      viewBox: `0 0 ${BALLOON_W} ${BALLOON_H}`,
      width: BALLOON_W,
      height: BALLOON_H,
    }) as SVGSVGElement
    // The plane routes picks (mouse, touch, a controller) here as viewBox coordinates.
    ;(this.svg as any).handlePointer = (kind: string, x: number, y: number) => {
      const id = rowAt(this.layout, x, y)
      if (kind === 'down') this.pressed = id
      else if (kind === 'up') {
        if (id != null && id === this.pressed) this.pick(id)
        this.pressed = null
      } else if (kind === 'leave') this.pressed = null
      if (kind === 'move' && this.padActive) {
        this.padActive = false
        this.draw()
      }
      if (id !== this.hover || kind === 'leave') {
        this.hover = kind === 'leave' ? null : id
        this.draw()
      }
    }
    this.draw()
  }

  set(caption: string, replies: ConversationReply[]): void {
    if (caption === this.caption && replies === this.replies) return
    this.caption = caption
    this.replies = replies
    this.hover = null
    this.focus = replies[0]?.id ?? null
    this.draw()
  }

  /** The drawn part's height (balloon and tail) as a fraction of the plane's. */
  get drawnFraction(): number {
    return (BALLOON_H - this.layout.box.y) / BALLOON_H
  }

  /** Point the tail along the bottom (0 left end, 1 right); redrawn only when it moves visibly. */
  setTail(at: number): void {
    const q = Math.round(at * 40) / 40
    if (q === this.tail) return
    this.tail = q
    this.draw()
  }

  get empty(): boolean {
    return this.caption === '' && this.replies.length === 0
  }

  /** It shows replies to choose from. */
  get choosing(): boolean {
    return this.replies.length > 0
  }

  /** A pad's D-pad: step the highlighted reply (the first press lands on the first). */
  focusMove(_dx: number, dy: number): void {
    if (this.replies.length === 0 || dy === 0) return
    const n = this.replies.length
    const i = this.replies.findIndex((r) => r.id === this.focus)
    // The first press only shows where the focus is; then up and down cycle.
    const next =
      !this.padActive || i < 0 ? Math.max(0, i) : (i + Math.sign(dy) + n) % n
    this.focus = this.replies[next].id
    this.padActive = true
    this.draw()
  }

  /** A pad's click: pick the focused reply (a first press only shows it). */
  focusActivate(): void {
    if (this.focus == null) return
    if (!this.padActive) {
      this.padActive = true
      this.draw()
      return
    }
    this.pick(this.focus)
  }

  private draw(): void {
    const t = w3dTheme
    const L = (this.layout = balloonLayout(
      this.caption,
      this.replies.map((r) => ({ id: r.id, label: r.label }))
    ))
    if (this.empty) {
      this.svg.replaceChildren()
      return
    }
    const { box } = L
    const r = 14
    // The tail's tip turns toward the speaker; its root stays on the bottom edge.
    const tip = box.x + this.tail * box.w
    const mid = Math.max(box.x + r + 14, Math.min(box.x + box.w - r - 14, tip))
    // The outline with its tail, one path, so the tail has no seam.
    const outline =
      `M${box.x + r},${box.y} H${box.x + box.w - r} Q${box.x + box.w},${
        box.y
      } ${box.x + box.w},${box.y + r}` +
      ` V${box.y + box.h - r} Q${box.x + box.w},${box.y + box.h} ${
        box.x + box.w - r
      },${box.y + box.h}` +
      ` H${mid + 14} L${tip},${BALLOON_H - 2} L${mid - 14},${box.y + box.h}` +
      ` H${box.x + r} Q${box.x},${box.y + box.h} ${box.x},${
        box.y + box.h - r
      }` +
      ` V${box.y + r} Q${box.x},${box.y} ${box.x + r},${box.y} Z`
    this.svg.replaceChildren(
      path({ d: outline, fill: t.panelBg, stroke: t.muted, 'stroke-width': 2 }),
      g(
        { 'font-family': t.fontFamily, 'font-size': FONT, fill: t.text },
        ...L.lines.map((l) => text({ x: box.x + PAD, y: l.y }, l.text)),
        ...L.rows.map((row) =>
          g(
            rect({
              x: box.x + PAD / 2,
              y: row.y,
              width: box.w - PAD,
              height: row.h,
              rx: 8,
              fill: row.id === this.hover ? t.buttonHover : t.buttonBg,
              ...(this.padActive && row.id === this.focus
                ? { stroke: '#ffd25a', 'stroke-width': 3 }
                : {}),
            }),
            text(
              {
                x: box.x + PAD,
                y: row.y + row.h / 2 + FONT * 0.35,
                fill: t.accent,
              },
              row.label
            )
          )
        )
      )
    )
  }
}

interface Talker {
  mesh?: BABYLON.AbstractMesh | null
  entries?: {
    skeletons?: BABYLON.Skeleton[]
    rootNodes?: BABYLON.TransformNode[]
  }
  perform?: (state: string, seconds?: number) => number
  endPerform?: () => void
  inputProvider?: InputProvider | null
}

/*
A BIPED WITH NO INPUT DOES NOT UPDATE (B3dControllable skips it), so a
bystander given a line would never play its talking clip. While it talks it
gets a provider that only ever stands still, taken away when the talk ends.
*/
const STAND_STILL: InputProvider = { poll: () => emptyInput() }

export class B3dConversation extends B3dChild {
  static preferredTagName = 'tosi-b3d-conversation'

  static initAttributes = {
    reach: 4,
    balloonWidthDeg: 26,
    balloonWidth: 1.2,
    voice: 'off',
    spatial: 'on',
  }

  declare reach: number
  declare balloonWidthDeg: number
  declare balloonWidth: number
  /** `'off'`, `'on'`, or voice names to try first, comma-separated. */
  declare voice: string
  /** `'on'` (default): the speaker's recordings are heard from its mouth. */
  declare spatial: string

  /** The script ([[conversation]]). */
  script: ConversationScript | null = null
  /** The game's side: what the player carries, giving, taking, trading. */
  host: ConversationHost = {}
  /** The running conversation, if any. */
  talk: Conversation | null = null
  whenEvent: ((event: ConversationEvent, talk: Conversation) => void) | null =
    null
  whenEnded: ((talk: Conversation) => void) | null = null

  private _player: Talker | null = null
  private _theirs = new Balloon()
  private _mine = new Balloon()
  private _obs: BABYLON.Nullable<BABYLON.Observer<BABYLON.Scene>> = null
  private _audio: HTMLAudioElement | null = null
  private _clip: PlayingClip | null = null
  private _fading: HTMLAudioElement[] = []
  private _durations = new Map<string, number>()
  private _keys = (e: KeyboardEvent) => {
    // A digit typed into a field is not a reply.
    if (isTyping(e)) return
    const n = Number(e.key)
    const talk = this.talk
    if (!talk || !(n >= 1 && n <= 9)) return
    const reply = talk.replies[n - 1]
    if (reply != null && talk.pick(reply.id)) e.preventDefault()
  }

  /** The biped this is nested in: who speaks the lines that are not the player's. */
  get speaker(): Talker | null {
    return semanticParent(this) as unknown as Talker | null
  }

  sceneReady(owner: B3d, scene: BABYLON.Scene): void {
    void owner
    this._obs = scene.onBeforeRenderObservable.add(() => this._frame(scene))
    // The page's first touch or key lets sound through, before anyone talks.
    unlockAudio()
    if (!isOff(String(this.voice ?? 'off'))) unlockSpeech()
    // Recordings come down once the scene is up, not while it loads.
    const preload = () => {
      if (this.script != null && this.owner === owner)
        this._preload(this.script)
    }
    if (owner.shown) preload()
    else owner.addEventListener('shown', preload, { once: true })
  }

  sceneDispose(): void {
    this.stop()
    if (this._obs) this.owner?.scene.onBeforeRenderObservable.remove(this._obs)
    this._obs = null
  }

  /** Begin the talk with `player` (a biped). Returns it, or null without a script or scene. */
  start(player?: unknown): Conversation | null {
    if (this.script == null || this.owner == null) return null
    this.stop()
    this._player = (player as Talker) ?? null
    const speaker = this.speaker
    // It stops to talk: whatever drove it (an NPC's mind) is handed back after.
    if (speaker != null && speaker.inputProvider !== STAND_STILL) {
      this._lentFrom = speaker.inputProvider ?? null
      speaker.inputProvider = STAND_STILL
      this._lent = speaker
    }
    this._preload(this.script)
    this._theirs.pick = this._mine.pick = (id) => this.talk?.pick(id)
    this._ensurePlanes()
    window.addEventListener('keydown', this._keys)
    /*
    A GAMEPAD CHOOSES TOO: the D-pad steps through the replies and B (the use
    button) picks one. Whichever balloon is showing replies takes it.
    */
    const pad = new HardwareGamepadSource()
    const showing = () =>
      this._mine.choosing
        ? this._mine
        : this._theirs.choosing
        ? this._theirs
        : null
    this._stopPad = gamepadFocus({
      poll: () => pad.poll(),
      target: {
        focusMove: (dx, dy) => showing()?.focusMove(dx, dy),
        focusActivate: () => showing()?.focusActivate(),
      },
      activate: ['buttonB'],
      back: [],
    })
    const host = this.host
    this.talk = startConversation(this.script, {
      ...host,
      duration: (audio) => this._durations.get(audio) ?? host.duration?.(audio),
      handleEvent: (e) => this._event(e),
    })
    return this.talk
  }

  /** End the talk now. */
  stop(): void {
    const talk = this.talk
    if (talk != null && !talk.ended) talk.end()
    this._cleanup()
  }

  private _lent: Talker | null = null
  private _lentFrom: InputProvider | null = null

  private _stopPad: (() => void) | null = null

  private _cleanup(): void {
    window.removeEventListener('keydown', this._keys)
    this._stopPad?.()
    this._stopPad = null
    if (this._lent != null && this._lent.inputProvider === STAND_STILL)
      this._lent.inputProvider = this._lentFrom
    this._lent = null
    this._lentFrom = null
    this._stopAudio()
    this._theirs.set('', [])
    this._mine.set('', [])
    for (const b of [this._theirs, this._mine]) {
      b.plane?.remove()
      b.plane = null
    }
  }

  // Audio lengths are known before a line plays, so it lasts as long as its sound.
  private _preload(script: ConversationScript): void {
    const urls = new Set<string>()
    for (const n of Object.values(script.nodes)) {
      for (const l of n.lines) if (l.audio) urls.add(l.audio)
      for (const r of n.replies ?? [])
        if (typeof r.line === 'object' && r.line.audio) urls.add(r.line.audio)
    }
    if (urls.size > 0) {
      // Speech is heard with an iPhone's ringer on silent, as a video is.
      const session = (navigator as any).audioSession
      if (session != null && session.type === 'auto') session.type = 'playback'
    }
    const ac = audioContext()
    for (const url of urls) {
      if (this._durations.has(url)) continue
      if (ac != null) {
        void loadClip(url).then((b) => {
          if (b != null) this._durations.set(url, b.duration)
        })
        continue
      }
      const a = new Audio()
      a.preload = 'metadata'
      a.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(a.duration)) this._durations.set(url, a.duration)
      })
      a.src = url
    }
  }

  private _ensurePlanes(): void {
    const width = Number(this.balloonWidth) || 1.2
    for (const b of [this._theirs, this._mine]) {
      if (b.plane != null) continue
      const plane = b3dSvgPlane({
        width,
        height: (width * BALLOON_H) / BALLOON_W,
        resolution: 768,
        updateInterval: 50,
        transparent: 'depth',
        // Placed in the world, drawn over it: a head, a counter or a wall
        // between you and the spot it hangs at never cuts through it.
        layer: 'ui',
      }) as B3dSvgPlane
      plane.svgElement = b.svg
      b.plane = plane
      ;(this.owner as unknown as HTMLElement).append(plane)
    }
  }

  private _isPlayer(line: ConversationLine): boolean {
    return line.speaker === (this.script?.player ?? 'player')
  }

  private _event(e: ConversationEvent): void {
    const talk = this.talk
    const speaker = this.speaker
    if (e.type === 'line') {
      const mine = this._isPlayer(e.line)
      if (mine) this._mine.set(e.line.text, [])
      else {
        this._theirs.set(e.line.text, [])
        this._mine.set('', [])
        const gesture = e.line.gesture
        if (!(gesture && speaker?.perform?.(gesture)))
          speaker?.perform?.('talk', e.seconds)
      }
      this._play(e.line.audio, mine ? null : e.line)
    } else if (e.type === 'lineEnd') {
      if (e.cut) {
        this._stopAudio()
        if (!this._isPlayer(e.line)) speaker?.endPerform?.()
      }
    } else if (e.type === 'replies') {
      const caption =
        talk?.line != null && !this._isPlayer(talk.line) ? talk.line.text : ''
      this._theirs.set(caption, e.replies)
    } else if (e.type === 'picked') {
      this._theirs.set('', [])
    } else if (e.type === 'end') {
      speaker?.endPerform?.()
    }
    if (talk != null) this.whenEvent?.(e, talk)
    if (e.type === 'end') {
      this._cleanup()
      if (talk != null) this.whenEnded?.(talk)
    }
  }

  private _speaking = false
  private _play(url?: string, line?: ConversationLine | null): void {
    this._stopAudio()
    if (!url) {
      // No recording: the browser says it, if asked to (`voice`).
      const voice = String(this.voice ?? 'off').trim()
      if (line != null && voice !== '' && !isOff(voice)) {
        speakLine(
          line.text,
          line.speaker,
          voice === 'on' ? [] : voice.split(',')
        )
        this._speaking = true
      }
      return
    }
    const buffer = clipNow(url)
    // The speaker's line from its mouth; the player's own, straight.
    const at = line != null && !isOff(this.spatial) ? this._mouth() : null
    // The ears where the camera is before the line starts, not gliding there.
    const scene = this.owner?.scene
    if (at != null && scene != null) this._placeVoice(scene, 0)
    const clip =
      buffer != null ? playClip(buffer, at != null ? { at } : {}) : null
    if (clip != null) {
      this._clip = clip
      return
    }
    // Not decoded yet, or audio not started: the element, where it may play.
    const a = new Audio(url)
    this._audio = a
    a.play().catch(() => {
      /* no gesture yet, or no file: the caption carries it */
    })
  }

  // A cut line fades out quickly rather than stopping dead.
  private _stopAudio(): void {
    if (this._audio != null) this._fading.push(this._audio)
    this._audio = null
    this._clip?.stop()
    this._clip = null
    if (this._speaking) stopSpeaking()
    this._speaking = false
  }

  private _frame(scene: BABYLON.Scene): void {
    const dt = sceneDelta(scene)
    for (const a of this._fading) a.volume = Math.max(0, a.volume - dt / 0.15)
    this._fading = this._fading.filter((a) => {
      if (a.volume > 0) return true
      a.pause()
      return false
    })
    const talk = this.talk
    if (talk == null || talk.ended) return
    talk.tick(dt)
    if (talk.ended) return
    const them = this.speaker
    const me = this._player
    const at = (t: Talker | null) => t?.mesh?.getAbsolutePosition() ?? null
    const p = at(me)
    const q = at(them)
    // Walked away: the talk ends (unless a trade has the player elsewhere).
    if (p && q && !talk.trading) {
      const d = Math.hypot(p.x - q.x, p.z - q.z)
      if (d > (Number(this.reach) || 4)) {
        talk.end()
        return
      }
      if (them?.mesh) this._face(them.mesh, p, dt)
    }
    this._place(this._theirs, them, !talk.trading, dt)
    this._place(this._mine, me, !talk.trading, dt)
    this._placeVoice(scene)
  }

  // A placed line follows the speaker's mouth, heard from the camera.
  private _placeVoice(scene: BABYLON.Scene, ease = 0.02): void {
    const cam = scene.activeCamera
    if (cam == null) return
    if (ease > 0) {
      // Each frame, only while a placed line plays.
      if (this._clip == null) return
      const mouth = this._mouth()
      if (mouth != null) this._clip.place(mouth)
    }
    listenAt(
      cam.globalPosition,
      cam.getDirection(BABYLON.Axis.Z),
      cam.getDirection(BABYLON.Axis.Y),
      ease
    )
  }

  /** Where the speaker's voice comes from: a hand's breadth under the top of its head. */
  private _mouth(): BABYLON.Vector3 | null {
    const them = this.speaker
    const top = them != null ? this._headTop(them) : null
    return top != null ? top.subtract(new BABYLON.Vector3(0, 0.15, 0)) : null
  }

  // The speaker eases round to face whoever it is talking to.
  private _face(
    node: BABYLON.AbstractMesh,
    target: BABYLON.Vector3,
    dt: number
  ): void {
    const here = node.getAbsolutePosition()
    const want = new BABYLON.Vector3(target.x - here.x, 0, target.z - here.z)
    const fwd = node.forward
    const now = new BABYLON.Vector3(fwd.x, 0, fwd.z)
    if (want.lengthSquared() < 1e-6 || now.lengthSquared() < 1e-6) return
    want.normalize()
    now.normalize()
    const angle = Math.acos(
      Math.max(-1, Math.min(1, BABYLON.Vector3.Dot(now, want)))
    )
    if (angle < 0.02) return
    const step = Math.min(angle, dt * 4)
    const before = BABYLON.Vector3.Dot(now, want)
    node.rotate(BABYLON.Axis.Y, step, BABYLON.Space.WORLD)
    node.computeWorldMatrix(true)
    const after = node.forward
    // Which way round is measured, not assumed (a glTF root mirrors).
    if (
      BABYLON.Vector3.Dot(
        new BABYLON.Vector3(after.x, 0, after.z).normalize(),
        want
      ) < before
    )
      node.rotate(BABYLON.Axis.Y, -2 * step, BABYLON.Space.WORLD)
  }

  // A balloon hangs over its speaker's head, turned to the camera.
  private _place(
    b: Balloon,
    who: Talker | null,
    show: boolean,
    dt: number
  ): void {
    const mesh = b.plane?.mesh
    if (mesh == null) return
    const head = who != null ? this._headTop(who) : null
    const visible = show && head != null && !b.empty
    mesh.setEnabled(visible)
    // Shown again, it starts where it belongs rather than gliding from where it was.
    if (!visible) {
      b.placed = false
      b.anchor = null
    }
    if (!visible || head == null) return
    /*
    FROM WHERE THE HEAD IS, NOT WHERE IT BOBS: the talk clip nods and sways
    the head, and a balloon hung from the bone went with it however its
    offset was eased. It follows a step, not a nod.
    */
    b.anchor =
      b.anchor == null
        ? { x: head.x, y: head.y, z: head.z }
        : followHead(b.anchor, head, dt)
    const top = new BABYLON.Vector3(b.anchor.x, b.anchor.y, b.anchor.z)
    /*
    UNDER THE SCREEN PANELS. Blended meshes in a layer are drawn in
    `alphaIndex` order, and the screen panels (the system bar) take their
    stack rank from 0 up; a balloon left at Babylon's default came last and
    drew over the bar, which writes no depth. First, it writes depth far
    off, and the bar, a metre ahead, is drawn over it.
    */
    mesh.alphaIndex = -1
    const w = Number(this.balloonWidth) || 1.2
    // UI size: as wide in view at any distance (its plane is built `w` wide).
    const deg = Number(this.balloonWidthDeg) || 0
    const cam = this.owner?.scene.activeCamera
    const s =
      deg > 0 && cam != null
        ? (2 *
            BABYLON.Vector3.Distance(top, cam.globalPosition) *
            Math.tan((deg * Math.PI) / 360)) /
          w
        : 1
    mesh.scaling.set(s, s, 1)
    const h = (w * s * BALLOON_H) / BALLOON_W
    const fitted =
      cam != null ? this._fitInView(b, cam, top, w * s, h, dt) : null
    if (fitted != null) mesh.position.copyFrom(fitted)
    else {
      b.setTail(0.5)
      mesh.position.set(top.x, top.y + 0.1 + h / 2, top.z)
    }
    /*
    UPRIGHT IN A HEADSET: turned toward your head, the world's way up.
    Babylon's billboard copies the camera's whole turn, roll included, so a
    head tilted sideways tilted every balloon with it. Flat, the camera
    never rolls and the balloon sits in the view's plane (see _fitInView).
    */
    const xr = !!(this.owner as unknown as { xrActive?: boolean } | null)
      ?.xrActive
    if (xr && cam != null) {
      mesh.billboardMode = BABYLON.Mesh.BILLBOARDMODE_NONE
      // Its face is local -Z, so +Z points away from the viewer.
      const f = mesh.position.subtract(cam.globalPosition)
      mesh.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(
        Math.atan2(f.x, f.z),
        Math.atan2(-f.y, Math.hypot(f.x, f.z)),
        0
      )
    } else {
      mesh.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL
      mesh.rotationQuaternion = null
      mesh.rotation.setAll(0)
    }
  }

  /*
  FLAT, A BALLOON STAYS IN VIEW: a speaker near the top of the screen would
  have it cut off, so it comes down beside the head instead (fitBalloon, in
  the view's plane at the head). Not in a headset, where you look at it.
  */
  private _fitInView(
    b: Balloon,
    cam: BABYLON.Camera,
    top: BABYLON.Vector3,
    width: number,
    height: number,
    dt: number
  ): BABYLON.Vector3 | null {
    const owner = this.owner as unknown as {
      xrActive?: boolean
      barRect?: {
        left: number
        top: number
        right: number
        bottom: number
      } | null
    } | null
    if (owner?.xrActive || cam.mode !== BABYLON.Camera.PERSPECTIVE_CAMERA)
      return null
    const ahead = cam.getForwardRay(1).direction
    if (BABYLON.Vector3.Dot(top.subtract(cam.globalPosition), ahead) < 0.3)
      return null
    const engine = cam.getScene().getEngine()
    const view = cam.viewport.toGlobal(
      engine.getRenderWidth(),
      engine.getRenderHeight()
    )
    const vp = cam.getTransformationMatrix()
    const id = BABYLON.Matrix.IdentityReadOnly
    const at = (p: BABYLON.Vector3) => BABYLON.Vector3.Project(p, id, vp, view)
    const p = at(top)
    // The view's up and right at the head, measured on screen (either handedness).
    const up = cam.getDirection(BABYLON.Axis.Y)
    let right = cam.getDirection(BABYLON.Axis.X)
    const perMetre = (p.y - at(top.add(up.scale(0.5))).y) / 0.5
    if (!(perMetre > 0)) return null
    if (at(top.add(right.scale(0.5))).x < p.x) right = right.negate()
    const free = {
      left: (p.x - view.x) / perMetre,
      right: (view.x + view.width - p.x) / perMetre,
      up: (p.y - view.y) / perMetre,
      down: (view.y + view.height - p.y) / perMetre,
    }
    const marginPx = 0.03 * view.height
    const margin = marginPx / perMetre
    const drawn = height * b.drawnFraction
    /*
    OUT FROM UNDER THE SYSTEM BAR, where it is: drawn over a balloon, the bar
    hid the top of one. A balloon clear of it to the side may go up past it
    (the bar as a band across the top wasted the room beside it).
    */
    const canvas = engine.getRenderingCanvas()
    const css = owner?.barRect ?? null
    const sx =
      canvas != null && canvas.clientWidth > 0
        ? engine.getRenderWidth() / canvas.clientWidth
        : 1
    const sy =
      canvas != null && canvas.clientHeight > 0
        ? engine.getRenderHeight() / canvas.clientHeight
        : 1
    /*
    The bar may cover the balloon's top, as far as half the bar's height but
    never past the balloon's own empty top band, so no word of it is hidden
    (the bar is drawn over it). No margin from the bar: its edge is one.
    */
    const band = ((height * PAD) / BALLOON_H) * perMetre
    const limit =
      css == null
        ? 0
        : css.bottom * sy - Math.min(((css.bottom - css.top) / 2) * sy, band)
    const barred =
      css == null ? free : { ...free, up: (p.y - limit) / perMetre }
    // Fitted with a margin, it lands with its top right at that limit.
    const barredFit = { ...barred, up: barred.up + margin }
    const under = (dx: number) =>
      css != null &&
      p.x + (dx - width / 2) * perMetre < css.right * sx + marginPx &&
      p.x + (dx + width / 2) * perMetre > css.left * sx - marginPx
    let room = free
    let fit = fitBalloon(room, width, drawn, { margin, side: b.side })
    if (under(fit.dx)) {
      room = barredFit
      fit = fitBalloon(room, width, drawn, { margin, side: b.side })
    }
    b.side = fit.side
    b.room = { ...room, width, height: drawn }
    /*
    IT STAYS WHERE IT IS while it fits and is near the fit (`holdBalloon`):
    you walk and the camera follows, and a balloon placed afresh each frame
    went round the head with every step. It moves when it would be cut off,
    or when the fit has gone well away (back over the head, or up from a
    place it was squeezed into: one held anywhere it fitted was left low
    and on the head). It lands a margin in from the edges and stays until it
    reaches one, so the next step does not move it again (landing with a
    sixth of its height to spare as well kept it lower than it needed to be).
    EASED, NOT SNAPPED.
    */
    const want = b.placed
      ? holdBalloon(
          { dx: b.goal.dx, dy: b.goal.dy },
          fit,
          under(b.goal.dx) ? barred : free,
          width,
          drawn,
          { margin: 0 }
        )
      : fit
    b.goal = want
    const k = b.placed ? 1 - Math.exp(-Math.max(0, dt) / 0.25) : 1
    // The glide goes round the bar, not over it (the goal is clear of it).
    const step = glideBalloon(
      { dx: b.dx, dy: b.dy },
      want,
      k,
      under,
      css == null ? Infinity : barred.up - drawn
    )
    b.dx = step.dx
    b.dy = step.dy
    b.placed = true
    b.setTail(Math.max(0, Math.min(1, 0.5 - b.dx / width)))
    return top.add(right.scale(b.dx)).add(up.scale(b.dy + height / 2))
  }

  private _headTop(who: Talker): BABYLON.Vector3 | null {
    const head = who.entries?.skeletons?.[0]?.bones.find((b) =>
      ['Head', 'head', 'mixamorig:Head'].includes(b.name)
    )
    const node = head?.getTransformNode()
    if (node != null)
      return node.getAbsolutePosition().add(new BABYLON.Vector3(0, 0.22, 0))
    const m = who.mesh
    if (m == null) return null
    const { max } = m.getHierarchyBoundingVectors(true)
    const c = m.getAbsolutePosition()
    return new BABYLON.Vector3(c.x, max.y, c.z)
  }
}

export const b3dConversation = B3dConversation.elementCreator()
