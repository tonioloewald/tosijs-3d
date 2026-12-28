# PLATFORM.md — where this thing runs, and why we don't go native

> **The decision, up front.** We stay on the web. We do **not** abstract the renderer, and we do
> **not** port the framework to a native engine. If we want app-store presence, we **wrap** the web
> app (Tauri) and accept that the wrapper gives us a good _flat_ 3D app while XR keeps living on the
> open web.
>
> This doc exists so that decision isn't re-litigated from scratch in six months. The valuable part
> isn't the conclusion — it's the **rejected alternatives, and the specific reasons they fail.**

## The question that prompted it

"What if we want to ship a native Android/iOS app (say, a Tauri wrapper)? Under iOS we won't get
full JSC performance — should we build the architecture to run natively?"

The premise turned out to be **false in the good direction**, and it inverts the answer.

## 1. iOS: the WebView is the FAST path, not the slow one

The "no JIT on iOS" folklore is real but it applies to **in-process JavaScriptCore**
(`JSContext` / `JavaScriptCore.framework` — what React Native's JSC uses), _not_ to WKWebView.

| Surface                                   | JIT?                                 |
| ----------------------------------------- | ------------------------------------ |
| **WKWebView** (what Tauri iOS uses)       | ✅ **Full JIT** — baseline, DFG, FTL |
| In-process `JSContext` (React Native JSC) | ❌ **None** — LLInt interpreter only |

WKWebView runs JS out-of-process in `com.apple.WebKit.WebContent`, an Apple-signed system XPC
service. **The JIT entitlement rides on _that_ process, not on your app** — which is why any
third-party app gets it with zero entitlement work. Apple put it on the record at WWDC 2014
(Session 206): "the full power of the JavaScript Nitro engine… this includes the fourth-tier
compiler" (fourth-tier = FTL).

And the in-process case is _worse_ than usually stated: **baseline is itself a JIT tier** (it needs
RWX pages), so an in-process `JSContext` loses **all four** compiled tiers, not just the top ones.

**Therefore: going native on iOS would be a performance REGRESSION we pay complexity for**, not a
win we trade complexity for. This is not our inference — it is
[Babylon's own documentation](https://github.com/BabylonJS/BabylonNative/blob/master/Documentation/WhenToUseBabylonNative.md):

> "on iOS, **WebViews are allowed to run JavaScript with JIT enabled while React Native, and
> consequently Babylon React Native, are not**." … "you might try rendering the same thing using
> **Babylon.js in a WebView**."

The vendor of the native path recommends the WebView. That's as strong as this evidence gets.

### The two iOS caveats worth banking

- **⚠️ Lockdown Mode is the one real loss condition, and you cannot defend against it.** It swaps in
  a separate un-entitled WebContent binary, so those users get a **JIT-less WebView** — and a
  third-party app **cannot opt out** (setting `isLockdownModeEnabled = false` without Apple's
  Default Web Browser entitlement throws). For a 3D game that likely means "unplayable" for that
  population. Know it; don't design around it.
- **⚠️ The iOS Simulator JITs unconditionally.** Never benchmark there — it will flatter you
  regardless of what a real device does.

visionOS gets JIT. tvOS and watchOS do not.

## 2. Babylon Native: not a hard port — an IMPOSSIBLE one

Worth being precise, because "we could always port to Babylon Native" sounds plausible until you
look:

- **It has no `document` and no `customElements`.** Its entire browser-polyfill surface is a
  `Canvas` plus a four-method `Window`. **The framework _is_ custom elements** — `<tosi-b3d>`,
  `B3dChild`, `elementCreator`, tosijs bindings. There is nothing to port _to_. This alone ends it.
- **No headset XR** — OpenXR was deleted in May 2025. Its XR plugin is built for Android (ARCore)
  and iOS (ARKit) only: phone AR. A community pull request for OpenXR on Android
  ([#1766](https://github.com/BabylonJS/BabylonNative/pull/1766): a Quest 2, no hand tracking, no
  Vulkan) has been open since July 2026. Its visionOS target draws into a window (§9).
- **Audio is unsupported** ([#1765](https://github.com/BabylonJS/BabylonNative/issues/1765) open) —
  `b3d-sound.ts` is dead on arrival.
- **Source-only public preview, no releases, explicitly unstable contract.**
- **Its rendering is no longer the problem** (read again 2026-12-28). Its validation list has 947
  scenes and 62 (6.5%) are not run on Metal or Apple platforms; water material, cascaded shadows,
  glow, reflection probes, mirrors, GUI, SSAO, clustered lights and thin instances all run. Six
  months earlier it excluded 422 scenes (58.9%), which read like our dependency manifest.
- **No tvOS target** (#1485, open since March 2025; a fork runs its Playground on an Apple TV 4K),
  and **no JIT there**: a tosijs-3d scene's frame costs 9 to 10 times more JavaScript without one
  (27 ms for the Biped Playground and 51 ms for City Drive on an M5 Max, measured:
  `reviews/no-jit-2026-12-28.md`).

Babylon **React** Native, incidentally, is _alive_ (`@babylonjs/react-native` 2.0.5, 2026-05-19, on
RN 0.81 / Babylon 9) — the stale forum chatter saying otherwise is wrong. It just inherits every
blocker above (no DOM, AR-only XR, no audio, no JIT on iOS), so it solves a problem we don't have.

## 3. WebGL in WKWebView is fine

The Babylon/Tauri frame-pacing thread that looks alarming was diagnosed **by Babylon's own core
devs** as **embedder misconfiguration** (Tauri) plus a `devicePixelRatio` / render-scale mismatch —
_not_ an engine gap. WKWebView and Safari report **identical WebGL 2.0 renderer strings** (same
ANGLE-on-Metal backend). The one genuine documented regression is dated and specific: iOS 15's
default-on "GPU Process: Canvas Rendering" halved WebGL framerates in WKWebView.

**Verdict: a configuration problem, not an architectural one.** Measure it in our own app; don't
design around it.

## 4. The actual constraint is WebXR — and it is not about performance

**Tauri cannot do WebXR on any target.** Neither WKWebView nor Android's System WebView exposes it
(Chrome _for Android_ does; the WebView component is a different surface).

**visionOS is about to be the exception** (read 2026-12-28): WebKit's trunk allows WebXR in an
app's web view there since 2026-11-17. No release has it yet. See §9.

This is the whole shape of the distribution story, and it's less painful than it sounds:

- **Wrapping** (Tauri) gives a good **flat** 3D app on iOS, Android, Windows and Mac.
- **XR stays on the open web**, where it is a first-class citizen.

These are **two distribution stories, not one**, and neither blocks the other. We don't have to
choose.

## 5. Why we do NOT abstract the renderer

The tempting move is a `B3dRenderer` interface with Babylon as one backend. **Don't.**

Two independent investigations converged on the same seam: **what pins us to the web is the DOM and
WebXR — not Babylon.** Swapping renderers would not free us from anything. A renderer abstraction is
therefore a **permanent tax on every component we write**, levied against a benefit that does not
exist.

### Price the pure-sim split correctly

We keep the pure, Babylon-free simulation core (`fly-by-wire`, `world-store`, `ballistics`,
`guidance`, `radar`, `terrain-grid`, `atmosphere`, `ambient-budget`, `perlin-noise`, …) and the
disposable Babylon projection (`world-view.ts`). But **it is not portability insurance** — that was
a rationalisation, and an earlier draft of this thinking got it wrong.

It earns its keep for what it actually delivers:

- **determinism** (no `Date.now`, no `Math.random`; time only via `dt`/`tick`),
- **sub-second headless tests** (~400 tests, no GPU, no browser),
- and **the Ariosto driver contract** — an external narrative engine can drive a world the sim knows
  nothing about (see `world-contract.ts`).

Those are the reasons. Portability is a side effect we don't pay for and shouldn't bank on.

## 6. Store paths

| Target               | Path                                            | Cost                        |
| -------------------- | ----------------------------------------------- | --------------------------- |
| iOS / Android (flat) | Tauri v2 wrapper                                | Real but modest; **no XR**  |
| Windows / Mac (flat) | Tauri v2 wrapper                                | Modest; **no XR**           |
| XR                   | **The open web** — the platform, not a fallback | Zero                        |
| Meta Horizon Store   | PWA / Bubblewrap submission                     | Days; keeps the whole stack |
| Vision Pro (App Store) | A web view app: a window; immersive when WebKit's change ships (§9) | The Swift shell compiles; **no XR yet** |
| Android XR (Play)    | A web view app, listed as a flat panel (§9)     | The Android build; **no XR** |

## 7. Where XR is heading (Tonio, 2026-07) — and the input problem it exposes

**Don't over-index on Quest.** The energy is moving to **Android XR** and **Vision Pro**. This
_reinforces_ the web bet: all three ship **WebXR-capable browsers**, while every native path
(Babylon Native) ships **no headset XR at all**. The open web is the one runtime present on all of
them.

Meta's signal is genuinely mixed, and worth stating precisely rather than as vibes:

- **The browser is alive** — Quest Browser shipped Chromium 144/146, experimental WebGPU + WebXR
  depth projection (2026-04-21), wall anchoring (2026-05-11). No deprecation signals. The Horizon
  Store PWA path is still open.
- **The org is retreating** — Reality Labs cut ~1,500 jobs (~10%, Jan 2026), Workrooms shut down
  (Feb 2026), **Horizon Worlds VR removed from Quest after 2026-06-15**, Meta pivoting to AI.

Net: the Quest _web platform_ is maintained, but it's the platform whose corporate commitment is
**falling** while visionOS and Android XR rise. **Betting the input architecture on Quest is betting
on the wrong curve.**

### ⚠️ The real finding: we are controller-first, and visionOS has NO controllers

This is the one place the platform shift forces an **architecture** change, not a port.

|                      | **visionOS (Safari)**                                                              | **Android XR (Chrome)**               | **Quest (Browser)**             |
| -------------------- | ---------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------- |
| `immersive-vr`       | ✅ default-on since visionOS 2 / Safari 18                                         | ✅ default-on                         | ✅ default-on                   |
| `immersive-ar`       | ❌ **not supported, no timeline**                                                  | ✅                                    | ✅                              |
| Primary input        | 👁️+🤏 **gaze + pinch only** (`transient-pointer`)                                  | ✋ **hands** (+ optional controllers) | 🎮 **controllers** (+ hands)    |
| Controllers in WebXR | ❌ **none** — PSVR2 Sense appear in `getGamepads()` but **not as `XRInputSource`** | ✅                                    | ✅                              |
| Hand tracking        | ✅ (permission-gated)                                                              | ✅                                    | ✅                              |
| Store path (§9)      | A web view app: a window today, immersive when WebKit's 2026-11 change ships       | A web view app as a flat panel; nothing documented for WebXR | ✅ Horizon Store via Meta's Bubblewrap, `immersive` mode |

**On visionOS, `session.inputSources` is EMPTY except during a pinch.** No thumbsticks, no buttons,
no triggers, no persistent ray. Our whole `VirtualGamepad` stack (`KeyboardGamepad`,
`HardwareGamepad`, `XrGamepad` → `ControlInput.forward/strafe/turn/throttle`) assumes a persistent
source reporting continuous axes every frame. On Vision Pro a stick-driven `b3dBiped` or
`b3dAircraft` receives **zero input, forever** — and the app doesn't degrade, it looks **broken**.

Four consequences, in order of how much they hurt:

1. **Locomotion cannot be thumbstick-primary.** The _canonical_ locomotion has to be **gaze/point +
   commit** (teleport arc, waypoint move, look-to-steer with pinch-to-throttle), with continuous
   stick locomotion as the **enhancement** available when a `tracked-pointer` with axes exists.
   Today it is exactly backwards. This is the genuine architectural inversion.
2. **"No persistent input source" must be a first-class state, not an error path.**
   `CompositeInputProvider` has to tolerate an empty `inputSources` and still produce usable
   `ControlInput` from transient selects. A `TransientPointerProvider` (gaze ray + pinch →
   `select`/`selectstart`/`selectend`) belongs beside `XrInputProvider`.
3. **There is no hover on visionOS — by design, for privacy.** Apple reveals gaze **only at the
   instant of pinch**. RaananW (Babylon's XR lead): _"I only know where you are looking at when you
   tap."_ So **`frame-panel`'s gaze-reveal is dead on Vision Pro**, as is any "look at it to arm it"
   affordance and any persistent ray cursor. `_attachXrPanel`'s ray→UV pick must work from a
   **transient ray fired once at pinch-start**, with no pre-select hover.
4. **Discrete actions only.** `shoot`/`interact`/`jump` map onto a pinch (`select`) fine. Hold
   duration, button combos, and any second/third button (B/X/Y) have **no visionOS mapping** —
   overflow them to the `scenePanel` spatial UI, which is already the right escape hatch and already
   picks by coordinate. (This is the "VR-reachable fallback" in the control conventions, and it just
   got load-bearing.)

**Hands + gaze-commit is the only genuinely universal input model** (all three platforms have hand
tracking). Controllers are the **platform-specific enhancement**, not the base. That is the
inversion to design toward.

**⚠️ Index-shift footgun:** with hand tracking enabled on visionOS, transient pointers land at
`inputSources[2]`/`[3]`, **not** `[0]`/`[1]` — WebKit explicitly calls this out as breaking
frameworks that assume selection comes from indices 0–1.

**⚠️ Passthrough is not cross-platform.** `immersive-ar` is structurally unavailable on Vision Pro
with no Apple timeline. Do **not** put passthrough on a critical path.

### Store strategy follows from this

The only shipping "WebXR app in a store" path is **Meta Horizon Store via Bubblewrap** — i.e. the
store path exists exactly on the platform whose commitment is weakest. On visionOS and Android XR, a
WebXR app is (as far as anyone could verify) **a URL**. So **treat the URL as the product**: fast
load, no install, deep-linkable. Store distribution is an opportunistic extra, not the plan.

Read again 2026-12-28 (§9): still so today. Vision Pro is the one that is changing.

See the virta board for the live XR items (`DECISIONS.md` → XR for their history), and `UI-DESIGN-NOTES.md` for the running UX log.

## 8. Baselines and known quirks

- **WebGL2 is the baseline. Confirmed on all three.** WebGPU-in-WebXR is shipped only on visionOS
  (Safari 26.2, 2025-12-12), experimental on Quest, unverified on Android XR. Keep WebGPU an
  **opt-in fast path**, never a requirement — and **feature-detect `navigator.gpu`, never
  version-sniff** (the Android WebView metadata is self-contradictory).
- **Android XR is clean out of the box** — Google's own XR web docs recommend three.js and
  babylon.js by name.
- **visionOS is NOT clean.** Babylon [forum 47849](https://forum.babylonjs.com/t/webxr-hand-tracking-error-on-safari-vision-pro/47849)
  (open across Babylon 5.71 → 7.26): `enabledFeatures.indexOf` crash when enabling hand tracking on
  Vision Pro; cursor-stability problems in all pointer modes after the 7.26.3 rework ("head
  tracking" mode is the most stable). Expect visionOS-specific workarounds.

## 9. A native app on each headset (read 2026-12-28)

"Native app" can mean the web build in a thin package, Babylon Native, or a native engine
(NATIVE-DESIGN.md). They come out differently on each platform.

|                                    | **Quest**                                                                    | **Vision Pro**                                                                    | **Android XR**                                               |
| ---------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| The web build, packaged            | ✅ Meta's Bubblewrap, app mode `immersive`: straight into WebXR from the icon | A web view app: a window today. Immersive is in WebKit's trunk, in no release yet | A web view app: a flat panel. Android's WebView has no WebXR |
| A JIT for that package             | ✅ the browser's engine                                                       | ✅ WKWebView                                                                      | ✅                                                           |
| A JIT in a native app's own engine | ✅ allowed                                                                    | ❌ as on iOS                                                                      | ✅ allowed                                                   |
| Babylon Native's headset XR        | ❌ not merged                                                                 | ❌ none: a window only                                                            | ❌ not merged                                                |

- **Quest: the web build is a store app now.** Meta's packaging page (updated 2026-12-14) names
  `@meta-quest/bubblewrap-cli` 1.24.1 and two app modes, `2D` and `immersive`, the second for an
  app that goes straight into WebXR. Its WebXR page says a packaged app uses the browser's own
  rendering engine, and that the tap on the icon counts as the gesture, so the page asks for its
  session as soon as it loads. It needs a web app manifest over HTTPS,
  `/.well-known/assetlinks.json`, a signed package and target SDK 34; purchases go through
  Horizon Billing. Our own demo site has no manifest.
- **Vision Pro: a web view app is a window, and is about to be more.** Apple's answer in 2024
  was that WebXR is Safari only. WebKit commit
  [6ddb5b994f](https://github.com/WebKit/WebKit/commit/6ddb5b994f) (2026-11-17) removes the
  guards that kept it there. Read from its source: WebKit opens an immersive space itself for an
  app that supports multiple scenes, or asks the web view's UI delegate when the app wants its
  own; hand tracking is offered only if the app's Info.plist has
  `NSHandsTrackingUsageDescription`. No released visionOS has it: a third-party browser that added
  WebXR on 2026-12-24 ([its pull request](https://github.com/ai-ecoverse/sliccy-browser/pull/60))
  found no public way on visionOS 26 or 27 and used undocumented API (a WebGL session drew 600
  frames in the visionOS 26.5 simulator). So: detect it with
  `navigator.xr.isSessionSupported('immersive-vr')`, ship no private API, and the same Swift
  shell becomes an immersive app when a release carries the change. The input work in §7 is
  needed either way.
- **Android XR: a URL in Chrome, or a flat panel from Play.** Google's WebXR page names Chrome
  as what supports it, hands first. Its page on distributing for XR covers native app bundles and
  says nothing of a PWA or a Trusted Web Activity; phone apps are listed for headsets
  automatically, which is how a web view app gets there, as a panel. Chromium's bug for WebXR in
  the WebView ([40652382](https://issues.chromium.org/issues/40652382)) is still open.
- **Babylon Native is not a way in on any of the three.** Its XR plugin is built for Android
  (ARCore) and iOS (ARKit) only. OpenXR on Android is the open pull request #1766. Its visionOS
  Playground is an `MTKView` in a window, with no immersive space. On the two Android headsets it
  would at least have a JIT (its issue
  [#2104](https://github.com/BabylonJS/BabylonNative/issues/2104) reports its JIT-enabled V8
  running on a first Quest); on visionOS an app's own engine has none, so the 9 to 10 times of
  `reviews/no-jit-2026-12-28.md` applies against a 90 Hz frame. §2's missing DOM and audio are
  the same everywhere.
- **A native engine** (NATIVE-DESIGN.md; Godot is a candidate for it and already runs
  immersive on all three) is the one route to a store app with no browser in it on
  all three: OpenXR on both Androids (Google lists OpenXR 1.0 and 1.1), CompositorServices on
  visionOS. Nothing is built, and with a browser on every headset they are not the reason to
  build it. Apple TV and consoles are.

Nothing here was tried on a device: it is read from the vendors' pages and source.

## Open questions

- Which visionOS release carries WebXR in an app's web view (§9), and does an app using it pass
  App Review?
- Does Android XR let a Trusted Web Activity installed from Play enter an immersive session?
  Google's pages say nothing either way, and it needs a device to try (§9).
- Does Safari on visionOS support WebXR Layers? (No documentation found; assume no.)
