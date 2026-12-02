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

- Added: a page with its own pointer handling can tell a press the UI took. `b3d.ringTookPress` (read it at the release: a press that opened a radial ring or landed on one), `b3d.uiHolds(hand)` (a headset's trigger pressed on a panel or a ring, or whose hold opened one, until let go) and `b3d.radialOpen`.
- Added: `tosijs-3d/xr-emulate`, the emulated headset for your own tests: `xrEmulatorScript()` is iwer plus the helpers (`__xrTest.enter`, `hold`, `aim`, `trigger`, `press`) for Playwright's `addInitScript`; `XR_EMULATOR_CHROME_ARGS` are Chrome's flags. `iwer` is a new optional peer (`^2.5.0`): add it to your devDependencies to use it. A project that already has an older iwer installed must update it, or npm stops the install with ERESOLVE.
- Added: clip editing (`clip-edit`, in the character core): `trimClip`, `clipFrame` (a pose, as a clip that holds it), `bestLoop` (a trim's ends moved to where the poses match) and `loopBlend` (the tail cross-faded into the head, travel kept). `playback3d` takes `handleTrim` for trim handles on its scrub bar (`from`, `to` in what `read()` returns). The character builder loops the trimmed range (whole clip drops the trim) and keeps the result, or the pose shown, as a clip of your own; the clip it came from is left as it was. `readGlbClips` is in the barrel too.
- Fixed: a speech balloon gliding to a place under the system bar no longer rises over the bar's line on the way; it comes down beside the bar first (`glideBalloon` in `balloon-layout`).

## 0.13.3

The latest release. Radial menus you pick by pointing (a D-pad or bumper hold, a press and hold on a mesh, a key's choices, a text field's edits, and the whole system bar as one ring on a pad or in a headset). In a headset, panels and the bar fold to tabs at the edge of the view, every panel is drawn over the world and the lasers over the panels. Conversation balloons stay in view and off the speaker's head. Also rumble, sword strokes that chain, and strand springs that swing a mesh's own cloth. See [0.13.3](/v0.13.3/).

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
