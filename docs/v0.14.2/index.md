# 0.14.2

<!--{ "parent": "CHANGELOG", "order": 9985998 }-->

Walking without sliding, scenes that pause only when asked, and the system bar at the top middle. A biped's walk, jog, sprint and crouch play at the speed it moves, walking backwards is a backward walk, and the walk and sprint have new default speeds. A scene no longer pauses itself when its tab is hidden or when you leave VR. Flat, the system bar is centred at the top, and a bar menu drops from its own button. In a headset, a node can be pinned to the real room.

Size: barrel (min, packages external) 1924.9 KB raw / 671.8 KB gz, up 7.0 KB / 2.3 KB gz (+0.4%) on 0.14.1: room anchors, the bar menu's notch and the Headset view draft.

### ⚠️ Changes under existing code

The peer ranges are unchanged, but five defaults move: a scene does not pause when its tab is hidden (`pauseWhenHidden` is `'off'`) or when you leave VR; a biped walks at 1.3 m/s (`forwardSpeed`, was 2) and sprints at 7 (`runSpeed`, was 5); the flat system bar is centred at the top; the panel outline is half as wide (`RIM_WIDTH` 2); and Headset view keeps a change only on Save. What to do about each: [Migration](/Migration/).

### Added

- Pinning to the real room. `<tosi-b3d xr-anchors="on">` asks the session for WebXR anchors (optional), and `b3d.pinInRoom(point, rotation?)` resolves a node pinned to that place in the room, which stays there however you are moved or scaled (parent a panel or a mesh to it; null without anchors). The XR frames have a `room` frame, the real room as the scene draws it, and `tosijs-3d/room-anchor` has the pieces (`roomAnchors`, `roomLocal`). Babylon's own anchors take a scene point as room metres, which puts the anchor somewhere else in a scaled or moved session.
- Headset view's **Face this way** turns the box, and the scene's headset UI (the settings panel's re-seat, and the system panels laid out again), to where you are facing now.
- An animation state may say how much ground its clip covers (`metresPerSecond`: it then plays at the speed the body moves) and name a `fallback` for a rig without its clip.

### Changed

- The flat system bar is centred at the top of the scene (it was in the top-left corner), as it is ahead of you in a headset. A system panel that names no spot opens centred under it, flat as in a headset, and `barRect` reports the centred bar.
- A scene no longer pauses itself when its tab goes to the background (`pauseWhenHidden` defaults to `'off'`; `'on'` brings it back), and leaving VR pauses it only if it was paused when you entered. Pausing is `pause()`, the panel's button, a pause key, or `startPaused`.
- With `ualAnimationStates()`, a biped's walk, jog, sprint and crouch play at the speed it moves, so its feet stay planted. It walks at 1.3 m/s at full stick (`forwardSpeed`, was 2), about the pace people walk at, and sprints at 7 (`runSpeed`, was 5): UAL's sprint covers 8.25 m/s. Walking backwards plays UAL's backward walk (`Walk_Bwd_Loop`, or the walk in reverse where the file lacks it), and sneaking backwards the backward crouch (`sneakBackwards`), slowed by `sneakSpeed`.
- The outline every panel, popup and the system bar wears is half as wide (`RIM_WIDTH` 2); the bar keeps its size.
- Headset view's card says Restore defaults (it said Default), and has Save and Cancel where Done was. Changes still show at once but are kept only on Save; Cancel, or leaving the session, puts back what you had. `editViewComfort()` (`tosijs-3d/view-comfort`) is that edit: `set`, `restoreDefaults`, `save`, `cancel`.

### Fixed

- A bar menu (`barMenu`, the VR / Passthrough choice) drops from its own button, just under the bar and nearer it than a panel may be, with a notch on its top edge pointing at the button (`menu.pointFrom(x)` moves the notch), flat and in a headset. It opened at one end of the bar flat, and centred under the whole bar in a headset.
- A biped's feet slid: walking backwards played a backward jog at walking speed (the foot carrying the weight slid 1.28 m/s), walking forwards played the walk at 1.25× while moving 2 m/s, and the sprint slid 3.4 m/s.
- An animation state with `backwards: true` played forwards from its second frame (the biped's stock `walkBackwards`, the walk in reverse, slid at twice the walking speed).
- The glass gamepad named every control "not used here" until a screen reader was in use; until it is told what they do, each says only what and where it is.
- The emulated headset's `__xrTest.aim` (`tosijs-3d/xr-emulate`) turned a controller the wrong way in a scene that turns or moves the viewer as a session begins; it now measures the device-to-scene turn from the head.
