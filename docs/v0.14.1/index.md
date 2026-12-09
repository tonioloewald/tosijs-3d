# 0.14.1

<!--{ "parent": "CHANGELOG", "order": 9985999 }-->

Headset view: in a headset, the view is a box whose edges you drag to where you see comfortably, kept for the whole site. The system bar sits at the top of that view, and panels fold at its edges once more than half of them is out. The UI pages enter passthrough, and passthrough shows the room behind a scene with a sky.

Size: barrel (min, packages external) 1917.9 KB raw / 669.5 KB gz, up 10.6 KB / 4.2 KB gz (+0.6%) on 0.14.0: the Headset view editor and the view setting.

### ⚠️ Changes under existing code

The peer ranges are unchanged, but three defaults move in a headset: panels fold once more than half of them is out (it was a tenth), the system bar sits at the top of the person's view (about 20° up on a Quest 3; it was 15°), and in passthrough anything at infinite distance is left out. `xrBarElevation` (`tosijs-3d/panel-orbit`) takes the lens top as a third argument. What to do about each: [Migration](/Migration/).

### Added

- In a headset, the settings panel's **Headset view** button (the corners icon) shows the view as a box whose edges you drag to where you see comfortably. A card in the middle sets the fold point: how much of a panel may be out of view before it folds to a tab. The setting is kept for the whole site, since it belongs to the person rather than the page.
  - By default a panel folds when more than half of it is out. The view is 10° shorter at the bottom than the headset reports and 18° shorter at the top. That also sets where system panels are laid out.
  - An edge moves in by at most 60% of the angle the headset reports, so see-through glasses with a small window keep a view.
  - No edge goes past what either eye draws, so nothing (the bar, a tab, a panel) is placed where it cannot be seen.
  - `viewComfort`, `setViewComfort`, `resetViewComfort` and `onViewComfort` read and set it from code (`tosijs-3d/view-comfort`).

### Changed

- In a headset the system bar sits at the top of the person's view, so on a Quest 3 it is about 20° up. Panels fold, and their tabs sit, just above it. Dragging the top edge in Headset view moves the bar, never past the top of the lens. `EDGE_TAB_OVERHANG` is 0.5 and `EDGE_TAB_TOP_INSET` is 0.
- The UI pages' live examples enter passthrough in a headset that has it (`xrPassthrough: 'on'`). Those with a ground or a sky offer VR or passthrough (`'offer'`).

### Fixed

- In passthrough the room shows behind a scene with a sky. The sky used to turn its own dome back on and cover the room. The backdrop is now left out for the whole session, by `visibility`: anything at infinite distance, a `b3dGround`, and any mesh with `metadata.b3dBackdrop`. A ground is still there to stand on and point at.
- In passthrough, where you are scaled to the scene, Headset view's box is drawn a metre away rather than a few centimetres.
- A panel control whose click rebuilds its panel no longer leaves its tooltip stuck on over the new panel (the headset settings panel's header icons).
