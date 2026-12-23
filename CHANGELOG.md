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

- **Geo anchors** (experimental; `geoAnchors`, the `geoFrame` namespace, `deviceGeo`): markers left on real things in passthrough, kept as surveys and brought back on a later day. GPS fixes and the headset's own track together give north; putting one marker back snaps that day's set. Built against a location service better than browsers have (position and heading: north at once, no walking), with `fauxGeo` standing in for it: set where you are and which way you face, by hand or from a kept place (`geoPlaces`), and it reports that plus the headset's tracking. With no location at all, pick a marker's number and touch its thing, then a second. `geoCompass` puts a compass on the floor at your feet once north is known. See [geo anchors](/geo-anchors/).
- **Content library** on the doc site: the [library browser](/library-browser/) shows Tonio's creatures, bipeds and props from `cdn.tosijs.net/tonio/*/catalogue.json` (search, a live view that plays a rigged subject's clips, reference sheets, downloads, licence and credit on every entry). `library-catalogue` is its engine-free half: load, search and describe entries anywhere; `meshUrl` fetches a mesh under its version, so one replaced at the same name is fetched again.
- **Springs from a file**: a rigged GLB's spring chains (`TOSIJS_spring_chains`, which `riggedBodyGlb` already writes) now read back: `readSpringChains` (spring-vrm) gives them by joint name, `springChainsOn` puts them on a loaded model, and `springNodes({ follow: true })` aims a chain at the pose its clip gives it, so a tail a clip lifts still lags and settles. `bin/glb-springs.ts` writes springs into any rigged GLB from a spec, or mark a chain where the rig is made: a custom property on its first bone (`spring` = stiffness, or `true` for 0.9 with damping 0.93; `springDamping`, `springGravity`, `springRadius`, `springJoints`), which Blender exports as node `extras` (set it in Object or Edit mode; Pose-mode properties are not exported). The library browser swings a subject's tail and ears when its file has springs.
- **Pose editor** (`tosijs-3d/pose-editor`, `pose-solve`): drag a skinned model's joints on a paused frame, by reach (two bones or a longer chain), bend or turn, mirrored if you like, or copy a joint across: the other side's goes to the same place, mirrored, by bending as many bones. A file can help through each bone node's glTF `extras`: `"pose": "minor"` draws it small and faint, `"roll": "fold"` rolls a wing's arm and `"follow": "fold"` sweeps its feathers as the named clip does, so a wing folds with two drags. It is the library browser's Pose panel.
- **Blender tools** published under `tools/blender`: the creature rigging library and pipeline, and the remesher experiments with their measurements.
- **Notes and methods** in the docs: how we went at hard problems, with the measurements and the dead ends: [mesh reduction for rigging](/mesh-reduction-for-rigging/), [springs over clips](/springs-over-clips/), [clothing on characters](/clothing-methods/) and [retargeting and rigging](/retargeting-methods/).
- **Fixed:** the flat system bar's buttons stay under the pointer. Coming back to the window no longer counts as a screen reader arriving; a mouse always presses the drawn bar, never the HTML buttons laid over it for a screen reader; and a `<tosi-b3d-panel>` taken out of the scene takes its HTML button with it. Together these put clicks half a button out of place.
- **Fixed:** an answer or comment the scene's test checklist failed to send is sent again on its next poll, up to five times. Before, it was dropped without a word.

## 0.14.2

The latest release. Walking without sliding, scenes that pause only when asked, and the system bar at the top middle: a biped's gaits play at the speed it moves, with new default walk and sprint speeds; a scene no longer pauses itself when its tab is hidden or when you leave VR; a bar menu drops from its own button; in a headset, a node can be pinned to the real room. See [0.14.2](/v0.14.2/); five defaults move, listed in [Migration](/Migration/).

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
