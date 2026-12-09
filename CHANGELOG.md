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

- Added: in a headset, the settings panel's **Headset view** button (the corners icon) shows the view as a box whose edges you drag to where you see comfortably, with the fold point (how much of a panel may be out of view before it folds to a tab) on a card in the middle. The setting is kept for the whole site, since it belongs to the person rather than the page. By default a panel folds when more than half of it is out (it was a tenth), and the view is 10° shorter at the bottom than the headset reports, which also sets where system panels are laid out. An edge moves in by at most 60% of the angle the headset reports, so see-through glasses with a small window keep a view, and no edge goes past what either eye draws, so nothing (the bar, a tab, a panel) is placed where it cannot be seen. `viewComfort`, `setViewComfort`, `resetViewComfort` and `onViewComfort` read and set it from code (`tosijs-3d/view-comfort`); `EDGE_TAB_OVERHANG` is now 0.5.
- Changed: in a headset the system bar sits at the top of the view (it was fixed at 15° up), and the top of the view is by default 18° under the top of the lens, so on a Quest 3 the bar is about 20° up, and panels fold and tabs sit just above it at the top. Dragging the top edge in Headset view moves the bar, though never past the top of the lens. `EDGE_TAB_TOP_INSET` is 0.
- Changed: the UI pages' live examples enter passthrough in a headset that has it (`xrPassthrough: 'on'`); those with a ground or a sky offer VR or passthrough (`'offer'`).
- Fixed: in passthrough the room shows behind a scene with a sky: the sky turned its own dome back on as it updated and covered the room. The backdrop (anything at infinite distance, a `b3dGround`, any mesh with `metadata.b3dBackdrop`) is now left out for the whole session, by `visibility`, so a ground is still there to stand on and point at.
- Fixed: in passthrough, where you are scaled to the scene, Headset view's box is drawn a metre away rather than a few centimetres.
- Fixed: a panel control whose click rebuilds its panel no longer leaves its tooltip stuck on over the new panel (the headset settings panel's header icons).

## 0.14.0

The latest release. People you can hear (conversation lines spoken by the browser, or recorded and heard from the speaker's mouth) and NPCs that go about their business; system-bar tools and actions, panels that open where they were left, and one layout and drawing order for a headset's panels. See [0.14.0](/v0.14.0/); seven things change under existing code, listed in [Migration](/Migration/).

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
