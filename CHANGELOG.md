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

### Added

- In a headset, the hand holding a gun aims it: the shot lands where your hand points (bullet drop allowed for), the character's body follows the gun, and your view turns only with the stick. You walk the way you look. In first person the gun is in your hand, the character's arm reaching to it and its other hand on the foregrip. `<tosi-b3d-biped xr-aim="stick">` aims with the right stick, as before ([biped](/b3d-biped/)).

### Changed

- Binding a body to its skeleton (`boneHeat`, so the character builder, the rig tool and `autoRig`) is about ten times faster: 507 to 40 ms for a 5,000 vertex body, 1.7 s to 165 ms for an 11,000 vertex one. Its `iterations` option is ignored: the solve is exact. The `visible` test finds every surface in the way (it could step past a corner), which moves some weights by up to 3%.
- The tailor lays its even surface over a body 4 to 6 times faster and drapes 5 to 6 times faster. `meshSdf` keeps a copy of the mesh it is given, and its `boundaryEdges` no longer counts texture seams.

### Fixed

- A mesh with a vertex that is nowhere (`NaN`) was held almost wholly by one bone a vertex, and tore when it bent. It now binds like any other.
- `meshSdf` could call a point just off a texture seam inside when it was outside.

## 0.15.0

The latest release. A content library on the doc site (Tonio's creatures, bipeds and props, with a browser that plays their clips), a pose editor that drags a skinned model's joints on a paused frame, springs a GLB carries with it, and geo anchors (experimental): markers on real things in passthrough, found again on a later day. Nothing breaks. See [0.15.0](/v0.15.0/).

## Every version

<!-- toc -->
- [0.15.0](/v0.15.0/)
- [0.14.2](/v0.14.2/)
- [0.14.1](/v0.14.1/)
- [0.14.0](/v0.14.0/)
- [0.13.4](/v0.13.4/)
- [0.13.3](/v0.13.3/)
- [0.13.2](/v0.13.2/)
- [0.13.1](/v0.13.1/)
- [0.13.0](/v0.13.0/)
- [0.12.6](/v0.12.6/)
- [0.12.5](/v0.12.5/)
- [0.12.4](/v0.12.4/)
- [0.12.3](/v0.12.3/)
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
