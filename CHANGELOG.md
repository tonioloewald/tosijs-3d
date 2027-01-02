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

- A system bar with more buttons than it has room for shows the ones that fit and a **More** button (three dots) in place of the first that did not. More lists the rest with their icons and names: a panel's row opens it, an action's does it, and a bar menu's opens its choices beside the list, as a submenu. Room is the canvas's width flat (eight buttons on a phone held upright) and the view's in a headset, or `<tosi-b3d bar-max="5">` for a bar that should read as a native tab bar does. The way into the scene's settings and into or out of VR stay on the bar ([system bar](/system-bar/)).
- A crowded radial menu draws its icons alone and names the slice you point at, in the middle. A ring is crowded past eight slices, or when a name would run over its neighbours (`radialCrowded`); `look: { compact }` forces either way. Under a finger, which covers the middle, the name is also shown above the ring ([radial menu](/radial-menu/)).
- `<tosi-b3d xr-layout-wide="100">`: how wide a headset lays a page's panels out, in degrees all the way across, for a layout that wants more or less room than the view gives ([panels](/b3d-panel/)).
- Scene navigation: `sceneNav({ places })` is a button on the system bar that lists places to go, each an address (`url`) or something done in place (`handleSelect`: another mode of the same scene), with lists under lists and the current one ticked. `setSceneNavigation({ places, navigate })` gives every scene on a page the same list (a scene opts out with `navigation: 'off'`), and `navigateTo(url)` goes the page's own way (`navigate`, for an app with a router; else the browser's). This site lists its pages that have a scene, so you can go from demo to demo from inside one. Where the browser hands a headset session on to the next page of a site (`sessiongranted`), the scene there goes straight back in ([scene-nav](/scene-nav/)).
- Notifications: `scene.postNotification(message or spec)` (tosijs-ui's `postNotification` spec: `message`, `type`, `icon`, `duration`, `progress`, `close`, `color`) shows a message a little above the player's eyeline, which then rises into the system bar, flat and in a headset. While any is active the bar has a bell whose list shows them and dismisses one or all; `scene.notifications` and `scene.dismissNotifications()` do it from code. A scene says where the bar is with one on the way into VR, and a vehicle wrecked under you says so. `notificationCenter()` is the model with no scene in it ([notifications](/notifications/)).
- The [input focus](/b3d-input-focus/) page has a live demo: a person on open ground with a car, the tank and the scout ship, each one **E** away from being driven or flown.
- `<tosi-b3d-panel>.rebuild(() => svg)` shows new content once nothing on the panel is pressed, scrolled where it was. Use it, not `el.svg = next`, when the content changes for a reason of its own: a drag is no longer cut off by it ([panel](/b3d-panel/)). `iconBar3d`'s `refresh()` lights its buttons in place, and an outline field has a `note` under it.
- In a headset, the hand holding a gun aims it: the shot lands where your hand points (bullet drop allowed for), the character's body follows the gun, and your view turns only with the stick. You walk the way you look. In first person the gun is in your hand, the character's arm reaching to it and its other hand on the foregrip. A bow is aimed with the left hand and loosed with the right trigger. The pointer's beam stays on the hand that aims, except while the other points at a panel. `<tosi-b3d-biped xr-aim="stick">` aims with the right stick, as before ([biped](/b3d-biped/)).

- A door or a chest says when it is about to open: `whenOpening({ by })` and a bubbling `opening` event, before it moves and before its opener kneels to it. It is where a game puts away what fills the opener's hands ([door](/b3d-door/), [chest](/b3d-chest/)).
- A drop in the inventory panel makes room. With `spill`, a thing dropped on a slot puts away what is in its way: what is in the slot, what is in the other slots it takes up (`alsoIn`: a two-handed weapon's other hand), and anything reaching into the slot from elsewhere. `spill` may be a list of places in order of preference (a free holster, the back, then the bag), and `inventoryRoomMoves` is the same rule for code that makes its own moves ([inventory panel](/inventory-box/)).
- `holdMenu` takes `mouse`: a mouse button (1 is the middle one), pressed on the scene, that taps and holds as the button does ([radial menu](/radial-menu/)).
- An agent's `control_go` takes a person there as well as a vehicle: a biped in focus turns to face the place, then walks, at its own pace or running for a `speed` past it, and arrives a metre off. A controllable says how it goes with `agentGo()`: `'drive'`, a walker's speeds, or null ([agents](/b3d-agent/), [agent driver](/agent-driver/)).
- A `plume` effect preset: a volcano with no air round it, its dust thrown up at one speed and falling back along its arcs as an umbrella ([effect presets](/effect-recipe/)). `volcano({ activity, effect: 'plume' })` gives a volcano's vent that effect ([landform](/landform/)). On Land and Sky, half of a volcano field's volcanoes erupt: with plumes where there is no air (Io), with ash where there is.
- `mountains({ x, z, radius, height, seed })` is a mountain province: jagged, ridged relief standing on a highland inside a footprint and fading out at a ragged edge, for a world that is otherwise flattish. It adds to the ground, so it composes with `craterField` in either order ([landform](/landform/)). Land and Sky has a `mountain ranges` dial, and its Moon has three.
- An agent's `control_face` turns the person in focus, where they stand, to face a named place, a point or a heading; with a weapon up it is the aim that turns ([agents](/b3d-agent/)).
- The table, the outline field and the rig marker field say what they are (`semantics()`), so a screen reader, an agent and a gamepad can use them: a single-choice table is a choice among its rows (set by a row's name or id; a D-pad walks them), any other table a list of rows to press, and the two editors give their whole value and the frame it is in, and take a new one whole or not at all (a point outside the view changes nothing). New options: a table's `label` and `rowName`, the editors' `label`. A picker's open list is named `choices` ([table](/table/), [outline field](/outline-field/), [rig markers](/rig-markers/)).
- `ballisticAim` takes the round's drag as a last argument, for a slow shot that would otherwise fall short ([ballistics](/ballistics/)).
- `flatFireAim` is a firing solution from a formula, drag included, with the shot's time of flight: for what aims every frame ([ballistics](/ballistics/)). `interceptTime` is when a shot meets a moving target ([guidance](/guidance/)). `turretAim` and `turretSkill` are a turret's aim as pure functions.

### Changed

- A radial menu fits the screen it is on: never more than 0.8 of the canvas's shorter side (`radialPlace`), so a ring on a phone held upright is 312 px across, where it was 400 on a 390 px screen. It is still centred on the press, and moved only as far as keeps it on the canvas.
- A press on an open radial menu holds it, as the press that opened it did: the slice under it lights, sliding lights another, and letting go picks. A click on a slice still picks it (on release); let go in the middle and the ring closes. On a touch screen that is how you read a ring's names before you choose.
- In a headset, a panel that has folded to a tab at the edge of the view is its icon alone when it has one, and says its title while you point at it ([edge-tab](/edge-tab/)).
- In a headset, panels have more room and fold less readily. The view's defaults are a fold at 70% of a panel out of view (was 50) and 6° more at each side (was 0), and the rectangle a page's panels are laid out in is as wide as that view less a margin: 82° across on a Quest 3, where it was 70° ([view-comfort](/view-comfort/)). A setting you saved yourself is kept.
- The test checklist's **open** goes to an item's page by `navigateTo`, so a page that has said how it navigates keeps its scene.
- The Biped Playground's weapon buttons. A tap on the right bumper puts your weapon away and brings the same one back. Holding the bumper, or D-pad right, opens a ring of the weapons in your holsters and on your back. With a weapon up, a tap on D-pad right takes the next of them. Opening a door or a chest puts a two-handed weapon away first. In the loadout, a two-handed weapon dropped on a hand puts away what the other hand held ([Biped Playground](/playground/)).
- The Biped Playground's weapon wheel keeps each weapon in the same place whatever is in your hand, and has **Unarmed**, straight down. What a hand held is put away on its own side's hip.
- Binding a body to its skeleton (`boneHeat`, so the character builder, the rig tool and `autoRig`) is ten to fifteen times faster than 0.15.0: with line of sight (`visible`), a 6,800 vertex body in 0.3 s where it took 3.3, a 2,700 vertex one in 34 ms where it took 514. The solve is exact unless `iterations` is set below 400, when it iterates as before. With `visible` the weights are 0.15.0's wherever its solve had finished, so a rig tuned there binds as it did. The code is tosijs-wasm's ([bone-heat](/bone-heat/)).
- In a headset, a panel pinned to the bottom of the screen sits lower: at the bottom of the view where the panel is, where it stopped at the higher bottom of the view's sides. The Biped Playground's status line is 5° lower on a Quest 3. Panels pinned to the bottom move together, so a stack keeps its gaps ([panel](/b3d-panel/)).
- A turret's `smart` brings in the parts of a firing solution by stages, the ones that take more working out later: rough lead from 0 to 0.5, drop from 0.25 to 0.75, where shell and target actually meet from 0.5 to 0.75, and the shell's drag and real time of flight from 0.75 to 1. At 0 and at 0.5 a turret aims as before. Above 0.5 it is a better shot than it was: at 1 it lands within a quarter of a metre of anything in reach, where it fell short at range and behind a crossing target. If a turret you tuned near `1` is now too deadly, `0.75` is what `1` was against a standing target ([turret](/b3d-turret/)).
- The tailor lays its even surface over a body 4 to 6 times faster and drapes 5 to 6 times faster. `meshSdf` keeps a copy of the mesh it is given, and its `boundaryEdges` no longer counts texture seams.
- Faster again, with results that are the same to the last bit: `remesh` about 3 times (the MakeHuman body at 2 cm in 267 ms, was 829), a drape 2 to 4 times, and `bindGarment` 30 to 45 times (a cut top of 2,000 points in 6 ms, was 66). `meshSdf` takes a little longer to make (38 ms for that body, was 25: it builds a tree of boxes beside its grid) and answers `nearest` up to 2.7 times faster, so it pays from a few thousand points ([remesh](/remesh/), [cloth-drape](/cloth-drape/), [garment-bind](/garment-bind/), [mesh-sdf](/mesh-sdf/)). The code is tosijs-wasm's.

### Fixed

- A bar menu's submenu no longer opens off the edge of a narrow canvas. The list slides over to make room, and where the lists side by side are wider than the canvas only the deepest that fit are shown, the first with a row that goes back a level ([bar menu](/bar-menu/)). On a phone a third list used to open off screen.
- On an iPhone, a press and hold on a scene no longer starts the system's text selection: the page's text was selected over the scene, with the magnifier bubble over whatever was under the finger. `<tosi-b3d>` is now `user-select: none` with no touch callout.
- A radial menu is read as it is drawn. A ring drawn smaller than full size (a small canvas, a phone), or moved to stay on screen, was still picked from in screen pixels from the press: a tap on a slice near the middle closed the ring, and a drag lit the slice in the drag's direction, which was not the one under the finger.
- A press and hold with a finger, or with a headset's laser in its flat browser, opens its ring: it may wander 20 px and still be a hold (a mouse, 8), and the view does not turn while that is decided. At 8 px for everything, four in ten of a Quest laser's presses that ended about where they began had wandered further than that.
- With hand tracking, a pinch lost for a moment is still held (`pinchStep`, 200 ms), so a pinch and hold opens its ring; and the pinch that opened a ring leaves it open when it goes with nothing chosen. Pinch a slice to pick it, or the middle to close.
- A radial menu's lit slice is no longer picked when the pointer is brought back to the middle and let go at once: that grace is for a stick, which springs back by itself.
- What you leave behind stays where you left it. A parked aircraft and a biped nobody is driving now follow a floating-origin shift (they stayed at the old coordinates, kilometres from where they stood), an NPC's remembered places move with it (`npcBrain().shift`), and a biped's follow camera goes with the origin, where it swooped back across the shift and set off a second one. A parked car or tank is held where it is while it is more than 250 m from the viewer or has no ground loaded under it (it fell through the world), and goes to sleep once still (a tank at rest crept about a centimetre a second) ([car](/b3d-car/), [input focus](/b3d-input-focus/)).
- A vehicle wrecked while you are in it, in a scene with no `<tosi-b3d-death>`, throws you clear: you are on foot beside it. The controls were let go and the view left where it was, with nothing to say what had happened. A wreck can no longer be got into, and `focusPlayer()` puts the player back in their own body ([input focus](/b3d-input-focus/)).
- Getting out of a vehicle puts you on its own left, clear of its body: two metres along the world's x stood you in the bonnet of a car facing that way ([input focus](/b3d-input-focus/)).
- A keyboard button acts the moment its key goes down: jump, fire, interact and the rest were read 100 ms late, and a tap shorter than that was missed (a quick **E** beside a car did nothing). The triggers and sprint still ramp ([game controller](/game-controller/)).
- A thing dragged in an inventory or any carry panel lands on the socket it is let go just beside: within `CARRY_SNAP` (24 units) of one, or with its carried picture over one, where it had to be let go exactly on it and otherwise sprang back (a loadout's slots are 21 px across on a doc page). The socket a drag is aimed at is the one lit. `carrySocket({ snap: false })` keeps a socket to a pointer on it, as the inventory's drop is; `box.nearest(x, y, reach, want)` is the query behind it ([carry](/carry-box/), [box](/box/)).
- Effects show against a thin-air or airless sky. With a star cube bound and any air thinner than full, the sky was drawn after every particle system and painted over it, so an effect was hidden wherever the sky was behind it ([skybox](/b3d-skybox/)).
- The on-screen pad works a button given a tap and a ring (`setDpad`, `holdMenu`): its D-pad and buttons did nothing there, on a phone as anywhere. Either of its sticks points at the ring. The game reads such a button as up from the on-screen pad too, as it does from a hardware one.
- The Biped Playground's yard door opened without its key (the key in the chest counted as yours).
- A turret reads its target's speed over the last fifth of a second, where it took it from a single frame. At an uneven frame rate the reading swung by half, and a smart turret's shells landed up to 3 m either side of a crossing target.
- The main entry's types compile where the optional `@babylonjs/gui`, `@babylonjs/materials` and `@babylonjs/loaders` are not installed, so a package built on tosijs-3d passes a type check of its own tarball with `skipLibCheck` off. An app still needs all four Babylon packages to run the scene components.
- A mesh with a vertex that is nowhere (`NaN`) was held almost wholly by one bone a vertex, and tore when it bent. It now binds like any other.
- `meshSdf` could call a point just off a texture seam inside when it was outside.
- `meshSdf` measured to a triangle smaller than about half a square millimetre as if it were its first corner. MakeHuman's body has 308 of them: within 2 mm of one, one point in ten was up to 0.13 mm out, so a garment's vertex could be bound to the wrong triangle. Results change a little near such triangles ([mesh-sdf](/mesh-sdf/)).
- The tailor lost edits. A drape starting or settling let go of the point or slider you were dragging and moved the outline under the pointer. Closing the panel before the cloth had settled kept the cloth from before the edit, opening it again at once brought the old outline back, a colour changed on a garment already worn went back when you closed it, and edits to a saved garment were lost if the page was reloaded. All are kept now; a saved garment is stored as you edit it. The rig and effect tools' own panels no longer cut a drag short either.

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
