# Changelog

<!--{ "parent": "upgrading", "order": 20 }-->

All notable changes to **tosijs-3d**, one page per version: each lives in
`changelog/v<version>.md` (on the site at `/v<version>/`), and this page is the
index: the latest release below, then every version, newest first (that list is
generated from each page's `parent`). This project is pre-1.0 (`0.x`), so minor
versions may carry breaking peer-dependency changes. Each is called out in a
**⚠️ Breaking** block on its version's page, with what a consumer must do.
Upgrading across a minor? Start with [Migration](/Migration/).

## Unreleased

- Added: `<tosi-b3d>` dispatches `shown` when the scene first appears, so a page that kept a picture in its place knows when to let it go.
- Added: `b3dNpc({ target: 'none' })` is someone who goes about their business (wanders, or stands) and never notices anyone. Before, `target` was ignored and every NPC went after the player.
- Added: `<tosi-b3d-conversation voice="on">` has the browser speak the other speaker's lines that have no `audio`, each speaker in a voice of their own (natural voices first, never the sound effects some systems list as voices). `voice` can also name voices to try first (`'Daniel, Google UK English Male'`). Speech starts after the page's first touch or key. The pure choice is `pickVoice` in `tosijs-3d/speech`.
- Changed: a speaker with a mind of its own (an NPC) stops to talk and goes back to what it was doing when the talk ends, rather than walking off mid-line.
- Added: `panel.home()` puts a system panel back where it first opened and opens it, as holding its button does. `barMenu({ panel })` names the panel a menu fronts, so holding the menu's button brings that panel home (the character builder's Animation menu does this for Playback controls).
- Added: a system panel with an `id` that a person moved opens where it was left on the next visit too, flat and in a headset (each its own spot, kept in localStorage per page), until its button is held or `panel.home()`.
- Added: system-bar buttons that are not panels. `barTools({ tools, value, handleChange })` is a group of modal tools, one button each, the current one lit (flat and in a headset) and ticked in the system ring; `barAction({ icon, title, handleClick })` fires and stays unlit. Underneath, a `<tosi-b3d-panel>` with `whenPressed` is a button and `pressed` lights it.
- Added: `meshMenu`'s `tap`, `menu`, `handleSelect` (third argument) and a `title` function are told the mesh pressed, so one test-based `meshMenu` can serve many meshes.
- Changed: in a headset, system panels are laid out by their `screenAnchor` pins in one rectangle that stands in for the canvas (the view ahead, under the bar, inside a margin), so an app's columns keep their arrangement, nothing overlaps that does not overlap on a screen, and a panel too tall for the room is drawn smaller rather than running out of view. A panel a person dragged keeps its spot; one moved into view on its own goes back to its layout next time.
- Fixed: a composed icon (`rotateCcw`, `cornerUpLeft`, any rotated or mirrored name) on a system panel's bar button drew empty on the bar; it is drawn by name now.
- Fixed: a biped on `<tosi-b3d-terrain>` stands on it instead of falling through. The terrain is solid (`solid`, default `on`, as on the primitives).
- Fixed: `holdMenu` works in a headset: the controllers are the pad (A/B right, X/Y left, grips as bumpers). A headset has no D-pad, so `setDpad` holds still wait there.
- Fixed: in a headset, overlapping system panels draw in one order for both eyes (the last pressed in front) instead of z-chasing as the head moves, the system bar is always in front and pressed first (flat too), and a panel let go over the bar settles under it. `attachFramePanel`'s `stack: 'rank' | 'top'` does this for any panel.
- Fixed: in a headset a press on the sky is a press on the skybox, as it is flat, so a `meshMenu` that accepts the sky opens there.
- Fixed: the scene's test checklist panel stays open beside the app (not exclusive), so a press on the scene is the scene's, and it opens to the right instead of in front of what is being tried.
- Fixed: a scene nobody is looking at (paused in a hidden frame) no longer takes the focus from the page around it, which dropped a press held on another scene there.
- Fixed: a scene moved in the page after it is up (a page that re-parents its content, as a site's hydration does) keeps running as it was. Every scene element was torn down and set up again on the move, which left bipeds in T-pose, the camera elsewhere and the glass gamepad dead. Now a `B3dChild` stays set up when it is back in the same scene under the same parent; moved to another parent it is set up there, as before.
- Fixed: a biped on a terrain that is still building stands still where there is no ground yet, instead of falling through the world into the sea (seen on a headset). `b3d.groundPending(x, z)` and `terrain.covers(x, z)` say where ground is still to come.
- Fixed: a terrain whose tile pool is smaller than its view (phones and headsets) no longer holds the scene's first showing for the full 20 s: `busy` counts only tiles it will build, nearest first.
- Fixed: a biped removed and put back plays its animations (it stood in T-pose: it took the clip it had before as still playing).
- Fixed: a conversation's recorded lines (`audio`) all play on an iPhone, not only one started by a touch: they play through the page's audio, started inside the first touch or key, and are heard with the ringer on silent. They are fetched once the scene is showing, not while it loads.
- Added: `<tosi-b3d>`'s `shown` property, true once the scene has first appeared.
- Added: a conversation's recorded lines are heard from the speaker's mouth (`<tosi-b3d-conversation spatial>`, default `on`): off to one side as you turn, quieter as you step back, and in a headset from where the speaker stands. `spatial="off"` plays them straight, as a radio or a narrator. The player's own lines are never placed.
- Fixed: a character file's body URL is fetched only from the page's own site, the asset base or `cdn.tosijs.net`; one from anywhere else is skipped with a warning, since fetching it tells that site who opened the file. `readCharacter(doc, { bodyOrigins })` trusts others; `bodyUrlAllowed` is the rule.
- Changed: `XR_EMULATOR_CHROME_ARGS` (`tosijs-3d/xr-emulate`) no longer turns certificate checks off for every site. A test against a dev server with a local certificate uses Playwright's `ignoreHTTPSErrors: true`, `mkcert -install`, or the new `XR_EMULATOR_LOCAL_CERT_ARGS` in a browser that opens only your own pages. `--use-angle=metal` is in the list on a Mac only, and `__xrTest.enter()` throws when the device could not be made (an unknown preset).
- Fixed: trimming, looping or posing a long clip (a capture with thousands of keys) no longer stalls the page: `sampleChannel` finds its key by binary search. `trimClip`, `clipFrame` and `loopBlend` keep a clip's morph `weights` channels, `readGlbClips` names an unnamed animation `animation0` as Babylon does (it was `clip0`, so the builder could not find it), and the builder's clip editing says why it cannot read a clip (a `.gltf`, a failed fetch, which it tries again next time) instead of throwing.
- Fixed: in a headset's own browser (Quest, Pico, Wolvic), the scene keyboard waits for a headset trigger's slow press flat as well as in a session, so a press types its letter instead of opening the letter's accents. `ui.headsetBrowser()` is the test.
- Added: V is the view button on the keyboard (first or third person on foot, a vehicle's camera), as in GTA V.
- Fixed: a biped's chase camera starts where it belongs, and goes straight there when its body is put somewhere, instead of flying in from the world's origin after the scene is shown.
- Added: `volcano({ gullies, gullyDepth, gullyWidth, seed })` cuts ravines down a volcano's flanks, leaving ridges between them; without `gullies` it is the smooth cone it was.
- Fixed: the sky shows no stars while the sun is up. They come out over twilight, after sunset and before sunrise (`starsShowing(timeOfDay)`, an hour and a half); before, a fifth of the galaxy showed over a lit landscape and a third at sunset. In vacuum they still show at noon.
- Fixed: in a headset, a conversation's balloon stays upright, turned toward your head, instead of tilting with it when you tilt your head.
- Added: `volcano({ apron })` sets how far up from its foot the ground takes to turn to rock (a fraction of the way to the rim, default 0.25); larger is a gentler change from the land around it.

## 0.13.4

The latest release. Clip editing in the character builder (trim a clip, find its best loop, keep the loop or a pose as a clip of your own), the emulated headset for your own tests (`tosijs-3d/xr-emulate`), and a way for a page with its own pointer handling to tell a press the UI took (`ringTookPress`, `uiHolds`). See [0.13.4](/v0.13.4/).

## Every version

<!-- toc -->
- [0.13.0](/v0.13.0/)
- [0.12.2](/v0.12.2/)
- [0.12.1](/v0.12.1/)
- [0.12.0](/v0.12.0/)
- [0.11.6](/v0.11.6/)
- [0.11.5](/v0.11.5/)
- [0.11.4](/v0.11.4/)
- [0.11.3](/v0.11.3/)
- [0.11.2](/v0.11.2/)
- [0.11.1](/v0.11.1/)
- [0.11.0](/v0.11.0/)
- [0.10.20](/v0.10.20/)
- [0.10.19](/v0.10.19/)
- [0.10.18](/v0.10.18/)
- [0.10.17](/v0.10.17/)
- [0.10.16](/v0.10.16/)
- [0.10.15](/v0.10.15/)
- [0.10.14](/v0.10.14/)
- [0.10.13](/v0.10.13/)
- [0.10.12](/v0.10.12/)
- [0.10.11](/v0.10.11/)
- [0.10.10](/v0.10.10/)
- [0.10.9](/v0.10.9/)
- [0.10.8](/v0.10.8/)
- [0.10.7](/v0.10.7/)
- [0.10.6](/v0.10.6/)
- [0.10.5](/v0.10.5/)
- [0.10.4](/v0.10.4/)
- [0.10.3](/v0.10.3/)
- [0.10.2](/v0.10.2/)
- [0.10.1](/v0.10.1/)
- [0.10.0](/v0.10.0/)
- [0.9.0](/v0.9.0/)
- [0.8.15](/v0.8.15/)
- [0.8.14](/v0.8.14/)
- [0.8.13](/v0.8.13/)
- [0.8.12](/v0.8.12/)
- [0.8.11](/v0.8.11/)
- [0.8.10](/v0.8.10/)
- [0.8.9](/v0.8.9/)
- [0.8.8](/v0.8.8/)
- [0.8.7](/v0.8.7/)
- [0.8.6](/v0.8.6/)
- [0.8.5](/v0.8.5/)
- [0.8.4](/v0.8.4/)
- [0.8.3](/v0.8.3/)
- [0.8.2](/v0.8.2/)
- [0.8.1](/v0.8.1/)
- [0.8.0](/v0.8.0/)
- [0.7.8](/v0.7.8/)
- [0.7.7](/v0.7.7/)
- [0.7.6](/v0.7.6/)
- [0.7.5](/v0.7.5/)
- [0.7.4](/v0.7.4/)
- [0.7.3](/v0.7.3/)
- [0.7.2](/v0.7.2/)
- [0.7.1](/v0.7.1/)
- [0.7.0](/v0.7.0/)
- [0.7.0-rc.1](/v0.7.0-rc.1/)
- [0.6.2](/v0.6.2/)
- [0.6.1](/v0.6.1/)
- [0.6.0](/v0.6.0/)
- [0.5.2](/v0.5.2/)
- [0.5.1](/v0.5.1/)
- [0.5.0](/v0.5.0/)
<!-- /toc -->
