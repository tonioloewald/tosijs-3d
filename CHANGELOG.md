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

- Changed: the flat system bar is centred at the top of the scene (it was in the top-left corner), as it is ahead of you in a headset. A system panel that names no spot opens centred under it, flat as in a headset, and `barRect` reports the centred bar.
- Fixed: a bar menu (`barMenu`, the VR / Passthrough choice) drops from its own button, just under the bar and nearer it than a panel may be, with a notch on its top edge pointing at the button (`menu.pointFrom(x)` moves the notch), flat and in a headset. It opened at one end of the bar flat, and centred under the whole bar in a headset.
- Changed: the outline every panel, popup and the system bar wears is half as wide (`RIM_WIDTH` 2); the bar keeps its size.
- Changed: Headset view's card says Restore defaults (it said Default), and has Save and Cancel where Done was. Changes still show at once but are kept only on Save; Cancel, or leaving the session, puts back what you had. `editViewComfort()` (`tosijs-3d/view-comfort`) is that edit: `set`, `restoreDefaults`, `save`, `cancel`.
- Added: pinning to the real room. `<tosi-b3d xr-anchors="on">` asks the session for WebXR anchors (optional), and `b3d.pinInRoom(point, rotation?)` resolves a node pinned to that place in the room, which stays there however you are moved or scaled (parent a panel or a mesh to it; null without anchors). The XR frames have a `room` frame, the real room as the scene draws it, and `tosijs-3d/room-anchor` has the pieces (`roomAnchors`, `roomLocal`). Babylon's own anchors take a scene point as room metres, which puts the anchor somewhere else in a scaled or moved session.
- Fixed: a biped walking backwards slid its feet: with `ualAnimationStates()` it played a backward JOG at walking speed. It now plays UAL's backward walk (`Walk_Bwd_Loop`, or the walk in reverse where the file lacks it) at the speed it moves, and sneaking backwards plays the backward crouch (`sneakBackwards`), slowed by `sneakSpeed` as sneaking forwards is. An animation state may say how much ground its clip covers (`metresPerSecond`: it then plays at the speed the body moves) and name a `fallback` for a rig without its clip.
- Changed: a scene no longer pauses itself when its tab goes to the background (`pauseWhenHidden` defaults to `'off'`; `'on'` brings it back). A page with several scenes came back to a pause panel on each. Pausing is `pause()`, the panel's button, a pause key, or `startPaused`. Leaving VR no longer pauses a scene either, unless it was paused when you entered (entering unpauses), in which case it comes back out paused.
- Changed: a biped sprints at 7 m/s (`runSpeed`, was 5), and with `ualAnimationStates()` the jog and the sprint play at the speed it moves, as the walk does: UAL's sprint covers 8.25 m/s, so at 5 its feet slid 3.4 m/s.
- Changed: a biped walks at 1.3 m/s at full stick (`forwardSpeed`, was 2), about the pace people walk at: played at the speed the body moves, UAL's walk stepped at twice its own rate and looked hurried.
- Fixed: the emulated headset's `__xrTest.aim` (`tosijs-3d/xr-emulate`) turned a controller the wrong way in a scene that turns or moves the viewer as a session begins; it now measures the device-to-scene turn from the head.
- Fixed: the glass gamepad named every control "not used here" until a screen reader was in use; until it is told what they do, each says only what and where it is.
- Fixed: a biped walking or sneaking forwards slid its feet (walking at 2 m/s on a clip that covers 0.97): with `ualAnimationStates()` the walk and the crouch play at the speed the body moves.
- Fixed: an animation state with `backwards: true` played forwards from its second frame (the biped's stock `walkBackwards`, the walk in reverse, slid at twice the walking speed).
- Added: Headset view's **Face this way** turns the box, and the scene's headset UI (the settings panel's re-seat, and the system panels laid out again), to where you are facing now.

## 0.14.1

The latest release. Headset view: the view as a box you drag to where you see comfortably, kept for the whole site, with the system bar at its top and panels folding at its edges; the UI pages enter passthrough, and passthrough shows the room behind a scene with a sky. See [0.14.1](/v0.14.1/); three headset defaults move and one call changes, listed in [Migration](/Migration/).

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
