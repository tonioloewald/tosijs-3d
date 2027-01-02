# UI / XR UX Design Notes

A living log of our UI-and-XR decisions, experiments, tradeoffs, and lessons
learned — the widget system (`widgets3d`), spatial panels (`xr-frames` /
`frame-panel` / `b3d-panel`), SVG textures, gamepad surfaces, and immersive UX
in general. This is the _why_ behind the code; the code is the _what_.

**Keep this up to date.** When we make a UI/XR call — pick an approach, hit a
wall, reverse a decision, learn a Quest quirk — add a dated bullet under
_Timeline_ and, if it's a durable rule, fold it into _Principles_. Prefer
appending over rewriting so the reasoning trail survives. Convert relative dates
to absolute.

---

## Principles (current best understanding)

### One UI, two presentations — divergence is a bug until proven otherwise

The scene panel is **not** "a flat panel and an XR panel". It is **one widget list with two
presentations** (a DOM overlay, and an `SvgTexture` on a plane). Treat any difference
between them as a defect unless it's justified and confined:

- **Behavioural drift is a bug.** If a control exists in one presentation it must work in
  the other. (We shipped a perf section that auto-expanded in XR but sat collapsed behind a
  button flat — nobody decided that; it accreted.)
- **Divergent MECHANISMS breed divergent bugs, and that's the dangerous kind.** The flat
  panel could rebuild (`refreshScenePanel`) and the XR panel could not — so the XR side grew
  its own "refresh" that swapped the SVG's children in place. That quietly detached the
  pointer/scroll closures `panel3d` hangs off the element, and the panel became
  untargetable **only in XR, only in some scenes**. The drift wasn't cosmetic; it was the
  root cause.
- **One widget list (`_panelWidgets`), one repaint entry point (`_repaintPanels`).** Both
  presentations build from the same rows and are repainted together. If you find yourself
  adding an `if (xr)` inside the widget list, stop — that's the drift starting.
- **XR-only rows are allowed, but they must be ADDITIVE and live in one place** (Exit VR,
  Re-seat — things that are meaningless flat, where the OS chrome does the job). They are
  appended at the XR mount site, never branched into the shared list.
- **Status before controls.** Debug/diagnostic rows render first. A readout below the fold
  is a readout you can't read — and if the panel's own picking is broken, you can neither
  press nor scroll to it.
- **Never gate the escape hatch on the thing that might be broken.** Scrolling was gated on
  the panel ray-pick, so when picking broke you couldn't press _or_ scroll — including to
  the diagnostics explaining why. Scroll is gaze-gated now.

### Icons first, a name always within reach (Tonio, 2026-10-16)

The guiding rule for every surface this UI targets:

1. **We design for people who can see and point.** There is no point designing 3D,
   let alone VR, UX for anyone who can't, and we are not close to there being one.
   A layout that only makes sense if it is read aloud solves a problem these
   surfaces do not have.
2. **Space is scarce and text is expensive.** A panel in a headset is seen smaller
   than its pixels, every caption costs a row, and text brings its own problems
   (measuring, wrapping, right-to-left). An icon is usually the better use of the
   space.

So **build icons first**: a button, a target or a tab is an icon unless a word is
clearly needed. The system bar is the model: a row of icons and no captions.

**This is not a licence to drop the name.** An icon is almost always more ambiguous
than a caption, so every icon carries its name, and the name has to be reachable:

- **On hover or focus, a tooltip.** In a headset that is drawn, not a browser
  tooltip, and one day it could be spoken.
- **In the markup, an accessible name.** Use a `<title>` child on the SVG, and the
  title or label on the HTML button it mirrors. It costs nothing in a texture, which
  does not draw it, and it is the fallback for everything else.

A caption beside an icon is fine while the tooltip for that surface does not exist
yet (the dock's "unequip" and "drop" are the current case). Treat the caption as
scaffolding, not the design.

### SVG-native UI, not HTML

- Widgets (`widgets3d.ts`: `panel3d`, `slider3d`, `toggle3d`, `select3d`,
  `button3d`, `list3d`, `label3d`, `text3d`) render to **SVG, not HTML**, so the
  _same_ widget works as a flat DOM overlay **and** in-scene on an
  `SvgTexture`/`b3dSvgPlane`. HTML-in-`<foreignObject>` does **not** rasterize
  reliably to a texture — that's the whole reason for the SVG constraint.
- Widgets bind to plain values **or** tosijs reactive proxies; a `slider3d` and
  a native bound `<input>` on the same proxy stay in sync.
- Layout protocol: the container gives each widget a content **width**; each
  widget lays itself out and returns the **height** it needs; the container
  stacks and becomes scrollable (wheel + drag) on overflow.

### Interaction is coordinate-based, so it survives XR

- Pointer hits on a textured mesh map **mesh UV → SVG viewBox coords →
  `handlePointer`** (not DOM events). This is what lets the same panel/gamepad be
  driven by an XR controller/mouse pick inside a headset.
- `TouchGamepadSource` went coordinate-based (`handlePointer`) specifically to be
  VR-ready; SVG elements are identified by `data-part` (not `id`) so multiple
  instances coexist.
- **Thumbstick scroll on pointed-at VR panels (DONE).** When a controller's ray
  hits a scrollable panel in VR, that stick's Y scrolls it and is withheld from
  locomotion for the frame (pointing precisely + drag-scrolling is fiddly in a
  headset). `panel3d` exposes `scrollBy(dy)` + a `scrollable` flag;
  `_attachXrPanel` exposes the plane; the XR loop ray-picks each controller and
  routes the stick. General principle: in VR, prefer **coarse, always-available
  inputs (sticks)** for panel actions over precise pointing/dragging.

### Spatial UI is NOT XR-only (fixed)

- A frame panel gaze-reveals off `scene.activeCamera`, so nothing about it is
  inherently XR — it works on a monitor too. **NPC nameplates** (`EntityFrame` +
  `attachFramePanel`) now render in flat AND XR via a general `_setupNameplates`
  manager (out of the XR-only `_startDefaultXrExperience`), updated each rendered
  frame (`onBeforeRenderObservable` fires in both). Lesson: build spatial UI
  camera-agnostic (active camera, one update path) from the start — don't wire it to
  the XR camera/loop. Other xr-frames UI (dialogue balloons, lock-on brackets)
  should follow the same pattern.

### Attach UI to a _stable frame of reference_ (`xr-frames`)

- "Stable" in XR isn't one thing. Pick the frame that matches the stability you
  want: `world` (table hologram), `rig` (piloting HUD that flies with you),
  `body` (waist/over-shoulder inventory), `neck` (look-past UI), `face`
  (reticle/vignette, head-locked), plus sensed hand/wrist frames.
- Panels are **fixed within their frame — they do NOT billboard**. The _frame_
  moves (e.g. `body` follows the torso), the panel rides along, oriented once to
  face the head. Billboarding reads as floaty/unstable.
- `body`/`neck` aren't sensed in a head+hands rig — they're **inferred**: `body`
  low-passes head yaw (sustained turns move it, quick glances don't) and sits at
  floor level under the head. `gazeReveal` shows a panel as you look toward it.
- Cockpit/vehicle: **literally parent the rig to the hull** — don't hand-roll
  quaternions. **Decompose the hull world matrix** to avoid scaled-frame
  distortion. **Recenter the camera, not the panels**, to look out the nose.

### Dual-presence controls — the `scenePanel` hook, not an HTML overlay

- `b3d({ scenePanel: (host) => Widget3d[] })` renders the SAME reactive controls
  BOTH as a flat ⚙ gear overlay AND as a floating in-VR panel. Prefer this for
  any tweakable in-scene setting so it works inside the headset.
- Keep only pure readouts / text entry (no VR keyboard) as slim flat overlays.
- The flat panel **rebuilds each time the gear opens** so hooks that read async
  state (e.g. a library mesh list) stay current; `refreshScenePanel()` updates an
  already-open one. Tradeoff: freshness vs. redraw cost — rebuild on open is
  cheap and correct; don't rebuild every frame.

### Changing the viewpoint: NEVER swap `scene.activeCamera` in a session

This bit us three times (chase camera, death orbit, and it will hit vehicle enter/exit) — so the
rule now lives in ONE place, `B3d.setGameplayCamera(camera)`:

- **In an XR session the WebXR camera OWNS the view.** Setting `scene.activeCamera` to anything
  else steals it from the headset and blanks the display. So `setGameplayCamera` swaps the camera
  **flat only** and is a **no-op in XR**, returning `false` so the caller can skip building a
  flat-only camera rig entirely (see how `b3d-death` disposes its orbit cam when it returns false).
- **Every gameplay camera change routes through it** — chase↔cockpit (`b3d-aircraft.setCameraView`),
  death spectator, and vehicle enter/exit. Nothing calls `setActiveCamera` / `scene.activeCamera`
  for gameplay. (`setActiveCamera` stays the low-level primitive for the ONE initial setup camera
  and for XR-internal use.)
- **In XR you move the RIG, not the camera.** The piloted entity parents the XR rig to itself so
  the head rides along (cockpit = rig parented to the hull; see `xr-frames` `rig` frame and the
  "parent the rig to the hull" note above). "Changing viewpoint" in XR = re-parenting/re-seating
  the rig, never swapping cameras.

**The next case is vehicle enter/exit** (there's a parked plane in the b3d test scene waiting for
it). The clean shape, reusing this affordance:

- **Flat:** `setGameplayCamera(vehicle.cockpitCamera)` on enter, `setGameplayCamera(biped.followCamera)`
  on exit — the no-op-in-XR guard is automatic.
- **XR:** re-parent the rig from the biped frame to the vehicle's cockpit node (and back on exit) —
  one "re-seat the rig on this node" primitive, which `b3d-input-focus`'s enter/exit already has the
  hook points for. Worth extracting that as `B3d.seatRig(node | null, offset)` so death (leave the
  rig where the head is), cockpit (rig on hull), and vehicle-enter (rig on cockpit) all share it —
  the rig counterpart to `setGameplayCamera`.

**Open VR items (need a headset to finish):**

- **Death panel is head-locked** — it's a `b3d-svg-plane` with `cameraRelative`, which parents to
  `scene.activeCamera` = the head in VR, so it swims with your gaze and sits behind the global
  panels. Should pin to the `rig` frame, front-and-centre. Needs `b3d-svg-plane` to accept a frame
  to parent to (or the death panel to manage the reparent once the plane mounts).
- **Death wreckage/explosion + the flat orbit** — reported not visible in VR; diagnose on-device
  (the FX are scene-side and should render; the orbit is correctly flat-only now).

### Avoid window-`rAF`-driven animation in immersive sessions

- `window.requestAnimationFrame` is **suspended** during an immersive session
  (the compositor owns the frame clock via `XRSession.requestAnimationFrame`).
  tosijs's to-DOM binding flush is window-rAF-batched, so **DOM projection of
  reactive changes freezes in VR** — the data is current, its DOM/attribute
  reflection is not. `<tosi-b3d>._installXrRafPump()` shims window-rAF to enqueue
  callbacks and drains that queue from `onXRFrameObservable` each XR frame. **On
  session exit** it restores the real `window.requestAnimationFrame` and calls
  `pump()` one final time, so anything enqueued in the last frame isn't stranded
  (`tosi-b3d.ts` ~636–668). Both halves matter: transfer updates to the XR clock
  in-session, and flush + restore on exit.
- Consequence for UX: **anything else batching on window-rAF (tweens, other
  animation libs) freezes the same way.** Lean on direct reactive value binding +
  the XR pump; be wary of animation-driven UI in a session.

### Textures & redraws — don't leak, don't over-draw

- `SvgTexture` dynamic mode polls a live SVG element on an interval (default
  30 ms). **Always `dispose()`** to stop the interval and free GPU memory.
- **VRAM across XR sessions:** the Quest browser does **not** reliably release
  WebXR GPU resources between enter/exit — repeated sessions can exhaust VRAM
  (reticle → checkerboard). Our per-session teardown IS complete (verify any new
  per-session resource is disposed there), but browser retention isn't ours to
  fix, so **keep baseline XR VRAM low**: render scaling, modest panel/texture
  resolution, no redundant dynamic textures.
- Poll intervals and full-texture rerenders are the expensive path — update on
  change/open, not on a tight timer, where we can.
- **`XRQuadLayer` is the promising direction for UI planes** (not yet tried).
  WebXR compositor layers hand a texture straight to the headset compositor
  instead of us texturing a mesh rendered through the scene — potentially crisper
  text (no scene-resolution resampling / render-scale penalty), lower per-frame
  redraw cost, and better VRAM behaviour. Candidate replacement/upgrade for
  `b3dSvgPlane`-backed panels. Open question: pointer picking — compositor layers
  aren't scene meshes, so our UV→SVG-coords pick path needs a separate ray/quad
  intersection to keep interaction working.

### Reticle state can encode gameplay (turret reachability)

Beyond position/scale, the reticle's **color encodes state**. First use (aircraft
combat MVP): the two waist turrets have **limited traverse/elevation**, so the
player's look direction may be **out of arc** — the reticle goes **green when a
turret can bear** there, **red when it can't** (optional amber = only one of the
two). The turret aiming helper returns a **can-bear** flag; the reticle just reads
it. General principle: the reticle is a cheap, always-in-view status channel — lean
on **color/shape**, not extra HUD, for "can I act here?" feedback. (Combat spec:
`COMBAT-DESIGN.md` → Turret → Control modes.)

### Control assignments — GTA V as the de-facto-standard north star

When in doubt about which control does what, **conform to the de-facto standard so
players don't have to relearn per game** (the "is the accelerator X or right-trigger?"
tax). **Our north star is GTA V** — match its gamepad/keyboard conventions (drive/aim/
fire/enter-vehicle/camera) unless there's a strong reason not to, and note the reason
when we deviate. Consistency across our own entities (biped/car/aircraft/turret) matters
as much as matching GTA.

But **standard gamepad ≠ available in VR**: XR controllers have far fewer buttons than a
console pad. So every essential action needs a **VR-reachable fallback**:

1. Prefer mapping essentials onto what VR _does_ have — two sticks, two triggers, two
   grips, and a couple of face/menu buttons per hand.
2. When actions outnumber buttons, put the overflow (and anything non-time-critical)
   into the **overhead / spatial menu** (`xr-frames` panels — inventory/quick-access/
   menu) rather than inventing an obscure chord.
3. The flat controller can be richer (full pad / keyboard), but the VR mapping is the
   **constraint that shapes the scheme** — design the control set to degrade gracefully
   from full pad → XR controllers → spatial menu, not the other way around.

(First bite: combat demos fire on `shoot` **or** `sprint` so the right trigger works;
`b3dController` + the glass gamepad's `controls` spec keep the on-screen set minimal.)

### An authoring tool's chrome: tools, panels, holds and rings

An editor differs from a game: many panels open at once, modal tools,
commands, and holds as context menus. Five rules, proposed by the ensemble
editor (board #4674) and taken as the default on 2026-12-04, for Tonio to keep
or change:

1. **A tool is a mode, and a mode is a button that stays lit.** A modal tool
   changes what every later press means, so which one is in force must be
   visible without asking: a group of bar buttons, one press each, the
   current one lit (`barTools`), and in the system ring the same slices with
   the current one ticked. A command (undo, delete) fires and nothing stays
   lit (`barAction`). Never one grid for both without showing which is which:
   a lit command reads as a mode that is stuck on.
2. **A panel's button toggles its panel, unless the panel is mostly reached
   for its commands.** Then the button is a menu: the panel's own toggle first
   (ticked while it shows), then those commands (`barMenu({ panel })`, as the
   character builder's Animation menu does). In a headset a squeeze reaches
   the commands without opening the panel. It costs a click to show the panel
   flat, so a panel you mostly glance at (status) keeps a plain toggle.
3. **Panels start where the page put them and stay where the person puts
   them.** The page's arrangement is a decision about what goes together, and
   a person's move is a decision about their own space; the library overrides
   neither. A headset keeps the page's arrangement inside the view (one
   layout rectangle: columns stay columns, nothing overlaps); a moved panel
   reopens where it was left, after a reload too (`id`); holding its button
   brings it home.
4. **A hold on a thing is its menu; a hold on empty space is the place's.**
   On a piece: what can be done to it. On the ground or the sky: what can go
   there, and how the scene is shown. A hold never steals a gesture that
   already exists: a press that moves first still turns the view, a press on a
   handle stays the handle's. Otherwise adding a menu would break the hand's
   habits.
5. **A ring is its panel, reached faster.** It edits what a panel edits,
   shows the value in force, and invents no state of its own: two places to
   change one thing must never disagree about what it is.

### Dead ends — don't revisit

- **WebXR DOM Overlay is a joke — not worth exploring.** (Ruled out
  2026-07-02.) It doesn't give us usable in-scene spatial UI; our SVG-on-a-plane
  - `xr-frames` approach is the path. Revisit only if the spec/implementations
    change materially.

### Styling & materials discipline

- Use tosijs's CSS facilities (`StyleSheet`, `lightStyleSpec`/`shadowStyleSpec`,
  `vars`/`initVars`) — never hand-rolled `createElement('style')` or CSS strings.
  (`glass-gamepad` was refactored onto `StyleSheet` for exactly this.)
- Model frame hygiene: `canonicalize`/scale-bake (`model-transform.ts`) so a
  spawned model has a clean unit-scale frame — matters when parenting cameras/UI
  to it, since a scaled frame skews forward/up.

---

## Timeline / experiments (most recent first)

_2026-07-13_

- **The panel became untargetable in VR — and it was a drift bug wearing a physics
  costume.** Symptoms: in the terrain demo the controller beam hit the panel but the dot
  landed elsewhere (sometimes ~10px off, sometimes wildly), nothing was clickable
  (Exit VR included), scrolling was dead, and it was _intermittent_ — re-entering VR
  sometimes gave a perfectly working panel. The aircraft was suspected (cockpit rig,
  moving carrier, floating origin) and exonerated: the same aircraft was fine in the
  combat demo.
  **Cause:** a "refresh" that called `panelEl.replaceChildren()`. `panel3d` hangs
  `handlePointer` / `scrollBy` / `scrollable` off the SVG element as **closures over the
  widget objects it built**, and sizes the viewBox for that row count — so swapping the
  children left the pointer router aiming at _detached widgets laid out for a different
  height_. The ray genuinely hit the panel and produced a plausible uv; it just mapped to
  the wrong control. Scrolling died because `scrollBy` drove nodes no longer in the tree.
  It ran on a 500ms timer, and only fired when a debug source was registered — which is
  exactly why the terrain demo broke, the combat demo didn't, and a fresh entry looked
  fine until the first tick.
  **Lessons:** (1) if a component hands you an element with behaviour attached, that
  element is not a container you may reach into — rebuild it or leave it alone;
  (2) structural changes rebuild, live values update `<text>` in place (no structure, no
  closures touched); (3) the XR-only refresh mechanism existed _because_ of UI drift, so
  the drift caused the bug — see the new Principle above.
- **The headset's own recentre did nothing, because we were undoing it.** Holding the Meta
  button fires `reset` on the XR reference space: the runtime moves the world under you and
  expects the app to take the new pose as forward. We had baked `cockpitYawOffset` once, on
  entry, and kept applying it — correcting away the recentre against a reference space that
  no longer existed. Now we listen for `reset` (+ `onXRReferenceSpaceChanged`) and re-derive.
  Also: the entry capture happened **on the frame you took the seat**, when the viewer pose
  can still be null and the camera reports a stale rotation — hence "sometimes misaligned on
  entry, and exiting/re-entering while holding still fixes it" (that just bought a clean
  capture). Capture now waits for a real `getViewerPose()`.
  **The through-line for both bugs:** a value was baked once and then asserted against a
  world that had moved on. Presents as "sometimes fine, sometimes wildly off" — the
  signature of stale state, not of wrong maths.
- **Write-in debug panel (`addDebugSource`).** Any code can contribute lines + buttons to
  the Perf Stats panel, which is the only readout that exists in a headset (there's no
  console in VR, and VR is where the frame budget is tightest). Terrain reports its tile
  profile there and can be switched on from inside the headset. Lines update in place, so
  they're live — the first version snapshotted them and you sat watching frozen zeros.

_2026-07-11_

- **Standard controller for demos → `b3dController` + scene input focus.** Combat demos
  now drive through the unified controller (keyboard/glass-gamepad/hardware/XR) instead
  of bespoke per-demo pointer/key handlers. Two lessons folded into Principles: (1)
  **control assignments follow GTA V** with a VR-reachable fallback (essentials on XR
  buttons, overflow to the spatial menu); (2) **never name a callback prop `onFoo`** —
  the element creator binds `on*` props as DOM event listeners, so `onInput` silently
  became an `input`-event handler and never fired (renamed → `drive`; `onDeath` →
  `whenDestroyed` for the same reason). Cost a long blind-debugging detour; verified the
  fix live via Haltija. Glass gamepad's `controls` spec used to show only needed pieces.

_2026-07-02_

- **Panel placement + reticle behavior queued** (DECISIONS.md → _XR spatial panels_).
  Headset finding: body-anchored panels clip into scenery (quick-access panel
  often below ground). Direction: closer + smaller panels to reduce clipping;
  strict-overlay mode only when needed (higher `renderingGroupId` + depth clear ≈
  cheap, NOT a full render pass; `XRQuadLayer` is the true-overlay endgame). The
  reticle is the exception — raycast, sit just short of the hit (or max range),
  scale down non-linearly (~½ at max range) so it stays legible. DECIDED: reticle
  billboards toward the eye by default, with align-to-surface-normal and
  distance-from-hit as configurable attributes.
- **Notification/toast system queued** (DECISIONS.md → _Notification / toast system_).
  Panel-based transient message: appears slightly BELOW center view, dismissed by
  the user GAZING at it (reuse `gazeReveal`/facing math), then fades. Keep it a
  UX-layer concern (`notify(msg, opts)`), decoupled from narrative — the sim
  emits events, the driver/UX decides to surface them. DECIDED: dismiss by gaze
  DWELL (not instant glance), duration tunable by experiment. First test case: on
  first XR entry, notify "Look up to exit VR and access options" — exercises
  `notify()` and teaches the look-up gesture (pairs with an above-center
  exit/options panel).
- **Time-of-day slider in XR: reported broken, then confirmed working** in the
  headset. Did not reproduce; closed (see _Resolved_). Code trace confirmed the
  slider write + XR pick routing are sound. Left behind the "don't drive a
  slider-owned value from a timer too" note.
- **DOM Overlay ruled out; `XRQuadLayer` flagged to explore.** WebXR DOM Overlay
  is not worth pursuing (see _Dead ends_). `XRQuadLayer` (compositor layers) is
  the promising upgrade path for UI planes (see _Textures & redraws_).
- **rAF pump for VR bindings.** Found reactive→DOM bindings freeze in immersive
  sessions (window-rAF suspended); added `_installXrRafPump`. Documented in
  CLAUDE.md's WebXR section. → Principle: avoid window-rAF animation in XR.
- **`slider3d` value peek** replaces the LABEL, not the track (earlier attempt
  overwrote the track). In-panel mesh picker made VR-accessible; scene panel made
  rebuildable so async lists stay fresh.
- **XR scene panel pointer x was mirrored** — un-mirrored; sliders now reveal the
  exact value on interaction.
- Moved exploder/physics/sound/terrain demo controls **into the VR scene panel**
  (dual-presence) instead of HTML overlays.

_earlier (see `git log`)_

- **`xr-frames` foundation → body/neck/hand/entity frames.** Progression:
  reference-frame foundation → body-anchored panels (inventory/holster) → angular
  anchors + reveal modes + reticle → hand/wrist frames on the grips → EntityFrame
  (interlocutor) + NPC nameplates + `facingYaw`.
- **XR cockpit saga** (many fixes): panels drifted/billboarded when anchored to
  the rig origin → anchor to head's actual pose → fixed child of rig, no billboard
  → parent rig to hull directly → decompose hull world matrix (kill scaled-frame
  distortion) → recenter camera not panels. Lesson: parent to real transforms,
  decompose scaled matrices, don't hand-roll orientation.
- **`b3d-panel`** (`<tosi-b3d-panel>`): declarative spatial-UI panels as scene
  children so placement (frame/azimuth/elevation/preset) is tunable via attributes.
- **Glass gamepad evolution:** touch control surface → `b3dGamepad` Component →
  `b3d gamepad` attribute → `XrGamepadSource` (XR controllers → VirtualGamepad
  spine). Refactored onto tosijs `StyleSheet`; light-DOM + container-scaled.
- **`widgets3d`:** scroll-drag between controls (switch/slider hit-test); demo
  spin via `rotationQuaternion` (euler is ignored on b3d meshes).

---

## Open issues / to investigate

- **Stranded render queue on XR entry** (root-caused; fix pending headset verify).
  tosijs component render uses a **per-element `_renderQueued` flag**:
  `if(!this._renderQueued){this._renderQueued=true; requestAnimationFrame(render)}`.
  If a render is already queued when the immersive session **suspends
  `window.requestAnimationFrame`**, that callback is stranded → the flag stays
  `true` forever → the component never schedules another render → the rAF pump
  never sees it → its bindings freeze for the whole session. This bit the b3d
  time-of-day slider ("does nothing in XR until you exit"): the skybox's
  `realtimeScale` `setInterval` **perpetually re-queues** render(), so a render is
  always stranded when the session suspends rAF → `updateSky()` (gated behind
  render()) never runs in-session; the data (`demo.time`) is current, only the
  visual is frozen (it "takes effect" the instant you exit and the stranded render
  fires). Diagnostic tell: the sibling **toggle works in XR** — so bindings DO
  flush via the pump; the freeze was skybox-specific. **`await updates()` before
  entry can NOT fix a component with a continuous interval** (it re-queues
  immediately). **Real fix:** drive the visual off the **scene frame loop**, not
  tosijs render() — the skybox now calls `updateSky()` from its per-frame
  `onBeforeRenderObservable` observer (fires in flat AND XR), gated on a timeOfDay
  change. (`await updates()` before `enterXRAsync` kept as general hygiene.)
- **FOOTGUN (general): XR suspending `window.requestAnimationFrame` breaks ANY UI
  code that batches on it** — not just tosijs. Tweens, debounced/throttled layout,
  virtualized lists, IntersectionObserver-driven reveals, CSS-JS animation loops,
  "coalesce N changes into one rAF" patterns: all silently freeze the moment you
  enter an immersive session, and any "already scheduled" flag they hold gets
  stranded. Rules of thumb: (1) route per-frame work through
  `scene.onBeforeRenderObservable` / the XR frame loop, not `window.rAF`; (2) if a
  lib you don't control uses window-rAF, it must be pumped (like `_installXrRafPump`)
  AND flushed before entry; (3) prefer synchronous reactive value reads over
  rAF-deferred DOM projections for anything that must stay live in VR.

## Affordances vs. panel content

- **Always-available affordances go in a fixed toolbar, not as scrollable panel
  rows.** Enter VR started as a row inside the flat gear panel; in the library demo
  (a long scrolling list) it scrolled up and clipped, and it wasn't obvious VR was
  available. Fix: a fixed top-left **toolbar** grouping the gear + Enter VR side by
  side — visible, never clipped, obviously present. Lesson: a control the user must
  always be able to reach (enter VR, exit, home) belongs in chrome, not in
  scrollable content.
- **Emoji as button glyphs:** emoji render in SVG `<text>` and rasterize to texture
  in modern browsers — a fine quick-glyph alternative to icons (the ⚙ gear relies on
  it). Caveats: color-emoji rasterization varies by platform and they **can't be
  recolored/themed** (multicolor glyphs). For accent-following monochrome icons, use
  SVG paths.

## SVG UI text: measure to lay out (2026-07-15)

SVG `<text>` cannot wrap — and the usual escape, HTML in `<foreignObject>`, is **dead in
our pipeline specifically**: `SvgTexture` serialises the SVG to a Blob URL and draws it via
`<img>`, and browsers refuse to render `foreignObject` content from an image-loaded SVG (a
security wall — it would let you rasterise arbitrary DOM and read it back). It only renders
for SVG live in the document. So the answer everyone reaches for first is a trap here.

What actually works — and it's better than it sounds — is to **do our own wrapping**: split,
measure each candidate line with `canvas.measureText`, emit each line as its own `<text>`.
The non-obvious win is that `measureText`/`fillText` call the **same** shaper HTML text does,
so kerning/ligatures/proportional widths come out correct — we're not reimplementing text
_rendering_, only text _layout_. And for LTR UI chrome that layout collapses to "greedy
break on whitespace against measured widths," because the two brutal layers (shaping, bidi)
are respectively done-for-us and absent.

The boundary, on the record: whitespace breaks only — no CJK mid-run breaks, no hyphenation,
no bidi reordering. Fine for labels/HUD/debug; the moment localised text shows up, that's the
line that breaks first, and the escalation is Satori (flexbox→SVG, pairs with the resvg we
already depend on transitively) or HarfBuzz.

**Measure in LAYOUT space, not raster space.** Set `ctx.font` to the size in SVG user units
and compare to the SVG-space width — so the wrap is resolution-independent and bumping the
texture from 384→512 doesn't silently re-wrap every label. (Implemented: `widgets3d-layout`
`wrapByMeasure`/`textMeasurer`/`measureTextWrap`; `widgets3d` `textBlock3d` + `label3d`
`compact`. Debug panel converted — compact block per source instead of a 40px row per line,
which both wasted vertical space and clipped.)

## Next: graphical widgets + floating layers (Tonio, 2026-07-15)

Two directions the measured-layout work unblocks, filed for when we pick them up:

- **Icon widgets** — a button should be able to carry an SVG glyph (or emoji, with the
  recolour caveat above) instead of a text label, and size to it. Now that widgets measure
  content, a button can shrink-wrap its icon/label instead of assuming a full row. This is the
  path to a compact, non-text-hungry control strip.
- **Popups / sub-windows / floats** — so a `select3d` can be a small closed control that opens
  a menu, a menu can be an actual overlay rather than an inline expanded list, tooltips exist,
  etc. Needs a floating layer above the panel's scroll region with its own hit-testing, and in
  VR that means a second quad/panel positioned in front (coordinate-picked like the scene
  panel), not a DOM popover. This is the bigger piece; the text measurement is a prerequisite
  (a menu has to size to its widest item).

## Resolved

- **Time-of-day slider in XR — works** (b3d demo; confirmed in the headset
  2026-07-02). Earlier report of it "not working in XR" did not reproduce.
  Code trace confirmed the write path (`slider3d` → `boundValue.set` →
  `demo.time.value`) and the XR pick routing (`tosi-b3d.ts:1370-1409`,
  un-mirrored x, widget-local `setFromX`) are both sound. Residual (non-bug)
  smell worth remembering: the demo has **three writers to time** — the slider,
  the skybox `realtimeScale: 100` auto-advance (`b3d-skybox.ts:197`), and a 1 s
  sky→`demo.time` feedback `setInterval` (`tosi-b3d.ts:87`) — so the slider
  nudges time rather than owning it. If a control needs to truly own a value,
  don't also drive that value from a timer.

## Known gotchas to remember

- b3d meshes set `rotationQuaternion`, so `mesh.rotation` (euler) is ignored —
  animate the quaternion (or `rx/ry/rz`). Bit the widgets3d demo.
- tjs-lang transpiler: don't alias `BABYLON` to an ALL-CAPS name and reassign it
  in a callback (`B = BABYLON`) — it's rewritten to `const` and shadows a
  module-level `let`. Use a lowercase alias or pass as a parameter.

## Follow-camera jitter — the rules we paid for (aircraft chase)

~6 commits fought chase-camera jitter before it settled. The root causes, so the next
follow/vehicle camera doesn't re-derive them:

1. **Sample the followed entity AFTER it integrates, not before.** Reading the aircraft's
   position at the top of the frame (pre-move) and placing the rig from it lags one frame and
   jitters under acceleration/throttle. Update the chase pivot at the END of the movement step,
   after position + ground clamp, with `node.computeWorldMatrix(true)`.
2. **Parent the rig to a level position+heading pivot — not the airframe.** A camera parented to
   a rolling/pitching mesh inherits its shake. Use a `TransformNode` that carries only position
   and yaw; the camera rides that.
3. **A parented `FreeCamera` ignores parent-roll AND `upVector` for the view.** To bank the view,
   put the roll in the camera's OWN `rotationQuaternion` (`RotationYawPitchRoll(0, lookPitch,
-bank * follow)`), not on the parent and not via upVector.
4. **Don't per-frame low-pass a value you can derive deterministically.** Damping the bank added
   dt-dependent jitter; taking `fbw.bank` directly (the model already eased it) is smooth. Low-pass
   only genuinely noisy sensed inputs, never a clean computed one.

Companion to the `setGameplayCamera` note above — this is the _content_ of a good gameplay camera;
that's the XR-safe _mechanism_ for switching to one.

## SVG UI surface — four input modalities collapse to two event paths (planned)

The first-class SVG UI surface (the flow `box` + overlay/popup, on `flow-layout.ts`) must serve
four input modalities without four code paths — they collapse to **two**:

- **Pointer** — mouse, touch, and VR (controller ray → texture UV → box coords) all feed one
  `handlePointer(kind, x, y)`: hit-test the laid-out children, dispatch, support capture (a pressed
  key / open popup owns the pointer). This is the routing the panels already use.
- **Focus-traversal** — a **gamepad user has no pointer**, so the surface needs directional focus
  navigation: D-pad / stick moves a focus highlight between focusable children, A activates, B backs
  out. Keyboard Tab/arrows ride the same path.

Key insight: **the layout gives directional nav for free.** `flowLayout` returns a box per child, so
"the nearest focusable to the right/down of the focused one" is a spatial nearest-neighbour query
over those boxes — no hand-authored tab order. Focus is also what carries **cross-surface** input (a
floating keyboard targeting a field on another surface) and the **cascade popup**'s active branch.

So `box`'s event model is designed around BOTH from the start — a pointer path and a focus/traversal
path sharing one "which child → activate" dispatch. Pointer lands first; focus-nav is the next slice.

## Show selection with an icon, not with intensity

Selection state (a chosen row, a ticked option) is drawn as an **explicit mark** — `circle` /
`checkCircle` for single-select, `square` / `checkSquare` for multi — never as "the selected one is
brighter".

The reason is channel contention. Hover, focus, pressed, and disabled **all** naturally want the
same encoding: intensity (contrast, opacity, brightness). Adding selection to that pile means
tuning five states against each other on one axis, and the result is always fragile — subtly
different greys that read as "slightly off" rather than as distinct states, and that stop being
distinguishable the moment anything changes (a theme, a background, a viewing angle).

An icon is a **different channel**, so it is orthogonal: a row can be hovered AND selected AND
focused at once and all three still read. Nothing has to be finessed against anything else. That
also means hover/focus keep the full intensity range to themselves rather than each getting a
sliver of it.

This matters more here than in a flat DOM UI, because our surfaces are also **rasterized onto a 3D
texture and viewed in a headset**: at texture resolution, off-axis, through headset optics, small
intensity differences are the first thing to disappear. A glyph survives all of that — it has
_shape_, not just value.

Corollary: **focus and selection are different states and both must show.** With a D-pad you need
to see where you are before you commit to toggling it, so the focus ring stays in addition to the
selection icon. They don't collide, precisely because they're on different channels.

— agreed with Tonio while designing table/list selection; the icons already existed (`checkCircle`,
`square`, `checkSquare`), only `circle` had to be added.

## A popup must stay inside its widget's rect (host routes by child rect)

The keyboard's accent strip opened _above_ the held key — which for the top row (qwertyuiop:
every vowel) placed it outside the keyboard's own rect, drawn over the text field sitting above
it in the panel. Rendering is unclipped so this LOOKED fine; but the host `box` routes pointers
by child rect, so the tap on `ö` was delivered to the field, which ate it. Classic silent
divergence between where something _paints_ and who _owns_ the pixels it painted on.

Fix: the strip stays inside the keyboard — clamped to the top edge, and when clamping would sit
it on the pressed key itself (top row) it opens **below** the key instead. The general rule: an
overlay a widget draws for itself must stay inside that widget's bounds, because the routing
layer doesn't know it exists. (An overlay that genuinely must escape the widget belongs to the
_surface_'s overlay layer, which owns routing for it — that's what menus/panels do.)

Related fix, same session: a sticky accent strip's origin key now types the plain letter (tap
`o` again → `o`), instead of the tap being spent purely on dismissal — "nothing happens" on a
real device read as breakage, not as a spent tap.

## Inner focus: one child, many stops (the escape contract, generalized)

The keyboard is ONE box child but ~35 focus stops, and box-level focus drew one ring around the
whole keyboard — which is noise, not focus. `table` had already solved this shape standalone
(focusMove returns false at the ends so the host can move on); that contract is now a first-class
`BoxChild`/`Widget3d` protocol: `focusMove(dx, dy) → boolean` (false = focus escaped, host moves
on), `focusActivate`, `focusClear`. The box delegates D-pad moves into a focused child that
implements it, hides its own ring (the child draws a per-item one), calls `focusMove` once on
ENTRY with the direction of travel (arriving downward lands on the top row, not wherever focus
last was), and `focusClear` when focus actually leaves.

We first shipped a divergence from table here — a tap only RELOCATED an already-active focus,
never summoning the ring, on the theory that typing is a stream of taps and a chasing ring is
noise. **Device testing reversed it**: the missing ring read as "focus is broken", and it
orphaned the click-then-Space flow (click a key, press Space to press it — the action-button
convention). Focus now follows the press everywhere, as the table does. Lesson: an invisible
state that the user is expected to act on isn't quiet, it's broken — quietness only works for
states nothing acts on.

Related, same session: the field's caret is its focus indicator, so it must be **dim when
unfocused, never hidden** — a vanished caret reads as "focus is lost and unrecoverable" rather
than "focus is elsewhere" (with two fields on a panel, dim-vs-bright is also what tells you
which one is live). And the host box reflects focus INTO widgets via `setState` — the widget's
own taps can only ever turn its focus ON; only the host knows when focus comes back.

— from Tonio's on-device keyboard test (drag-selects-text, eaten accent tap, whole-keyboard ring)

## A scene-picked surface needs capture semantics — and the camera must yield

Routing scene picks (texture UV → `surface.handlePointer`) is not enough to host UI on a
plane. Two things the flat overlay gets for free must be reproduced by hand:

1. **The camera yields during a UI press.** With an orbit camera attached, a press on the
   panel starts BOTH a UI gesture and an orbit — the view rotates out from under the pointer,
   the up's pick misses the plane, and the surface never hears the release. Detach the camera
   control on a panel-press, reattach on release. (Symptom on device: "click a key and it
   just orbits, key stays stuck".)
2. **An up that lands off the plane still ends the gesture.** The flat overlay gets this from
   `setPointerCapture`; the scene path must send `leave`/`up` itself or the pressed child is
   captured forever. Same family as `BoxChild.handlePointer` capture and the accent strip's
   stay-in-rect rule: every pointer contract the DOM gives you for free has to be restated
   once input arrives via picking.

If a third demo needs this, it's time to fold the whole block (pick routing + camera yield +
capture) into `b3dSvgPlane`/a `surfacePlane` helper instead of copying it. **(Done,
2026-08-03: `panelScene` in b3d-svg-plane — the fourth copy triggered it. Six demos now use
it; a demo goes dual-presentation in two lines.)**

— from Tonio's on-device VR keyboard test

## Coda: the lost-pointerup saga — root cause found

The chain, in full, because each link is a lesson:

1. The VR keyboard demo wrote `pointerEvents: false` — but the attribute is `'on' | 'off'`
   (per the no-default-true-boolean rule), and **tosijs silently discards a wrong-typed
   write** (filed as tosijs#24). Pick→DOM event forwarding stayed ON while everyone
   believed it off.
2. The forwarded events carried **the physical mouse's `pointerId`**, and bubbled into the
   flat demo's listeners — whose standard `svgEl.setPointerCapture(e.pointerId)` then
   captured the REAL mouse to the flat SVG mirror. From that moment the browser rerouted
   every real move/up away from the canvas: Babylon saw downs and no ups.
3. Downstream, one lost up wedged every routing layer (stuck tints, phantom captures, an
   orphaned space-press eating the next click) — now moot, but the self-healing it forced
   (down-flushes-stale-gesture at keyboard/box/surface) stays: it converts ANY future lost
   up into a free recovery.

Durable rules extracted: **synthetic events must never carry a real pointer's id** (a
capture on them can hijack the physical stream — b3dSvgPlane now uses a reserved id);
**"off" must be verified, not assumed** (read the prop back when a flag guards routing);
and debugging order — when clicks vanish, tape the DOM layer FIRST (window-capture
listeners showed the up's true target in one probe, after days of plausible theories
above it).

— diagnosed with Tonio's console tape + live-page event taps, 2026-08-03

## One gesture contract, owned by the library — and screen coordinates don't exist in VR

Tonio's review of the dual-presentation demos caught bespoke drift red-handed: the flow box
didn't orbit but its buttons worked in VR; the resizable box orbited but its grip was dead in
VR. Two causes, both now owned by `panelScene` instead of per-demo code:

1. **Screen coordinates don't exist in a headset.** The resizable demo's catcher picked via
   `scene.pointerX/pointerY` — a screen concept. Flat, that's the mouse; in an immersive
   session there is no meaningful screen point, so the catcher never hit and resize was dead.
   The rule: gesture collection goes through the event's **pick ray** (`pickInfo.ray`), which
   is the mouse ray flat and the controller ray in XR — one code path, both worlds.
2. **Orbit-vs-UI is a POLICY and must be explicit.** Two demos shipped two accidental
   policies (any-press-claims vs grip-only-claims). `panelScene` now takes a `claim(x, y)`
   predicate — default: every panel press is UI (drag the background to orbit); a resize grip
   passes its hit-test so inert panel body still orbits. Different behaviour is now a stated
   choice, not an accident of which demo you copied from.

The catcher quad generalized into `panelScene` too: every claimed gesture samples a frozen
gesture-start frame (the plane's world matrix at the down), so a target that moves or rescales
its own plane mid-gesture — resize! — stays stable, and the whole thing works flat and in VR
identically. Also fixed alongside: `b3dSvgPlane` now routes the texture's alpha to the mesh
(`opacityTexture`), so a panel's rounded corners sit on transparency instead of writing checks
an opaque black substrate couldn't cash.

— Tonio's cross-demo VR review, 2026-08-03; the factoring critique ("good behaviour lessons
from one demo don't make it across demos") is the durable point: interaction contracts belong
in the library, demos only choose policies.

## The SVG UI family is namespaced: `ui.box`, `ui.table`, `ui.keyboard`

The surface's exports are common nouns (`box`, `table`, `button`, `edit`, `insert`…), and a
library barrel exporting bare common nouns collides with every consumer's own vocabulary.
Tonio's call at the 0.6.0 rc gate: put the family in ONE container named `ui` — the noun
stays simple (`ui.table` reads as well as `table`), the top level stays clean, and the
whole surface has one discoverable home. Types stay top-level (PascalCase doesn't pollute,
and types can't live on a const). The rc window made the rename free; after final it would
have been a breaking change. Demos import `ui` and destructure, so their bodies read
unchanged.

## Popups should be NEW SURFACES, not crammed into one

**Decided 2026-08-18 (Tonio).** A popup — a menu cascade, a dropdown's open
list, a debug panel — should spawn an **additional surface**, a second plane
floating above the first, rather than being laid out inside the opener's SVG.

> "In 3D (and especially VR) we actually control the universe in a way we don't
> in the browser. We should leverage that, rather than trying to make it all
> work in a second-rate single 2d panel."

### What this retires

`DECISIONS.md`'s `select3d` entry said a dropdown "**MUST** grow the panel's layout
(stackLayout re-flows) rather than a DOM-style absolute popover — a popover
won't rasterize into the VR texture."

That constraint is **real but escapable**, and noticing which is the whole
point. It is true that an absolutely-positioned popover cannot be drawn outside
the SVG that becomes the texture. It is _not_ true that a popup must therefore
live inside that SVG. The third option — **another texture, on another plane** —
was invisible because we were reasoning inside a browser's frame, where there is
exactly one window and overlapping UI is a z-index problem.

In a scene there is no such scarcity. Planes are cheap, they can sit in front of
each other with real depth, and they can be _somewhere else_ entirely.

### Why it is better, not merely different

- **The opener does not reflow.** Today, opening the debug tool shoves the
  author's controls down the panel — the content you were reading moves because
  you asked a question about something else. A second surface leaves the first
  alone.
- **Tear-offs become natural.** If a popup is already its own surface, "keep
  this open and put it over there" is a re-parent, not a feature. The debug
  readout you want to watch _while_ flying belongs beside you, not stacked in a
  menu you have to hold open.
- **Depth is a free channel.** A popup slightly nearer the viewer reads as "on
  top" without a z-index, a shadow, or a scrim — the thing 2D UI spends real
  effort faking.
- **It matches how the hardware wants to be used.** A headset's advantage over a
  monitor is that UI can occupy space. A single panel with everything crammed in
  is a monitor emulator.

### The model

- A **surface** is a plane + an `SvgTexture` + a pointer router. We already have
  all three (`svg-texture`, `frame-panel`, `panelScene`).
- A **popup** is a child surface, placed relative to its opener and owned by it:
  closing the opener closes it, and it inherits the opener's frame so it travels
  with it.
- A **tear-off** is a popup PROMOTED to a frame of its own (`rig` or `world`),
  at which point it stops being owned and stays where you put it. That is a
  re-parent plus a lifetime change — see `SPATIAL-DESIGN.md`, which already has
  the transform math for exactly this move.

### Open questions (do not guess these — try them in a headset)

1. **Placement.** Offset in the opener's plane, or arc'd toward the viewer? A
   popup that appears co-planar may be hard to distinguish from its opener.
2. **Reach.** In VR the popup must land where your hand already is, not where
   the geometry says. This is probably the hardest part and the one most likely
   to need a controller in hand to settle.
3. **Budget.** Each surface is a texture. `perf-probe` should cap concurrent
   surfaces per tier, and the ambient allocator's rule applies: something that
   cannot have its honest minimum switches OFF rather than degrading.
4. **Pointer routing across surfaces.** One ray, several planes — the nearest
   hit wins, but capture (`widget-box`'s drag-survives-leaving-the-track
   contract) has to survive a ray crossing between surfaces mid-drag.
5. **Flat parity.** Flat, this could be one overlay with several absolutely
   positioned panels — which is what `surface.ts` already does. The two
   presentations may legitimately differ here, and if so, say so out loud
   (see "One UI, two presentations": divergence is a bug _until proven
   otherwise_, and this may be the proof).

### Building it: three things the first cut got wrong (2026-08-18)

1. **The element owns the transform.** Writing `mesh.position` did nothing —
   `AbstractMesh.render()` rewrites it from the element's `x/y/z` every frame, so
   the popups sat at the origin looking unplaced. Same family as `ry` being
   degrees: when an element manages a node, the element's fields are the source
   of truth and the node's are output. A drag behaviour hits this too, which is
   why the drag syncs back into `x/y/z` instead of being left to move the mesh.

2. **`b3d-svg-plane` was clearing a parent it never set.** Its `cameraRelative`
   sync ran `mesh.parent = null` unconditionally whenever the flag was off,
   which silently tore off any parent a caller had set, one frame later, with no
   error. Fixed by recording whether WE parented it — the identical shape as the
   pause bug that re-attached cameras it had never detached. **The rule: a guard
   must record what you did, not observe what state the object is in.**

3. **A free drag comes apart the moment you orbit.** Tonio: "if you rotate the
   camera and drag a surface, horrible things happen." Constrained to the
   panel's own normal (`dragPlaneNormal` + `useObjectOrientationForDragging`), so
   the gesture means the same thing from every angle: you slide it around its
   face, which is what a flat panel affords.

Bring-to-front is a real depth change, applied **toward the camera** rather than
along world −Z — "in front" is a viewer-relative claim, and a stack arranged on
a world axis is only correct from one side of the room.

## An in-headset readout beats three good hypotheses (0.7.0, VR pass 2)

The phantom-collision hunt cost three wrong theories — floating-origin desync, a
CoG pivot, an incomplete own-mesh exclusion — each plausible, each refuted by
measurement, none of them the bug. What ended it in one round was a **two-line
readout in the Perf panel** that printed the name of the mesh the ray had called
ground: `hit=frame-panel`. The UI. Sitting in front of the cockpit, being swept
as terrain.

The same thing happened twice more in one sitting:

- "The left stick is broken" → the readout showed `L:0.00,0.00`, **not** `L:—`.
  Controller present, stick present. The rig coordinates were in the hundreds
  and free-fly walks at 2.5 m/s, so movement was ~0.5% of the scene per second.
  Turning is angular and therefore scale-free — which is exactly why one stick
  felt fine and the other felt dead.
- "The panel is behind me" → `seed done` killed the sign-error theory and left
  the real one: the eye frame takes its yaw from `eyeYawOffset`, not the head.

**The rule this earns:** in XR there is no console, `window.rAF` is suspended,
and the tester is a human describing a world you cannot see. Under those
conditions a hypothesis is expensive and a printed fact is cheap. Build the
readout FIRST — before the second hypothesis, not after the third — and make it
name things (a mesh name, a stick's axes, a captured yaw) rather than report
health. `b3d.addDebugSource` exists for this and costs a few lines.

**Corollary, learned the same day:** an instrument that can lie is worse than
none. The first version of the crash reporter covered only the ground-contact
path, while the actual killer was the impact sweep — which called `crash()` with
no report at all, so the panel would have said "no crash yet" for the very bug
it was built to catch. Check that every path which can produce the symptom
writes the record.

## The window frame in 2D, depth and collision in XR: don't cheat the medium

Tonio, during the 0.7.0 tag run:

> There is a family of usability issues in web UX that basically come down to
> DOM elements are clipped to a window whereas a real UI can layer above and
> outside a window. In XR UX the equivalent issue is that depth and collision
> are best treated as "reality" in the same way the window frame needs to be
> treated as "reality" in the 2D web.

**The 2D pathology.** A DOM element lives inside its container's clip and
stacking context, so `z-index` is a LOCAL claim: it cannot lift you out of an
`overflow: hidden` ancestor, and it means nothing across stacking contexts. The
only real fix is to leave — render at the document root. Native UI does not have
the problem at all, because menus and tooltips can extend past the window.

**The XR analogue is exact.** Depth and collision are the reality you do not get
to opt out of. `renderingGroupId` is `z-index`: a COMPOSITING claim. Reached for
it for the same reason people reach for `z-index: 9999`, and it failed the same
way — a respawn dialog buried in terrain was set to render in group 1, painted
in front, and became **untouchable**, because picking is geometric and does not
care what you drew last. Visible-but-dead is worse than honestly buried: it
invites a press that cannot land.

**The rule: place it somewhere real, don't composite it on top.**

- 2D: escape the container. Render at the root, then position deliberately
  (which is what `placePopup`'s flip/clamp is for).
- XR: put the thing at a real location with clear line of sight, and let depth
  do what depth does. The design that follows is world-placed dialogs with
  **gaze recovery** — if you look away for ~2s it re-picks a spot and comes to
  you — which gets findability without the panel chasing your eyes.

**The corollary we already got right.** "Popups should be NEW SURFACES" was this
same insight a month earlier: _"in 3D (and especially VR) we actually control
the universe in a way we don't in the browser."_ A popup becomes another plane
at a real place, rather than something crammed into a parent's rect — the exact
equivalent of rendering at the document root instead of fighting the clip. The
lesson is that the 3D version of a 2D escape hatch is usually _more_ honest, not
less: you have somewhere real to put things.

**Smell test for the next one.** If a fix makes something LOOK right without
changing where it IS, ask what else keys off where it is — picking, collision,
occlusion, audio. In 2D that list is short. In XR it is most of the system.

## A plane's face is −Z, and three panels gave three different answers (2026-08-26)

**Symptom:** _"the death / respawn dialog was flipped horizontally"_ (Tonio, headset
run). Not headset-specific — it was mirrored flat too, and had been since 0.7.2.

**Cause.** A Babylon plane's visible front normal is local **−Z**, not +Z. (Verified,
not assumed: `MeshBuilder.CreatePlane` normals come out `(0, 0, -1)`, and our
`rounded-rect` geometry matches it deliberately.) The world-dialog placement aimed the
panel with the obvious `yaw = atan2(dx, dz)`, which points local **+Z** at the eye — so
you are looking at the **back** of the panel.

**And the back does not vanish, it MIRRORS.** A `doubleSided` plane's back faces reuse
the front's UVs, so the texture renders reversed. `doubleSided` defaults to `'on'`. That
is the whole reason this survived a release: a single-sided panel would have been
invisible and fixed in minutes, whereas a mirrored one still reads as "a panel", still
has a button roughly where you expect, and just looks subtly wrong until you try to read
it. **A bug that degrades gracefully is a bug that ships.**

**The finding is not the mirror — it is that we already knew.** Both other panel sites
had hit this and each solved it locally, with near-identical comments:

| Site                                              | Faces     | Compensation                                       |
| ------------------------------------------------- | --------- | -------------------------------------------------- |
| `frame-panel`                                     | +Z at you | `tex.uScale = -1`, `uOffset = 1`                   |
| `tosi-b3d`'s XR settings panel                    | +Z at you | the same U-flip, **plus** `1 - uv.x` on every pick |
| world dialog (`placement="world"`, added for #35) | +Z at you | **none** — mirrored                                |

Three panels, three answers, and the third one was written months later in a different
file by someone (me) who had read neither comment. The knowledge existed and did not
travel, which is the same failure mode as `isNoCollide` being an opt-out clause every
predicate had to remember — and the same fix: **put it in a named, tested function so
the answer travels with the call.** That is `dialog-placement.facingYawDeg`, whose test
asserts the property that actually matters — turn the plane's visible face by this yaw
and it points at the eye — rather than asserting an angle.

**Face the viewer with the FRONT; do not compensate.** The U-flip is a second wrong
turn cancelling the first, and it costs a third: the pick returns raw mesh UVs, so
anything that flips the texture must also flip the pick or every right-aligned control
maps to the dead zone (`tosi-b3d` learned that one the hard way). Turning the panel the
right way round fixes display and touch together — the world dialog's `1 - uv.x` bug was
fixed by the same one-line change, before anyone noticed it existed.

**Now unified (2026-08-26).** All three go through `dialog-placement.faceViewer`,
which aims the plane's visible face at a point; both `uScale = -1` compensations and
the settings panel's `1 - uv.x` pick flip are gone. Verified in a headset the same
day — including a deliberate crash with a tilted head, which raised the next
question below.

**And the tail that nearly got away.** Turning a panel around reverses the apparent
sense of a ROLL, so the change is only safe if every caller flips its roll too. I
reasoned that the geometric flip and the dropped texture-mirror cancelled — they do
not. It survived because the only roll in the library is `rollDeg: 180` on the
grip-space anchors, which is symmetric and agrees with the wrong answer; a
`<tosi-b3d-panel roll="37">` would have silently mirrored. A test at 0°, 180° **and
37°** caught it, and `faceViewer` now owns the negation so no caller has to remember
it. **Pick the test case that can disagree** — 0 and 180 were the two values in use,
and both were blind to the bug.

The geometry facts are pinned in `babylon-orientation.test.ts`: `CreatePlane` normals
are `(0, 0, -1)`, a `DOUBLESIDE` back reuses the front's UVs, `faceViewer` aims the
face from any direction, and the image's top-right lands in the same world position
before and after the change.

**Open: should a dialog's ROLL follow your head?** Lie sideways on the ground — very
often because you are DEAD, which is when the respawn dialog appears — and a world-up
dialog reads at 90°. Answer when we get to it (deferred to the first-person locomotion
push, see TODO): **yes, but with a dead zone and a hold, never continuously coupled.**
Roll is a different kind of thing from position and yaw/pitch — those say where the
dialog IS, and roll says nothing, so matching your head costs nothing from the
world-object contract. Reading is retinal; your vestibular system does not rotate your
text recogniser. The rule that falls out and generalises: **the more a surface belongs
to the world, the more world-referenced its roll; the more it is addressed to the
player, the more retinal.** A sign on a wall stays world-up; a modal dialog does not.

## ensemble is the forcing function (2026-09-01)

Everything in the SVG UI this cycle came from one adopter building a real
editor on it, and it is worth naming why that worked so well.

A game exercises this UI shallowly — a HUD and a pause menu. An editor is a
dense forms application, and it hit all seven of #37's items in its first
property panel. Then building our own theme editor, which is the same kind of
customer, found six more defects in a day: the theme reaching nothing at all,
colours arriving as `Event` objects, ragged control metrics, `lineHeight` and
`padding` inert, web fonts dying in rasterisation, icons ignoring
`strokeWidth`. None would have surfaced from a demo that shows a widget
working.

Tonio: _"ensemble will keep us honest here and also make building more complex
stuff with tosijs-3d (including demos) MUCH easier."_ Both halves matter — the
honesty is the part we feel now, and the leverage is the part that pays later.

**The lesson to keep: build the hardest customer yourself.** A dense, genuinely
useful piece of UI is worth more than any number of one-widget examples, and it
is worth shipping as a component rather than a demo, because a demo drifts from
the thing it demonstrates.

### Corollary: our layout model is an asset, not a shortfall

HTML's layout rules are, as Tonio puts it, "almost diabolically weird" — margin
collapsing, percentage heights against unsized parents, `min-width: auto` on
flex children, stacking contexts. A drawing tool over HTML must either
reimplement CSS faithfully or lie about what you drew.

The SVG UI has its own model (`flow-layout`, `stackLayout`, `rowColumns`,
`panelFit`), pure and tested. That looked like a cost when it was written. For
a panel editor it is the enabling property: **what the editor shows and what
the runtime does can be the same code.**

## A gesture belongs to where it BEGAN (and AmigaDOS did not)

Tonio: _"The entire AmigaDOS OS fired events on mousedown and I couldn't explain
to Amiga-philes why this was incredibly stupid :)"_

The reason is that a press is a _proposal_ and a release is the _commitment_.
Firing on press removes the only chance to change your mind — you cannot slide
off a button you aimed at badly, so every mis-aim is a committed action. That
matters more here than on a desktop: aiming a controller ray from two metres, or
a fingertip on a moving panel, misses far more often than a mouse does.

The rule has now paid for itself three times in this codebase, each time as a
bug found rather than a principle applied:

- **`iconGrid3d`** — a release landing off the pressed cell does not fire, so a
  mis-aimed press can be aborted by sliding away.
- **`inputField`'s keyboard glyph** — the first version tested the live x, so a
  scrub that merely _ended_ near the right edge got swallowed by the glyph zone.
  The gesture now latches on the press.
- **`inputField`'s auto-open** — the panel overlay dismisses on `down` (the
  conventional menu behaviour, and the Amiga mistake in miniature), so the
  matching `up` arrived at the field with the preference newly on and
  _re-summoned_ the keyboard that press had just dismissed. A release with no
  matching press is not a tap, and must not act.

The third is the interesting one, because dismiss-on-press is genuinely
conventional and defensible — a menu should be gone before you act on what is
behind it. The lesson is not "never act on press", it is that **a press-handler
and a release-handler must agree about whose gesture it was.** Ours did not, and
the symptom was a control that would not turn off.

## SVG components cannot be custom elements — measured, not assumed

2026-09-12. Tonio, thinking about shipping the SVG UI as reusable parts:
_"should we have an SvgComponent base class, say, that basically lets us ship
Svg custom-elements that just work, including something like tosi-slot (I don't
think the shadow DOM is even a tiny bit useful for svg components)."_

The instinct is right and the platform is harsher than the instinct. Measured in
Chrome, four probes:

|                                                    |                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| custom tag created in the SVG namespace            | **never upgraded** — `constructor` is plain `SVGElement`, no lifecycle, ever            |
| HTML custom element appended inside `<svg>`        | upgrades (`connectedCallback` runs), but it is XHTML-namespaced and **does not render** |
| `attachShadow` on an SVG element                   | **`NotSupportedError`**                                                                 |
| `attachShadow` on that HTML element inside the svg | allowed — and still does not render                                                     |

So shadow DOM is not merely useless here, it is unavailable; and the custom
element route is closed from both ends. Custom element upgrade is HTML-namespace
only, and anything in the HTML namespace inside an `<svg>` is an invisible node.
**There is no arrangement in which `class SvgThing extends HTMLElement` draws
inside an SVG.**

### What that leaves, and why we are most of the way there already

Everything the question wants — named, reusable, composable, slot-like parts —
is achievable; it just cannot be spelled with `customElements.define`. It is a
component system over SVG DOM, and `widgets3d` / `box` / `surface` are already
an informal one:

| a component system needs  | what we have                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| instantiation             | factories: `slider3d(...)` → `{ el, layout, hitTest, handle }`                                    |
| composition / slots       | `widget-box.ts` — literally "the seam letting `widgets3d` controls live inside a `box`/`surface`" |
| a host / mount lifecycle  | `setHost(host)`, but only some widgets implement it                                               |
| layout                    | `flow-layout.ts`, `widgets3d-layout.ts`                                                           |
| events                    | `handlePointer(kind, x, y)` — coordinate-based, which is why it works on a texture in VR          |
| **identity / a registry** | ✗ nothing. No name → constructor map                                                              |
| **serialisation**         | ✗ nothing. A panel exists only as the code that built it                                          |

The last two are the gap, and they are exactly the two an EDITOR needs. Which is
the same shape [`tosijs-3d-ensemble`](https://github.com/tonioloewald/tosijs-3d-ensemble)
arrived at for scenes: a domain-free format, a registry of features, an
instantiator, and an editor over the top. Ensemble's format layer is
deliberately domain-free and has a test pinning it (`domain-free.test.ts` builds
a botanic garden with no combat in it), so "a UI vocabulary registered into the
same format machinery" is a question worth asking rather than an obvious no.

### The position

- **Do not** write `SvgComponent extends HTMLElement`. It cannot work, and the
  way it fails — an element that upgrades, runs its lifecycle, and draws nothing
  — is the kind of failure that takes a day to believe.
- The DOM-overlay case (a panel in a page, not on a texture) is the one case
  where a custom element is legal, because there the `<svg>` is the component's
  own child rather than its parent. `b3d-svg-plane` already does this. That is a
  WRAPPER, not an SVG component.
- The reusable-parts problem is a registry plus a serialisation format over the
  factories we have — and if that format exists, an editor that emits interfaces
  follows from it, rather than the other way round.

## Extra information goes in a POPUP, never in more rows

2026-09-13. Tonio, on the panel's debug toggles: _"Having one of these info
panels push out the panel layout is a bad experience."_ And, on why it had ended
up that way: _"It should be super easy to make popups so that it's the low
friction way of presenting additional information."_

The second sentence is the diagnosis. Nothing about the old design was a
decision — `showLayer` had existed for months, it takes widgets directly, it is
unbounded and it behaves identically flat and in a headset. But it was reachable
only from INSIDE a widget and it wanted an anchor, while adding rows was a
one-liner. **Friction picked the design.** So the fix is not "use popups more",
it is `panel.popup({ title }, ...widgets)` — one call, with a Close button and a
height cap supplied, because otherwise every caller writes the same two lines
and one of them forgets.

### The rule

> **A control belongs in the panel. Information about what the control did
> belongs in a popup.**

A panel that changes height when you press something moves every other control
you were about to use — and if the thing you are inspecting is performance, it
moves the thing you are measuring while you measure it.

### The sweep, and what it found

Swept `widgets3d` for the signature — a `layout()` whose height depends on
state:

|                      |                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| debug tools          | **was the case.** Now popups                                                                                        |
| `keyboard`           | already `showLayer`, and the original reason it exists                                                              |
| `select3d`, `menu3d` | already popups                                                                                                      |
| `textBlock3d`        | height follows its line COUNT, which is real — but it now lives inside a popup, so it reflows that and nothing else |
| everything else      | fixed height, or derived from content that does not toggle                                                          |

So there was exactly one offender, which is worth recording precisely: the value
of this change is mostly in the RULE and in the one-call API, not in a pile of
conversions. The next info panel is the one it saves.

### What a popup still owes you

- **A way out that is always reachable.** The first version put Close at the
  bottom of an uncapped popup, which ran off the page and took the exit with it.
  `maxHeight` defaults to the panel's height so a long readout scrolls.
- **Not to lie about being open.** Drive the popup from the same state the
  button's lit appearance reads, or a dismissal from outside leaves an icon
  claiming something is open. `_syncDebugPopups` opens and closes against
  `_debugOpen` for exactly this reason.
- **To die with its opener.** A repaint replaces the panel's SVG and the layer
  goes with it; handles held across that point at detached DOM.

## Rebuild the element, never the plane (2026-10-18)

A panel in the scene is an SVG drawn into a texture on a plane, and drawing is
asynchronous. Every rebuild used to dispose the plane and make a new one, which
is blank until its texture lands. On a laptop that is inside a frame, so nothing
showed; at headset speed (measured in headless Chrome at 4x CPU throttle) the
scene showed through the settings panel for two or three frames on every icon
press. A click landing in that gap was lost too (ensemble, one run in four).

So a structural change builds a new panel ELEMENT (its rows' closures cannot be
reused, see "One UI, two presentations") and gives it to the SAME plane: the
texture keeps the old picture until the new one is drawn. Four places did the
old thing and all four now do this: the flat settings panel, the headset one, a
system panel whose content is swapped, and the flat panel layer (now reconciled
per panel, so adding a system button no longer rebuilds the bar and every pin).

Two things ride along. The new element is scrolled to where the old one was, or
a toggle at the bottom of a long panel threw you to the top. And a rebuild that
arrives during a press waits for the release (`panel3d.pressing`), or an
unrelated refresh ended a slider drag under your finger.

What still blinks: the headset settings panel's debug popups, which belong to
the old rows and are closed and reopened. And a panel whose content changes
SHAPE still jumps in size; that is a resize, not a blank frame.

Lesson for testing: a timing bug of this kind does not exist at laptop speed.
`bun bin/xr-emulate.ts … --cpu 4` slows the page while the scripts run.

## A good trackpad hides a bad default (2026-10-27)

Babylon's orbit camera zooms by a FIXED step, about 0.8 m a mouse notch. On a
Mac trackpad, whose pinch sends many tiny, smooth wheel events, that felt fine;
on a Windows PC trackpad, which sends fewer and coarser ones, the character
builder went from its default view to far too close in one or two events and
nothing in between could be reached. `touchOrbit` now zooms by a share of the
distance (Babylon's `wheelDeltaPercentage` at 0.01: a 100-unit notch moves about
1%, and inertia carries it on), which
is the same feel at arm's length and across a field.

The lesson is about where to test, not about zoom: the best input hardware
smooths over defaults that are genuinely bad. Try a control on a mediocre
mouse and a PC trackpad before calling its feel done.

## Tips are surfaces, not windows (2026-11-18)

Tonio: "We need tooltips and info cards to work properly as actual spawned
windows." A tooltip or an info card drawn inside its panel is clipped by the
panel, the same failure popups had: the inventory's card for the top row ran
under the title bar. So a tip is a popup surface of its own (`showTipSurface`),
placed against what it describes (under it for a tooltip, beside it for a
card).

It is NOT a window, though. A window you can grab and close; a tip has no
chrome, no drag, joins no popup stack and is never picked, so it never takes a
press meant for the thing under it. It draws in a later rendering group, so it
sits over every panel and popup without a depth to tune (a rendering group
changes what is drawn, not what is picked, and that is exactly right for
something that must not be picked).

Focus shows it as hover does: a D-pad focus on a thing opens its card.

## Interface guidelines: immersion levels and the radial system bar (2026-11-25)

The aims, in Tonio's list: **discoverability, forgiveness, progressive
disclosure, recognition over recall, direct manipulation.** Radial menus are
a new tool for all five, and they let a scene decide how much UI it shows
without taking any of it away.

**Radial menus and Fitts' law.** A slice runs out to the edge of the screen,
so its target has no far edge to miss: a flick picks it. That is why a ring
is the fastest menu on a pad and one of the few with no aiming in 3D. Used
backwards, the same law makes danger expensive: `apart` makes a choice small
and lonely, and `gated` asks for a deliberate two-part gesture (straight out,
then sideways, like reverse gear). Forgiveness is built in: letting go
without pointing does nothing.

**Immersion levels** (planned, not built). How much chrome shows by default
is a scene's choice, from full (the system bar and panels visible) down to
none at maximum immersion. Nothing is lost at any level, because the system
bar is always one hold away as a ring:

- **D-pad up, held:** the system bar as a ring (built: `openSystemRing`). It
  replaced putting the pad's focus on the bar, which made you step along a
  row you might not even see. A ring is cleaner and more direct.
- **Both grips, held still**, in a headset (built, 2026-11-26): the same
  ring. Each grip alone already has a job (altitude in VR, grabbing the room
  in AR), and both at once held still has none, so the chord costs nothing.
  Not while a player is driven: a game has the bumpers.
- **Either trigger, held**, at maximum immersion only (planned): the same
  ring, where the triggers are not needed for anything else.
- **A wrist affordance** in a headset (planned, #4297): a copy of the system
  bar pinned to the left wrist, to be tuned on a headset (whether it shows
  only when you turn your wrist to look is one of the things to settle).

**Hierarchy.** Picking an item can open a sub-ring in its place (built: an
item's `items`; a bar menu becomes a sub-ring of the system ring). Going
back up is a slice at twelve o'clock, **back**, picked like any other. The
first design split the centre into back (top half) and dismiss (bottom
half); it failed in use (2026-11-26): a stick cannot pick the middle at all,
and the halves made a sub-ring work differently from the ring above it. So
every level takes the same gesture: press what opened the ring (or A),
point, let go. Letting go in the middle is still the way out. Recognition
over recall: every level shows its choices with their icons; nothing has to
be remembered as a chord.

**Show what is current.** A menu of choices wears the current one: a bar
menu's button shows the chosen option's icon, the system ring's slice for it
does too, and a ring's centre names the checked item.

**Resting discloses** (Tonio: yes to disclose on holding on an item, and to
popping on a hold too). Rest on a sub-ring item and it opens with the hold
kept, a marking menu: one stroke through the levels. Rest on back and it
pops a level. After a level opens by a rest, the slice the
pointing is on does not light until it moves off; waiting for the middle
(the first rule) made reaching the next choice a detour through the centre.

**Other platforms' gestures are the open question.** Vision Pro (eyes and
pinch, no controllers), Android XR, Meta's glasses and Quest 3 hand tracking
each offer a different, small set of gestures, and we do not yet know which
map onto hold, point and let go. Vision Pro cannot be tried here for now
(the nearest place to try one is Germany). The working bet: the radial ring
and the system bar convention cover a lot of these situations, since all
they need is a way to open, a direction, and a release.

## A panel out of view is its header at the edge (2026-11-26)

Tonio: *"When a floating panel would go out of view we should reduce it to a
rounded header at the edge of the visible frustum to avoid tunnel vision
issues especially with 3d overlay passthrough like on Xreal Aura."* On
optical see-through glasses the picture is a small window in what you see,
so a panel cut by the display's edge draws the window's frame: you see the
tunnel you are looking through.

This is a principle of ours, for every display, not a platform's rule we
follow: the edge of the display never cuts a panel. Android XR has exactly
this problem, conspicuously (its panels are cut by the edge of the view), so
platform guidance is no guide here.

So in a headset a panel that would go out of view folds to a tab at the edge
of the view (see edge-tab), on the line from the middle of the view toward
the panel, and opens where it was when you look back. A tap on the tab brings
the panel to your gaze, which also makes the tab the way to recover a panel
left behind you.

The thresholds are a choice worth knowing: it folds when more than a tenth
of it would be past an edge (not at first touch, or a panel being read at
the edge would fold under you), and opens only once it fits with a margin, so
it cannot flicker. A panel bigger than the view stays open while the middle
of the view is on it. The view is both eyes' shared view, and a tab is
fitted by its real corners: off the axis of a wide headset a tab covers
nearly twice the tangent its size suggests, and the first version ran off
the inner edge of one eye in the emulator.

The system bar does not fold (it has no header). It is placed in view
instead (below).

## The system bar is in view, where it is noticed (2026-11-26)

Tonio: *"Placing the system bar safely within the view frustum is table
stakes though. And of course we probably want to keep it within natural
peripheral noticeability because the system bar is probably a bit too high on
the quest to be noticeable."* It was 66° up: out of view even on a Quest.

(Superseded 2026-12-09: the bar now sits at the top of the person's view, about
20° up on a Quest 3, and never above the lens. See "A setting about the view is
set ON the view" → "The system bar marks the top of the view".)

It now sits 15° above the horizon (`XR_BAR_NOTICE_DEG` in panel-orbit). A
natural gaze runs 10 to 15° below the horizon and we notice things readily
within about 30° of where we look, so 15° up is at the top of that, just above
where content sits. On a display whose view does not reach that high with a
3° margin, it goes lower (`xrBarElevation`), measured from the headset's own
eye projections on its first frame, so see-through glasses with a small window
get a bar inside it without a setting.

Panels opened from it, and the settings panel, hang under it as before, and
on a short display are lifted so their bottom stays in view (`hangUnder`), but
never over the bar: a panel taller than the room overhangs the bottom and
folds until you look down at it.

## UI is UI-sized, pinned over its thing (2026-11-26)

Tonio: *"Sizing should be fixed as optimal UI display. Pin point should be in
screen space centered on the thing but UI elements should be legible. This
also applies for example to the shopkeeper plaque which is usually too small
to read and the dialog balloons which again should be UI sized (a person off
in the distance in a comic book doesn't have tiny illegible speech
balloons)."*

So anything you read keeps one size in view, whatever its distance: a frame
panel's `viewSize` (degrees wide; pinned by its centre, or by its bottom so a
label grows up and away from the head it sits on). Nameplates are 12°, speech
balloons 26°, rings about 23°. Where it is stays the thing's: the label is
over the head, the ring where the ray met what it pressed. Distance still
declutters (nameplates fade past a few metres), but never by shrinking text
below legibility.


## A press on nothing dismisses; a press on a panel focuses it (2026-11-26)

Tonio, on whether flat should match the headset (where a trigger on nothing
closed the inventory and a flat click on the scene did not): *"I think they
should match (i.e. background click dismisses (clicking on another panel, if
there were one, should focus is)."*

One rule on every surface, the one windowed desktops already taught everyone:

- A press on the BACKGROUND (the scene, not a panel, not the glass pad)
  closes the transient panels: the settings panel and the one-at-a-time
  system panels. Panels that live beside others (`exclusive="off"`: a HUD, a
  tool palette) stay, as a desktop's palettes do.
- The press that dismisses is spent on dismissing. It does not also jump or
  fire: you were looking at a menu, and a gun going off as you close it is the
  worst kind of surprise. In a headset the trigger is claimed; flat, the
  pointerdown is cancelled, so the game's mouse never sees it.
- A press on a PANEL brings it to the front and gives it the keyboard and pad
  focus (Tab, the D-pad). Opening a panel focuses it too. Before, the focus
  went by a fixed order (settings first, then whichever system panel opened
  first), so Tab could move the focus in a panel you were not looking at.

The glass pad does not dismiss: thumbing a stick while a chest's panel is up
is walking, not a click on the world.

- A press on the background also stops TYPING: a text field that had the
  keys gives them back, as clicking off a field blurs it on a page. Without
  it, walking away from the checklist typed WASD into its comment field.
  Closing the field's panel does the same.


## Pass 7, flat: balloons in view, typing, a key's ring (2026-11-26)

- **A balloon stays in view on a screen.** Tonio: *"The balloon is getting
  clipped in flat 3d in some cases. We may need smart positioning, e.g. to
  the side."* With no room above the speaker's head it slides down, and as
  it comes over the head it moves aside (to the side with more room, kept
  unless the other has a good deal more, so it does not flip), its tail
  turned to the speaker, as a comic puts a balloon beside a head near the
  top of a panel. Continuous, so it never jumps. Not in a headset, where you
  look at it.
- **A beat between lines.** Tonio: *"can we have a slight pause between
  statements."* 0.4 s after a line that ran to its end; none after a pick,
  because that is the player answering and answering late feels broken.
- **A pad reaches a text field and can type in it.** A pad has no keys, so
  its press on a field opens the on-screen keyboard (`edit` in a widget's
  semantics). Enter from a real keyboard still commits.
- **Typing shows at once.** Typing is not a press, so a scene panel drew it
  only on its 400 ms texture timer; a field asks for the next frame.
- **Surfaces in front of a panel are millimetres in front.** A key's ring
  sat 2 cm in front of the keyboard, but its slide is read on the keyboard's
  plane (the board owns the press). On a screen, nearer is drawn further from
  the middle of the view, so the ring appeared down and right of the key and
  picks came from where it was not. Depth-writing with clear pixels dropped,
  2 mm (5 mm in a headset) draws on top with no visible parallax.


## Pass 8: keyboard reach, a field's edits, panels open in view (2026-11-26)

- **Every character is reachable from the ring that suggests it.** Tonio:
  *"0123? can't reach ? But . radial can. No way to reach @ or hyphen. The
  0123? should have . and , an arithmetic submenu with all the math symbols
  including */ and multiply and division glyphs."* So `?123` held is the
  digits, `.` and `,`, then arithmetic (both `*` `/` and `×` `÷`) and the
  other symbols as sub-rings.
- **A field's edits are a ring on the field.** Tonio: *"Pressing and holding
  B in an input should get you options such as cut, copy, paste, clear,
  select word."* Copy and cut act on the selection when there is one, as
  everywhere else, and the selection is drawn (it was invisible, so select
  word would have looked like nothing).
- **A pad can type.** The keyboard has its own D-pad focus; it now offers it
  to the pad navigator as a control with a D-pad of its own. It needs a way
  out the D-pad can reach, so the letter boards gain a hide key (the spare
  unit in the bottom row); a ×, in the corner of a popup, is not on the pad's
  path.
- **A ring centred on a key must stay on the key.** Kept on screen by the
  popup system it slid off the key, and the slide and tap were read against
  where it should have been: the ring fans away from the screen edge instead,
  as it already did from the board's.
- **A panel never opens out of view.** Opened from a ring after a skewed
  reseat, it came up under the bar, off to the side, as a tab: it now opens
  where you are looking. Placement after that is yours.
- **One thing on several surfaces closes as one.** Rings that never went
  away (Tonio: *"I even had two dead radials floating above the keyboard"*)
  were copies: a reused panel had collected a popup layer per opening, each
  copy closed alone, and the owner heard "closed" from a copy it could not
  see. Whatever registers a layer on content it does not own takes it off
  again, a layer whose plane is gone removes itself, and the first copy to
  close closes the rest.

## The view a headset reports is not the view a person uses (2026-12-09)

On a Quest 3, Tonio found the edge tabs' view too narrow at the sides and too
generous at the bottom: a panel had to go a long way down before it folded,
and could have gone about 5° further left and right. Two different causes, so
one number would not fix both:

- **At the sides** the view is where BOTH eyes see (the narrower eye on each
  side), so a tab is never in one eye only. A panel at the edge is still seen,
  by the outer eye, a little past that.
- **At the bottom** the projection covers pixels the lens draws but a person
  does not comfortably look at.

So the measured view is adjusted per side in degrees (view-comfort): 5° more
at the sides, 10° less at the bottom, the top as measured. Those are guesses
from one person and one headset; how much a lens's edge is usable depends on
the face, the fit and the eyes. So it is the person's setting, on the headset
settings panel (Headset view), kept for the whole site rather than per page,
and applied at once to the tabs and the panel layout. The headset's own
per-eye view goes to the debug sink at each session (`xr-view`), so defaults
can be set from measurements rather than from this note.

**When a panel folds is its own setting.** Tonio's next thought: fold only
once more than half of a panel is out of view, not a tenth. A tenth over read
as folding at once, and a panel you glance past is still mostly in view, so
half out is the default now (`fold`, a percentage of the panel). It is a
separate setting from the edges because it answers a different question: the
edges say where the comfortable view ends, and the layout uses them too; the
fold point says how much of a panel may leave it.

With half out, the sides need no extra degrees: a panel whose middle is at
the shared edge is still mostly seen by the outer eye, so `sides` went back
to 0. At the bottom, half out lets a panel go further than a tenth did, which
works against the first report. The bottom stays at -10° rather than -20°
because the layout reads the same edge, and -20° would draw a tall panel about
a third smaller. If the bottom should fold sooner, that is the bottom slider.
Only what a person changes is kept, so a change to these defaults still
reaches everything they left alone.

## A setting about the view is set ON the view (2026-12-09)

The first Headset view was four sliders on the settings panel, in degrees.
Tonio found it very frustrating, and suggested showing the box and dragging
its edges. Part of that was a bug (below), but the sliders were the wrong
control anyway: "10° less at the bottom" is a number you cannot judge, while
the edge of a box in front of you is a thing you can see is where you want it.
So Headset view now closes the settings panel and shows the view as a box,
the rest dimmed and the headset's own edges as thin lines, and each edge is
dragged where it should be. The setting is still degrees against the measured
view, so it carries to a headset with a different lens.

- **World-locked, not head-locked, and level.** The box holds still where
  you were facing when it opened, so the edge you are dragging does not move
  with every small turn of your head. Turn to reach an edge, look back at the
  card in the middle to judge it. It is upright even if your head was tilted:
  it is opened while looking down at the settings panel, and tilted with the
  head its top edge sat that far below the bar, whose height (like the panel
  layout) is worked out for a level gaze.
- **Handles inside their edges.** At its default an edge is AT the lens's edge,
  where half of anything drawn on it is cut off, so each edge's label sits
  just inside it, and a press within 7° of an edge takes it.
- **The left and right move together**, as one setting: a person whose two
  eyes see differently is rarer than a lens that is the same both sides.

The bug: pressing a header icon that rebuilds the panel left the icon's
tooltip on, over the middle of the new panel. The rebuild sent the old panel a
'leave', which closed the tip, and then the old panel finished handling the
release by hovering the icon again, which reopened it on a panel nothing would
ever send another event to. A tooltip is a surface of its own in a headset, so
it outlives the panel that opened it. A panel now does nothing more with a
release once its click has taken the pointer away.

**The system bar marks the top of the view.** Tonio, same day: the bar sat
far below the top of the view (20° against 44° on his Quest 3), and earlier
he had called the bar and the view top one thing ("the system bar and view
top is too low"). They were two: the bar at a fixed height, the view's top
at the lens's. Now the bar sits at the top of the person's view, so there is
one line, and dragging the top edge in Headset view moves the bar. The top
defaults to 18° under the lens's, which on a Quest 3 puts the bar about 20°
up, where Tonio wanted it, and puts top tabs and top folding just above it
(they were 15° higher, which he had found too high). The extra inset top tabs
had for the hard-to-see top of the lens is gone: the person's top does that.

**Passthrough leaves out the backdrop, and keeps leaving it out.** It hid
the sky once, on entry, and the sky turned its own dome back on with its
next update, so the panel page's passthrough showed sky (Tonio: "isn't
working at all in that scene", while the Solar System, with no such sky,
worked). Now anything at infinite distance, a `b3dGround` (a stand-in for the
floor the room already has) and any mesh marked `metadata.b3dBackdrop` is
held at `visibility` 0 for the whole session. Visibility, not enabled: the
draw list skips it, picking does not, so a ground is still there to stand on.
And anything drawn at a fixed distance in a headset is in ROOM metres: the
Headset view box was one world unit away, and passthrough scales you to the
scene (6.67 on the panel page), which put it 15 cm from his nose.

**A kept setting whose meaning changes gets a new key.** The view setting
was first kept whole, defaults and all, then as only what the person had
changed; the old blobs read as choices, so the −18° default never reached the
one headset that had run the first build, and every look at the bar that
afternoon was at someone else's numbers (0.14.1 gate, M1). It is
`tosijs-3d:view-comfort/2` now, and the old key is removed when read. This is
the shared practice "Version every format that outlives the process"
(tosijs-coding-practices `practices/state-and-schema.md`, "Persisted and wire
formats"), seen here.

**The person's view decides; what an eye draws bounds it.** The first cap on
the bar (it followed a top edge set past the lens to 53.6°) went into the bar
alone, and the edge tabs and layout kept using the uncapped view, so the bar
hid with no tab you could see (0.14.1 re-review, R1). Now one function
(`comfortViewOf`) gives everything that places things the person's view
clamped to what either eye draws, and the Headset view box draws and sets its
edges with it.

**A Quest 3's view, measured** (the `xr-view` debug-sink line, one session):
each eye sees 54° outward and 40° inward, 55° down and 44° up, so the view
both eyes share is ±40°, -55° to 44°. The emulator's ±44.5°, ±45° is not
it, notably at the bottom.

**A button says what it does, and Save means save.** Tonio, after 0.14.1's
checklist: Default read as ambiguous ("I think default is restore default?"),
and Done might be Save. The card now says Restore defaults, and Save is only
honest if nothing is kept before it, so an edit is a draft (`editViewComfort`):
every change still shows at once on the bar, the tabs and the layout, since
judging the view by its effect is the point, but it is stored only on Save.
Cancel, and leaving the session mid-edit, put back what was kept. Restore
defaults is a draft too; saved, nothing is stored, so a later change to the
defaults reaches this person.

**Face this way.** Tonio wanted the editor to "update everything based on
where you're facing". The box is world-locked where you faced when it opened,
so after turning to reach a side edge it is no longer ahead. Face this way
is the settings panel's re-seat (your facing becomes forward) plus the system
panels laid out again, and the box turns there with them.

## The bar at the top middle; a menu drops from its button (2026-12-09)

The flat bar sat in the top-left corner while the headset's sat ahead of you,
centred. Flat it is now centred at the top too (#4337, planned since
2026-11-27), so it is one bar in one place. A panel that names no spot opens
centred under it, as the headset layout already did (`xrLayoutSeat`'s
default). The animated hand-over from the flat seat to the headset seat on
Enter VR is the rest of #4337.

A BAR MENU DROPS FROM ITS BUTTON. Tonio: a menu from the bar (VR or
Passthrough) was further from the bar than a placed panel, so it was easy to
miss, and it was not under the button that opened it. It opened where any
panel without a spot opens: at the bar's left end flat, centred under the whole
bar in a headset. A menu is not a panel: it belongs to its button. So it
opens centred under that button (`systemBar`'s `buttonCentre`), at the bar's
distance, kept on the screen, and a NOTCH on its top edge points at the
button, as a speech balloon's tail points at its speaker (`pointFrom` moves
it when the list is pushed in from an edge). The tip meets the bar, so the
list's frame is nearer the bar than any panel may be. Measured: flat 7 px
against a panel's 8; in a headset 0.36° against 0.52° for a panel dragged
as close as `clearOfBar` allows.

The outline every panel wears is half as wide (2 units): Tonio found it heavy.
The bar keeps the padding the wider rim had, so nothing laid out under it
moves.

## Pinned to the room: the room is the rig, scaled (2026-12-09)

Tonio wants a panel pinned to a place in the real room in passthrough (#5080).
WebXR anchors do that, and Babylon wraps them, but its anchor system takes a
scene point as room metres and reads the pose back the same way. That holds
only while the camera's parent is where the scene began and the world scale
is 1, and a tosijs-3d session has neither: passthrough scales you to the
scene, and the arrival framing and xr-grab move the rig. In the emulated
headset an anchor asked for a metre ahead was 0.85 m away in the runtime,
while Babylon drew it at a metre, so a panel pinned to a wall would sit off
it, and somewhere else again after a restore.

The fix is a frame, not a correction: `room`, a child of the rig scaled by the
world scale, is the session's reference space as the scene draws it. Scene
points go into it on the way in, and an anchor's pose is a child of it on the
way out (`room-anchor`). Checked by moving the viewer 3 units, turning it 34°
and scaling it from 2.67 to 4: the pin stayed a metre from the head, drawn
and in the runtime. Babylon's hit-test scales its positions but leaves out
the rig, so pin-by-pointing (the next step) reads its hits in this frame too.

## An app's panels in a headset: one layout, one order (2026-12-04)

From the ensemble editor's first real-headset pass (board #4671, #4712,
#4713). Its two columns of system panels piled up on the left, overlapped
themselves, and z-chased each other and the bar.

- **Lay out once, in a rectangle that is the canvas flat and the safe
  frustum in a headset.** Tonio's direction. Seating each panel on its own
  from its pin (a pixel top became an angle hung from the bar) kept neither
  the gaps between panels of different heights nor the columns. Now the
  page's pins are solved in a rectangle measured in the units a panel is drawn
  in, from just under the bar to the bottom of the view, as wide as the view
  allows (35° either side at most), and a panel too tall for the room under
  its top is drawn smaller, as on a screen.
- **Curved, not flat, and the view's edges are straight in tangents.** Every
  panel faces you at 1.4 m (equal units are equal angles, text stays
  legible at the sides). But a view's sides are one azimuth all the way down,
  while a panel off the horizon covers more azimuth, and its bottom rises
  toward its sides (a -45° bottom is -39° at 35° across). So a panel keeps its
  PINNED edge where the layout puts it and grows away from it, and the
  rectangle's bottom is the view's bottom at the rectangle's sides. The first
  try, which spread panels by arc, ran a column off the side of the view.
- **One order for both eyes.** Panels at one distance were left to Babylon's
  per-eye sort by distance to each centre, so overlapping ones drew in a
  different order in each eye and swapped as the head moved. Seats are now
  ranked like screen panels (a hair nearer per rank, scaled with it, drawn by
  `alphaIndex`), the last pressed in front, and the bar is above all of them
  (`stack: 'top'`), flat too. A panel let go over the bar settles under it.
- **A spot is the person's, not the correction's.** A seat kept only when a
  person drags it. Turned into view on its own (opened with the head turned)
  is not remembered, so the next opening is the layout again. Before, that
  turn was kept for good, which is one way a right column could end up left.

## Pass 14: a HUD comes into view by the least turn (2026-11-30)

- **Panels over the world: the cost is a depth conflict, and it is the
  smaller one.** A panel drawn over a planet nearer than it is seen as
  farther (stereo) and nearer (it covers the planet) at once. Tonio:
  _"It is a little disconcerting to have a panel appear to be further away
  than a planet overlaying the planet but it's better than having it
  bisecting the planet."_ Kept: a panel cut in half by the world is
  unreadable, and an odd depth only feels odd.
- **"Never opens out of view" means into view, not to your gaze.** The
  playground's HUD is seated low, at the bottom of the comfort cone. Tonio
  entered a session before the scene had loaded, with his head a little up,
  so at its first frame the HUD was below the view. The rule then brought it
  to his gaze, the gaze seat pushed it clear of the bar, and it stayed just
  under the bar. Now a panel opened out of view turns in by the least angle
  that fits it with a margin, so a HUD opens at the bottom of what you see.
  Only one that cannot fit (behind you, bigger than the view) comes to your
  gaze. The general point: a correction should keep as much of the author's
  placement as it can, and moving to the gaze throws all of it away.

## Pass 13: the laser over the panels, the bar over the balloon (2026-11-29)

- **Panels over the world held up on a Quest.** In VR and in passthrough,
  every panel showed whole over a planet it sat inside and over a wall
  nearer than it.
- **The laser is UI too.** With the panels drawn over the world, the
  lasers, drawn with the world, went under every panel, so the line
  vanished on the thing you aim at. Tonio: *"I guess we just have to eat
  one issue of the other."* We don't have to: the lasers get a layer of
  their own, drawn after the panels. Nothing in it is picked, so what a ray
  hits is unchanged. The cost is that a laser shows through anything in the
  world between your eye and the beam. The beam ends at the first thing it
  hits, so that happens only where eye and hand see past an edge
  differently. That fault is far smaller than a pointer that disappears.
- **On top has to be drawn last, not just placed in front.** The bar was
  meant to stay over a balloon, and it was in front (a metre ahead, the
  balloon metres off). But a blended plane that writes no depth is drawn in
  `alphaIndex` order, and the balloon, left at Babylon's default, came after
  the bar's rank and drew over it. In a layer of blended planes, being in
  front and being drawn after are two separate facts, and both have to be
  set.

## Pass 12, flat: a balloon over everything but the bar (2026-11-27)

- **Placed in the world, drawn over it.** On a phone in portrait the
  shopkeeper's head and the counter cut through his balloon. Tonio: *"put
  them in the UI layer but position them as though they were in 3d
  space"*. The balloon keeps its place over the head, so it still reads as
  his, and nothing in the world comes between you and what he said.
- **On the head or beside it, never half way.** With too little room above,
  a balloon slid down and moved aside over a whole head's height, so half way
  through it sat on the head, and the deadband kept it there. It now goes all
  the way aside before its bottom passes the top of the head, and keeps its
  side while it fits there, not until the other side has much more room.
- **A balloon matters more than the system bar.** Tonio: *"if there's a
  balloon the user cares about it more than the system bar so the key thing
  is knowing it's still there and reachable"*. So the bar keeps a balloon out
  only where the bar is (as a band across the top it kept one beside the bar
  from going up over the head), and a balloon under it may tuck its empty top
  band under the bar. The bar stays on top: under a balloon its hidden half
  would still take presses, and what is drawn must be what is picked. Half
  the bar was the first proposal; at phone sizes the balloon's empty band is
  smaller than that, so the band is the limit, and no word is hidden. Tonio:
  *"It actually makes the UI feel more sophisticated."*
- **A pad's ring opens where the pointer's would, at its size.** B held on
  a key opened the shared ring at the system ring's size (400 px), centred
  by mapping the key's box through the panel: but the key is in the
  keyboard, a popup with its own units, and its box is the whole board. A
  control's menu now says its ring's size and centre in its own units, and a
  control in a popup says which surface those are. Tonio: *"huge and not
  centered on the key"*.
- **Drawn over the world in the emulator says nothing about a Quest.**
  Pass 9 put the headset's panels in the UI layer and checked them over a
  planet in the emulated headset. Reading Babylon then showed the layer
  clears its depth on the canvas's framebuffer, while a headset draws each
  eye into the session's, so on a device the panels are depth-tested
  against the world; the emulator's session framebuffer IS the canvas's, so
  it cannot show this. The layer now clears depth on each eye's framebuffer.
  Tonio's report of panels intersecting Earth may have been a misreading of
  the item, so pass 13 asks it precisely (whole panel over the planet, or
  cut by it).
- **The deadband's slack is the margin, not extra room.** Pass 11 landed a
  moved balloon with a sixth of its height to spare as well as the margin,
  which kept it lower than it needed to be: in portrait, on the head. It now
  lands a margin in from the edges and stays until it reaches one.

## Pass 11: hysteresis, and one ring (2026-11-27)

- **Holding a place needs two thresholds, not one.** Pass 10 kept a balloon
  wherever it still fitted and, when it did not, moved it to the tightest
  place that did. Tonio: *"Still moving. Now sometimes way too low… through
  the shopkeeper's head and through the countertop at his feet when there
  was plenty of room."* Both faults are the one rule. Kept anywhere it fits,
  a place it was squeezed into outlives the squeeze; moved to the edge of
  fitting, the next step moves it again. Now it stays only while it is
  near where it would be placed now, and when it moves it lands with room
  to spare (fitted with a wider margin). That is the deadband a thermostat
  has.
- **The middle of a key's ring is the key, held or not.** It lit only once
  the finger lifted. Tonio: *"I WANT the middle to light"*. It lights while
  the press is on the key or over the middle, and letting go there still
  leaves the ring waiting.
- **One ring, whatever opened it.** A pad's B held on a key opened the
  shared radial host's ring: a title above the middle and bold labels, so
  it read as a different menu from the pointer's (*"bold options and the
  center option is rendered off center"*). A control's menu now says how
  its ring looks, and the key's ring is drawn the same either way.
- **A focus ring is drawn on the surface its control is on.** The keyboard
  is a popup, its own surface, so its box is in its own units; ringed on the
  panel, it drew a keyboard-sized frame there. It shows its focused key
  itself.


## Pass 10: what you see is what you pick (2026-11-27)

- **A ring moved over is read as drawn.** Pass 9 measured a slide from the
  key, so the same flick took the same choice wherever the ring was drawn.
  Tonio, near the edge: *"the slide kind of works but not the center"*,
  *"slide centering does not match offset"*, while of the ?123 sub-ring,
  read where it is drawn: *"even centers correctly"*. Muscle memory
  lives in the ring's layout (each choice's direction from its middle), not
  in a gesture measured from somewhere the drawing is not. A slide now picks
  what it is over.
- **A ring you summon quickly stays.** Holding both grips, then sliding and
  letting go, is a hard motion on VR controllers. A quick squeeze leaves the
  ring up, to pick with a stick and its click or a trigger tap on the slice;
  holding still works. The same pattern as a key's ring on touch: lift to
  look, then tap.
- **Nothing UI goes out of view without a tab.** The system bar was the one
  thing that did not fold to the edge of the view. Its tab cannot bring the
  bar to your gaze (its place is learned), so a tap opens the bar as a ring
  where you look: the same buttons. Tabs at the top stand further in: Tonio
  found the top one hard to see, where the lens is softest.
- **A field covered by its keyboard is worse than a small keyboard.** In a
  short scene the keyboard fitted neither above nor below its field and was
  clamped over it. It is drawn smaller, down to half size, on the side with
  more room.
- **A pad that lands on a text box means to type.** Tonio: *"why not just
  have the keyboard disclose automatically on entry via dpad. It already
  does it in VR."* A D-pad step onto a field opens its keyboard; Tab and the
  arrow keys do not (there are keys), nor does the focus handed back when the
  keyboard is put away. Holding B on a key offers its choices as the pointer's
  hold does, and the Edit ring can bring the keyboard back.
- **A balloon moves when it must.** Placed afresh every frame, a balloon
  beside the head went round it with every step the player took. Tonio:
  *"unless the actual constraint (it needs to be to the side or whatever)
  changes it shouldn't be redrawn"*. It keeps its place while it fits.
- **No arrow keys on the keyboard: the D-pad moves the caret.** Tonio had
  been weighing arrow keys for the on-screen keyboard; stepping the caret
  and selection with the D-pad settled it (*"d-pad is way better"*). Keys
  you aim at are slower than a thumb that is already there. Forward delete
  stays on a hardware Delete key and behind a hold on ⌫, never a key of its
  own: delete deletes backward.
- **What still puts the Quest's own keyboard ahead is the compositor.** Its
  text is a compositor layer: sampled once onto the display and moved at
  the display's rate. Ours is drawn into the scene, so it is resampled
  twice and moves at the scene's frame rate. WebXR quad layers would close
  most of that for text panels; the cost is depth against the scene (board
  #4327).


## Pass 9: a radial menu is learned by the hand (2026-11-27)

- **A ring's layout never changes between openings.** Tonio: *"the primary
  argument for radial menus includes muscle memory, so we should strive to
  keep the layout consistent between invocations. This would suggest having
  items disabled rather than appearing / disappearing and pinning item
  positions between invocations. It also argues for visually displacing the
  radial to make sure everything fits as long as the slide direction remains
  constant."* So: a choice that cannot act now is dimmed, never removed (the
  Edit ring on an empty field, the system ring's *close all*); a ring near an
  edge is drawn moved over whole rather than fanned into an arc (fanning
  moved every choice, and in a corner squeezed them unusably); and a slide is
  measured from where the press began, so the same flick takes the same
  choice wherever the ring was drawn. This replaces pass 8's "a ring stays
  on its key": what has to stay put is the gesture, not the drawing.
- **A label may change; a slot may not.** Clear takes the selection when
  there is one, and its label says which (*clear selection*, *clear all*), in
  the same slot.
- **A press that dismisses a ring does nothing else.** A tap beside a waiting
  ring on the keyboard's background left it up, and a tap on the scene closed
  the ring, the keyboard and the panel behind. A ring is a question; the
  answer "none of these" should not also be taken as a press on whatever was
  under it.
- **UI is drawn over the world, all of it.** The headset's settings panel was
  the one panel still drawn in the world, so the Solar System's framed planet
  (1.2 m ahead) stood in front of it (1.4 m). It joins the bar and the system
  panels in the UI layer, which needs its presses read from that layer's
  scene: Babylon's utility layer takes a press on its meshes and the world's
  scene never hears of it.
- **The ring is the bar you can see.** In a headset the system ring was built
  from the page's buttons, so its owl opened a panel nobody could see and its
  VR button said Enter. It mirrors the headset bar now, and a button lights
  for an open panel whichever attribute says so.
- **A release acts where its press began.** A pad's B acted on the press on
  the keyboard, then on the release on the field the focus fell back to: one
  press closed the keyboard and opened it again.

## While a scene loads: a CSS spinner, and nothing that needs the main thread (2026-12-09)

Loading a scene keeps the page's main thread busy (models parsed, shaders
compiled), so anything drawn by script stutters exactly then. A spinner made
of a CSS animation on `transform` is turned by the compositor and keeps going
however busy the page is, which is why `<tosi-b3d>`'s spinner is one. The
home page's owl (a Lottie, drawn by script) stuttered while the beach loaded,
so it now waits, as the still logo, until the page's scenes are up, then
plays. Tonio: a simple spinner is more elegant than a still of the scene, and
there is no box either: until the scene fades itself in, the space it keeps
shows only the spinner.

Since it loops (2026-12-10, round frames 163 to 367 of the owl, which match
with the panels up, so it never stops mid-gesture), "waits until the scenes
are up" is not enough: a scene can start loading later, as one scrolls near
it. So it holds still whenever a scene on the page is loading, and whenever it
is off screen, and draws whole frames only (the file's 30 a second, not one
per display refresh).

## Geo anchors: touch to place, carry to put back, and a day's markers move together (2026-12-10)

Outdoors in passthrough, a marker goes where the controller's tip touches,
not where a ray points. Touching is exact and needs no depth sensing or hit
test (a Quest outdoors has no room mesh to hit), and walking up to the thing
is what you do anyway. The same press near an existing marker picks it up
instead; carrying it to its thing and letting go puts it back. One gesture,
two meanings, decided by what the tip is touching, so there is no mode.

GPS is metres off and the headset is centimetres, so a marker's doubt is
almost all in where its DAY sits on the globe, not in where it sits among the
day's other markers. So the markers of one session are kept as one rigid
survey, and putting back one moves them all: one put-back fixes where, a
second a few metres away fixes the turn. That turns "re-place every marker"
into "re-place one or two". Each marker that came back by GPS shows an amber
ring the size of its doubt, so the person can see how far to look; a marker
that is sure (placed or put back today) is green with no ring. A survey stays
hidden until north is known to 45°: a marker shown with a random turn is
worse than none.

**GPS is optional; numbers find a survey by hand.** Many headsets have no GPS
a web page can read (a Quest locates by Wi-Fi: tens of metres or nothing
outdoors; the few that list satellite positioning, such as the XREAL Aura,
are untried here), and relaying a phone's GPS through a server is a test rig,
not a feature. Putting markers back already fixes where a survey is and which
way it faces with no GPS at all; what was missing is a way to put one back
when you cannot see where it is. So every marker carries a number, drawn
beside it, and the panel lists the surveys near you (all of them, with no
location) as rows of numbered buttons. Pick a number, touch its thing, pull
the trigger. Numbers, not names, because typing in a headset is slow and
the person only has to match a number to what they remember. After one put
back the others stay hidden unless GPS knows the turn: shown at a guessed
turn they would point at the wrong trees. Location's remaining job is to say
which surveys are near and to make the first guesses land closer.

**Build against the location service we want, and stand it in by hand.**
(Tonio.) Rather than design around Wi-Fi's tens of metres, geo anchors
assumes a good location service, one that knows where you are to
centimetres and which way you face (phones' visual positioning does this),
and `fauxGeo` pretends to be one until a browser has it. You feed it where
you are and which way you face; it reports that plus the headset's own
tracking. Feeding it is a place: stand on a spot you can find again and
point the controller at something far away (pointing is good to about a
degree, facing with the head to about five, so it is the controller's ray,
not the head). Places are kept, so recall is one press, one stand and one
point. When a real service exists it is a different source, and nothing
above it changes.

**A tool you use while pressing on the world is a non-exclusive panel.**
The headset demo's controls lived in the settings panel, and every step is
"press a button, then pull the trigger on the room". An exclusive panel
closes on a press off it and spends that press, so the pull that should
have set a place closed the panel instead, and the north line it was meant
to show went with it (Quest, Pass 37). Its controls are now a panel on the
system bar with `exclusive="off"`, which stays open beside the work and
lets a press on the room be the room's, as the test checklist does. The
settings panel stays right for settings: changed, then put away.

## Weapon buttons: a tap for the everyday thing, a hold for the ring (2026-12-30)

The Biped Playground's weapon controls, after Tonio tried them with a bow.

**The bumper toggles the weapon you had.** A tap on the right bumper puts the
weapon away, and the next tap brings the same one back. It used to draw from
the right hip first, so putting a bow away and drawing again gave you the
pistol. The button is a toggle, and a toggle that changes what it toggles is
two buttons pretending to be one.

**One ring, two ways in.** Holding the bumper or D-pad right opens the same
weapon wheel: what is in the holsters and on the back, which is what a hand
can reach. The bag is not in it. What is in the bag is taken up in the
loadout, where there is room to read.

**D-pad right cycles only with a weapon up.** With the weapon down a tap says
so and does nothing: drawing is the bumper's job, and a D-pad that also draws
is a second, different toggle.

**The game unequips for you.** A door or a chest takes a hand, so opening one
with a two-handed weapon up puts it away first (the bumper brings it back).
In the loadout a two-handed weapon dropped on a hand goes there, and what the
other hand held is put away: back in its holster, on the back, or in the bag.
Refusing the drop with a reason ("both hands must be free") was correct and
unhelpful: the person had said what they wanted. (Tonio: "do the equip but
unequip as needed".)

**The on-screen pad is a pad.** A button given a tap and a ring has to work
from the glass pad as from a hardware one; it read only hardware pads and
keys, so on a phone the D-pad did nothing. Anything that reads "the pad"
reads every pad.

## Rings and tabs under a finger, and a wider headset view (2027-01-02)

From ensemble's release checklist on an iPhone and a Quest 3, and Tonio's own
notes on it. These are the problems of a UI that is being used hard.

**A crowded ring is icons. The name is for the one you are about to pick.**
Tonio: "Crowded radials should become icon only and display the text only for
the current option (as a tooltip or whatever)." A ring is learned by where
things are (see "a radial menu is learned by the hand"), so past eight slices,
or when any name would run over its neighbours, it draws icons alone and the
middle names the slice being pointed at. The middle used to hold still while
you chose, because each slice carried its name; when the slices stop carrying
names, the middle is the one place to put the one that matters.

**Under a finger the middle is not enough.** The hand comes from below, so a
finger on any slice in the top half covers the hub. A crowded ring opened by
a finger therefore shows the name above the ring too, in room of its own. A
mouse, a stick and a ray cover nothing, and get the middle alone.

**A finger cannot hover, so a press has to be able to look.** A ring of icons
that picked on touch-down could not be read at all on a phone. A press on an
open ring now holds it as the opening press did: what is under it lights and
is named, sliding moves it, letting go picks. A click still picks the slice
clicked. One gesture, learned once, for the press that opens a ring and every
press after.

**Input is read in the units of what is drawn.** The phone faults were one
fault: the ring was sized by the canvas's height alone (400 px on a 390 px
screen), pushed to stay on the canvas, and then picked from in screen pixels
measured from the press. So a small ring's slices were dead near the middle
(the hub test used full-size pixels) and a moved ring lit the slice on the far
side of itself. One pure function now says where a ring is and how big
(`radialPlace`), the drawing goes exactly there, and the pointer is converted
to the drawing's units from that middle. When something is drawn smaller or
elsewhere than asked, the one that decided it must be the one that reads the
pointer.

**A tab is a reminder of where, not an account of what.** Tonio: "Panels
reduced to edge radar traces should become an icon (no text) if an icon is
available. They're positional reminders and don't need to be fully
explained." A folded panel with an icon is an arrow and that icon; pointed
at, it says its title ("Icons first": never nameless).

**How still is a hold? Measured, not guessed.** The debug sink's input trace
has 1,080 presses from a Quest 3's flat browser that ended within 60 px of
where they began. Its laser arrives as `pointerType: "touch"`, and 40% of
those presses had moved more than 8 px, 13% more than 20. At an 8 px
tolerance for everything, a held trigger was mostly a drag and turned the
view. A touch pointer's hold may now wander 20 px (a mouse still 8), and the
view holds still while it is decided. Read the sink before designing around a
device: nobody would have guessed that a headset's laser is a finger.

**A pinch is not a trigger.** Hand tracking drops a fingertip for a frame or
two, which read as let go and pressed again. Time is the hysteresis that
works on any device (the pinch's strength is not reported everywhere): held
until gone for 200 ms. And because a pinch is still the easiest hold to lose,
the pinch that opened a ring leaves it open when it goes with nothing lit,
as a press does on a screen. Not yet tried on a device.

**The headset's view was too narrow by default.** Tonio: "the default
frustum in VR is too narrow so the panels end up crowded and disappear into
radar traces too easily." A Quest 3 shows 54° outward to each eye and 40°
to both; the layout used 35° either side and folded a panel when half of it
left the view. The new defaults are his own settings from trying the editor
in December (a fold at 70%, 6° more at each side), and the layout follows the
view instead of stopping at 35°. A page with more to lay out says how wide
(`xr-layout-wide`). His judgement in the headset decides whether that is
enough.

**A press and hold is the scene's, and on an iPhone the system wanted it
too.** The last fault was invisible in Chrome's phone emulation and plain in
real Mobile Safari (the iOS simulator): a long press on the canvas began
selecting the page's text, so a tinted selection and its handles lay over the
scene and the magnifier bubble sat on the slice under the finger, and the
drag moved them as well as the ring. The scene element is now `user-select:
none` with no touch callout. An emulated phone answers questions of size and
arithmetic. What the system does with a gesture needs the real browser.

## A bar that does not fit: More, and lists that stay on screen (2027-01-02)

Tonio: "When a system bar can't fit (especially if it's trying to look like a
native tab bar) it should turn the extra icons into a more menu with
submenus."

**The rule is a native tab bar's.** The buttons keep their order, as many as
fit are shown, and one place becomes More, which lists the rest. What a page
puts first is what stays, so the page decides what matters without a second
vocabulary for it. Two things stay whatever else goes, because they are the
scene's and not the page's: the way into its settings, and the way into or
out of VR (a headset's way out must never be a menu away). More stands where
the first button that did not fit was, so Enter VR keeps its place at the end.

**Room is measured, or declared.** Flat it is the canvas's width: eight
buttons on a phone held upright. In a headset it is the person's view across,
which is about 24 buttons on a Quest 3, so there it is the page's own limit
that matters: `bar-max="5"` makes a bar read as a tab bar does on any surface.

**More is a list, not a toolbar.** Under More a button has lost its place on
the bar, and with it the tooltip that named it, so each row is its icon and
its name. A bar menu under More is a submenu of it, one level deeper than it
was on the bar; nothing else about it changes. The ring (D-pad up) still has
every button, and More is not in it: a ring does not run out of room the way
a row does, it turns to icons.

**A cascade needs a rule for running out of room too.** Adding a level to
every bar menu on a phone found that a third list, and on a phone against
the edge even a second, opened off the screen. The list now slides over to
make room, and past the canvas's width only the deepest lists that fit are
shown, the first with a row that goes back a level. That is a phone's
drill-down, arrived at from a desktop's cascade by the same rule the bar
follows: show what fits, and give a way to the rest.

**What asks for attention under More lights More.** A notification rising
into a bell that is under More flies to More, and More takes the bell's
blink.

**Where the bar is going (Tonio, 2027-01-02, on #6465).** "There's a need
for 3d only apps to use the system bar as a tab bar or nav bar and look
reasonably native … a number of native apps built in this library in the
pipeline … they might also want the bar to fade away and reappear on pause …
prospective functionality but very definitely needed. So don't go nuts
building it out but understand the direction when making decisions." The
pieces are on the board: a tab-bar mode across the top or bottom of a phone,
full width, inside the safe area, its menus dropping from a top bar and
rising from a bottom one (#6380, #5872); Glass-like and Material-like themes
from tosijs-ui's presets, which need shape tokens (#6381, #4600); and
immersion levels, the bar hidden and a hold or a pause away (#4296).

None of it is built. What it asks of decisions made now:

- **Rules about the bar say nothing of where it is or how wide a button is.**
  `barOverflow` takes a count; the room (`fit`) is the caller's to measure,
  so a bar of labelled tabs measures its own. Do not write the top of the
  screen, the lozenge's width or 40 px into anything new.
- **More is a bar menu, and nothing more.** When bar menus learn to rise
  from a bottom bar, More rises with them; it must not grow a placement of
  its own.
- **A button the scene keeps on a full bar is one an app may hide.** The
  owl and Enter VR are kept by a mark on the button (`data-bar-keep`), and
  an app that styles them away has a bar that is all its own tabs, More
  last, as a native tab bar is.
- **New drawing takes its colours and radii from the theme**
  (`w3dTheme`), not literals: the bar and the bar menu still have literals
  of their own, which is the debt a native theme will have to pay first.
- **The bar is one thing that can be shown or not.** Whatever hangs from it
  (More, the bell, a menu) is reached through it, so hiding the bar hides
  them and bringing it back brings them back.
