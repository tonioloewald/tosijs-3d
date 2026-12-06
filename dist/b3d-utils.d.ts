import { Component } from 'tosijs';
import * as BABYLON from '@babylonjs/core';
import type { B3d, FrameInfo } from './tosi-b3d.js';
export declare function findB3dOwner(el: HTMLElement): B3d | null;
/**
 * The element's SEMANTIC parent — its nearest ancestor that isn't a tosijs slot
 * wrapper. tosijs mounts a component's light-DOM children inside a `<tosi-slot>`, so
 * a child's `parentElement` is that slot, not the component you nested it in. Any
 * child that wants to find "the thing I'm nested in" (a radar in an aircraft, a
 * radar-blip in a target) must skip the slot(s).
 */
export declare function semanticParent(el: HTMLElement): HTMLElement | null;
/**
 * WHERE THE PLAYER'S HANDS ARE — the point an interaction's `reach` is measured from.
 *
 * Not the camera. A picking ray starts at the eye, and flat, the eye and the
 * hand are the same point — so `pickInfo.distance` is a perfectly good reach
 * everywhere EXCEPT behind a third-person character, where the camera trails
 * several metres and every human-sized reach is exceeded while you stand with
 * your nose against the switch. CLAUDE.md names this as the one thing that does
 * not transfer between surfaces; it says it of a headset, and a chase camera is
 * the same geometry for the same reason.
 *
 * Walks the scene's own subtree for the live `player: true` controllable — an
 * interactive is a sibling of the player, not a descendant, so there is no
 * parent chain to climb. Returns `null` when there is no player (an orbit-camera
 * scene, a spectator), which means "measure along the ray", the old behaviour.
 */
export declare function playerPosition(owner: B3d | null): BABYLON.Vector3 | null;
/**
 * Rebuild a container's children WITHOUT destroying the popup layers in it.
 *
 * A `widgets3d` popup mounts as a SIBLING of the panel it belongs to — that is
 * what a DOM layer is for, since a popup inside the panel's `<svg>` is cropped
 * by its viewBox — so it is a child of whatever holds the panel. Which makes a
 * plain `replaceChildren` on that container a popup killer, and an invisible
 * one: the popup does not error, it simply stops existing.
 *
 * That is what "clicking reset worst closed the panel" was. Every action button
 * in a debug panel repaints, every repaint rebuilt the host, and the popup the
 * button was IN went with it. Re-appending the holders keeps everything a
 * rebuild has no business touching: where the popup was dragged to, how far it
 * was scrolled, and the live rows already ticking inside it.
 *
 * Named and tested rather than inlined because it went wrong twice — the second
 * time as a commit message describing a fix the diff did not contain.
 */
export declare function replaceKeepingLayers(host: Element, ...children: Array<Node | string>): void;
export declare function actualMeshes(meshes: BABYLON.AbstractMesh[]): BABYLON.Mesh[];
/**
 * Is an on-by-default toggle in its OFF state? Use for feature flags that should
 * default ON: declare them as a string `'on' | 'off'` attribute defaulting `'on'`
 * (a boolean attribute can't default true — an absent boolean reads false; see the
 * b3d-trigger `disabled` note). `isOff` also accepts the boolean `false` / string
 * `'false'` a UI toggle may bind, so a `toggle3d` still disables it.
 */
export declare const isOff: (v: unknown) => boolean;
/**
 * A node name with the `.model` EXPORT marker removed — what every naming-
 * convention suffix check (`_collideMesh`, `_noshadow`, `_mirror`, `-ignore`,
 * …) runs against. `.model` declares a library export (see b3d-library) and
 * is ORTHOGONAL to behaviour suffixes: `Hull_collideMesh.model` both exports
 * AND gets its collider. Stripping it here makes that a stated guarantee
 * rather than an accident of `includes()`-based matching (clone names like
 * `scout.model_instance_0` are covered too).
 */
/**
 * THE frame delta for anything ticking inside a scene observer (seconds).
 *
 * Babylon's `engine.getDeltaTime()` measures the engine's rAF TICK, but scene
 * observers only fire when `scene.render()` runs — and `<tosi-b3d>` throttles
 * rendering to its `frameRate`. Trusting getDeltaTime there advances too
 * little time per frame: at frameRate 60 on a 120Hz display everything runs
 * at HALF speed, at the default 30 a QUARTER. B3d publishes the real
 * inter-render delta on `scene.metadata.b3dFrameDelta`; this reads it, with
 * the raw engine delta as a fallback for scenes B3d doesn't drive (tests,
 * standalone Babylon).
 */
export declare const sceneDelta: (scene: BABYLON.Scene) => number;
/**
 * The whole per-frame package for a scene, for code with no `owner` to ask.
 *
 * `sceneDelta` answers "how much time passed" and every caller then has to
 * work out the rest for itself — which clock, is it paused, how long has this
 * been going. This hands over all of it, so the right choice is the one
 * already in your hand.
 *
 * Falls back to a sane package for scenes `<tosi-b3d>` does not drive (tests,
 * standalone Babylon), where `dt` and `realDt` are simply the same number.
 */
export declare function bindEyePosition(mat: BABYLON.Material, name: string): void;
/**
 * The clock for a shader's animation: the scene's SIM seconds, so weather and
 * waves stop when the world is paused and slow with `timeScale`. Wall-clock
 * seconds in a scene `<tosi-b3d>` does not drive.
 */
export declare const sceneSeconds: (scene: BABYLON.Scene) => number;
export declare const sceneFrame: (scene: BABYLON.Scene) => FrameInfo;
export declare const conventionName: (name: string) => string;
/**
 * The name a CONSUMER uses: `conventionName` (drop `.model`) with the
 * behaviour suffixes stripped too, so `Hull_collideMesh.model` is publicly
 * `Hull`.
 *
 * The suffixes are annotations telling the engine what to DO with a node —
 * collider shape, shadow participation, the CoG marker — not part of what the
 * thing IS. Leaking them into `getNames()` makes a consumer type engine
 * plumbing they never chose (`instantiate('Hull_collideMesh')`), and it breaks
 * the moment an author adds or changes a collider. Repeats, so a node carrying
 * two annotations (`Hull_collideMesh_noshadow`) still resolves to `Hull`.
 */
/**
 * Is this node FILTERED OUT at load? The convention is written `-ignore` in the
 * docs and `_ignore` by the underscore rule every other suffix follows, so both
 * are accepted — one matcher, used by the loader, the library and `publicName`.
 *
 * They used to disagree: the loader disposed only the hyphen form while
 * `publicName` stripped only the underscore one, so `Foo_ignore` survived the
 * load AND collapsed to `Foo` — colliding with a real `Foo`, which made
 * `instantiate('Foo')` resolve to whichever came first.
 */
export declare const isIgnored: (name: string) => boolean;
export declare const publicName: (name: string) => string;
/** What a controllable needs to know from its owner to decide whether to run. */
export interface SimGateOwner {
    paused?: boolean;
    frozen?: boolean;
    inputSuppressed?: boolean;
    hasInputFocus?: boolean;
}
/**
 * Is the SIMULATION stopped for this owner? Then a controllable must **halt**,
 * not merely read empty input.
 *
 * The distinction has cost us twice. A controllable's clock is `Date.now`-based,
 * so a stopped scene does not slow it down, and an aircraft fed empty input
 * COASTS — indistinguishable from cruising ("I can background the tab, come back
 * and the game is continuing to run, I just can't steer", #30). `freeze()` then
 * repeated the mistake in miniature: it stopped everything on `sceneDelta`
 * (terrain, water, projectiles) while the piloted aircraft flew on, so raising
 * the re-seat prompt in flight could fly you into the ground while the modal was
 * up.
 *
 * Pure and exported so BOTH gates live in one place and a third state added
 * later lands in both. This is the predicate `B3dControllable._update` halts on.
 */
export declare function simHalted(owner: SimGateOwner | null | undefined): boolean;
/**
 * Should this controllable READ its input this frame? False also when input is
 * modally suppressed (a dialog borrowing a control you also play with) or when
 * another demo on the page holds scene focus.
 *
 * Distinct from `simHalted`: halted means "do not advance at all", not-live
 * means "advance, but with neutral input" — which is right for an unfocused
 * demo that should idle rather than freeze.
 */
export declare function controlsLive(owner: SimGateOwner | null | undefined): boolean;
/**
 * Mark a mesh as **UI**: pickable by pointers, invisible to COLLISION.
 *
 * These are different questions and we had only one answer for both. A spatial
 * panel MUST stay `isPickable` — that is how a controller ray, a gaze cursor or
 * a mouse targets it — and `isPickable` was also the only thing collision
 * predicates could filter on. So the aircraft's impact sweep, which crashes on
 * ANY hit above `crashSpeed`, treated the settings panel floating in front of
 * your face as terrain.
 *
 * That is the phantom collision (Tonio, VR pass 2 — `crashReport` named it:
 * `hit=frame-panel`). It only bit in cockpit view because that is where the
 * camera — and the panels riding its reference frames — sit close enough to the
 * airframe to fall inside a ~2m sweep, and it fired on BANK because banking
 * swings the velocity vector into the panel. Nothing to do with terrain, which
 * is why it reproduced in scenes that have none.
 *
 * The first of the collision GROUPS described in `COLLISION-DESIGN.md`. Written
 * on metadata rather than a name suffix because UI planes are built by us, not
 * authored in Blender.
 */
export declare function markUiMesh(mesh: BABYLON.AbstractMesh): void;
/**
 * Should a collision probe ignore this mesh? True for UI (see `markUiMesh`).
 *
 * Prefer `collidable()` over calling this directly — a rule every call site has
 * to remember is a rule that gets forgotten, which is exactly what happened.
 */
export declare function isNoCollide(mesh: BABYLON.AbstractMesh): boolean;
/**
 * Whether `node` is part of what is CARRYING `rig`: beneath the rig's parent
 * (the vehicle you ride) without being beneath the rig itself (your own
 * panels). False when the rig has no parent. Structural, so it is testable
 * with plain `{ parent }` objects.
 */
export declare function insideCarrier(node: {
    parent?: unknown;
} | null, rig: {
    parent?: unknown;
} | null): boolean;
/**
 * THE collision predicate. Everything physical picks through this.
 *
 * Excludes UI **by default** — you opt IN to hitting it, never out. That
 * polarity is the whole point: `isNoCollide` shipped as an opt-out clause each
 * predicate had to remember, and within one release two of the four sites had
 * forgotten it, so a world-anchored panel stopped shells and acted as blast
 * cover. See `COLLISION-DESIGN.md` → "Default groups".
 *
 * It also re-checks `isPickable`/`isEnabled` centrally, because **passing a
 * predicate to `pickWithRay` makes Babylon skip its own filter** — the trap that
 * once had an aircraft pick a cloud blob as ground. Note that `isPickable` is
 * not the same as *visible*: a gaze-revealed panel hides with `visibility = 0`
 * and stays pickable, so without the UI exclusion an unrevealed panel is an
 * invisible bullet shield.
 *
 * `reject` is for the caller's OWN business — self-exclusion, `__root__`, water
 * for a submersible — never for the shared rules above.
 */
export declare function collidable(reject?: (m: BABYLON.AbstractMesh) => boolean, opts?: {
    ignoreGroups?: readonly string[];
}): (m: BABYLON.AbstractMesh) => boolean;
/**
 * A RAY PROXY answers rays for meshes it owns, faster than Babylon can: a
 * city knows its ground is flat and its buildings are boxes in a grid, where
 * a scene pick walks every thin-instanced copy of every model (thousands, a
 * matrix multiply each, for every wheel's ray every physics step: most of a
 * Quest's frame). Meshes it answers for carry `metadata.b3dRayProxy = true`;
 * `pickWorld` skips them in the scene pick and asks the proxies instead.
 */
export interface RayProxy {
    /** World-space ray (unit `dir`): how far along it, and the surface's normal, or null. */
    cast(origin: BABYLON.Vector3, dir: BABYLON.Vector3, length: number): {
        distance: number;
        normal: BABYLON.Vector3;
    } | null;
}
/** The scene's ray proxies (add yours; remove it when you go). */
export declare function rayProxies(scene: BABYLON.Scene): Set<RayProxy>;
/**
 * A pick against the world: the scene's meshes (by `predicate`, as
 * `collidable` gives) except those a ray proxy answers for, and the proxies.
 * The nearest hit, with its normal (facing the ray), or null.
 */
export declare function pickWorld(scene: BABYLON.Scene, ray: BABYLON.Ray, predicate: (m: BABYLON.AbstractMesh) => boolean): {
    distance: number;
    normal: BABYLON.Vector3;
    mesh: BABYLON.AbstractMesh | null;
} | null;
/**
 * Tag a mesh as belonging to one or more collision GROUPS.
 *
 * The single `b3dNoCollide` boolean answers "does anything hit this", which is
 * one answer for every asker — and a sea needs two. tosijs-3d-ensemble put it
 * exactly: *"the aircraft should not treat water as ground" and "shells should
 * splash on water" are the same switch*, so a flying submarine had to choose
 * between crashing on the surface and having ordnance that passes through it
 * invisibly (#44). Their workaround was clearing `isPickable` on the sea, which
 * buys the first and loses the second for every consumer of the predicate.
 *
 * Groups move the answer to the ASKER. The mesh says what it is; each mover
 * says what it treats as solid:
 *
 * ```js
 * markCollisionGroup(waterMesh, 'water')
 *
 * // an aircraft that must not land on the sea
 * scene.pickWithRay(ray, collidable(skip, { ignoreGroups: ['water'] }))
 * // a shell that must splash on it — unchanged, so it still hits
 * scene.pickWithRay(ray, collidable(skip))
 * ```
 *
 * Additive, and it has to be: a mesh can be several things at once (a hull is
 * `vehicle` and, to a torpedo, a `target`), and a scene with a seaplane and a
 * submarine in it needs one sea to give two answers on the same frame. No
 * per-element attribute can do that, which is why this is per-QUERY.
 */
export declare function markCollisionGroup(mesh: BABYLON.AbstractMesh, ...groups: string[]): void;
/** The groups a mesh has been tagged with. Empty when it has none. */
export declare function collisionGroups(mesh: BABYLON.AbstractMesh): readonly string[];
/** Is this mesh in ANY of `groups`? */
export declare function inCollisionGroup(mesh: BABYLON.AbstractMesh, groups: readonly string[]): boolean;
/**
 * Vertical gap, in world units, between a node's origin and the bottom of its
 * geometry. Handy as a ground clearance so a model rests on a surface instead
 * of its origin sinking into it (origins are rarely at the model's feet).
 */
/**
 * World-space extents of a node's whole hierarchy, or `null` if it has no
 * geometry.
 *
 * `skip` drops descendants by name — which is not a nicety. A vehicle's
 * hierarchy carries things that are not the vehicle: an aiming reticle parented
 * to the airframe sits at GUN RANGE, so including it measured the scout as 115 m
 * long instead of 4.9 and would have derived every camera offset from a ring
 * floating a hundred metres ahead of the nose.
 *
 * `keep` is the other half: measure only what matches, which is how a named
 * sub-assembly (a `Cockpit` node) gets measured on its own.
 */
export declare function hierarchyExtents(node: BABYLON.TransformNode, options?: {
    skip?: RegExp;
    keep?: RegExp;
}): {
    min: BABYLON.Vector3;
    max: BABYLON.Vector3;
} | null;
export declare function boundingBottomOffset(node: BABYLON.TransformNode): number;
/**
 * Place `node` so the bottom of its geometry rests on a surface, leaving a
 * small `separation` gap. `surface` is either a world Y height (default 0, the
 * ground plane) or a mesh to sit on top of (uses the top of its bounding box).
 * Works regardless of where the model's origin sits within its mesh.
 */
export declare function placeOnSurface(node: BABYLON.TransformNode, surface?: number | BABYLON.AbstractMesh, separation?: number): void;
export type AsyncVoidFunction = () => Promise<void>;
export type XRParams = {
    cameraName?: string;
    mode?: XRSessionMode;
};
export type XRStuff = {
    camera: BABYLON.FreeCamera;
    xr: BABYLON.WebXRDefaultExperience;
    exitXR: AsyncVoidFunction;
};
export declare function pressWithEitherHand(xr: BABYLON.WebXRDefaultExperience, scene: BABYLON.Scene): void;
export declare function enterXR(scene: BABYLON.Scene, options?: XRParams): Promise<XRStuff>;
/**
 * Dispose a mesh AND the materials/textures nothing else is still using.
 *
 * `mesh.dispose()` leaves its material behind — Babylon's
 * `disposeMaterialAndTextures` defaults to false — so a child that builds its
 * own material leaks it on every teardown. That includes every RE-PARENT,
 * because a move disconnects and reconnects the child while `B3d` deliberately
 * keeps the scene alive: the mesh goes, a fresh material is built, and the old
 * one stays in `scene.materials` for the life of the page.
 *
 * Measured, not theorised. Re-parenting one `<tosi-b3d>` holding a skybox and
 * water six times, with the scene surviving each move as designed:
 *
 * ```
 *   meshes     2   2   2   2   2   2   2      correctly disposed
 *   materials  3   5   7   9  11  13  15      +2 every move
 *   textures   3   6   9  12  15  18  21      +3 every move
 * ```
 *
 * That is also the diagnostic `tosijs-3d-ensemble` reported against #56 —
 * `gl.isProgram(program) === false` while every uniform reads correct — and the
 * attribution matters: it is an ORPHANED material holding a dead program, not
 * the live one, so that signature is not by itself evidence of a second WebGL
 * context.
 *
 * ## Why it checks rather than just disposing
 *
 * A glTF file routinely shares one material across many meshes, so disposing a
 * material because THIS mesh referenced it would leave its siblings black —
 * silently, since a disposed material still answers `isReady()`. So a material
 * goes only when no mesh left in the scene refers to it, and a texture only
 * when no MESH LEFT IN THE SCENE refers to it through its material.
 *
 * ⚠️ Both guards ask `scene.meshes`, and the texture one has to. A
 * library-instantiated model's materials are **not in `scene.materials`** —
 * they belong to the `AssetContainer` — while its meshes ARE in `scene.meshes`
 * (measured on `/b3d-prop/` with real Kenney GLBs). So a texture guard written
 * against `scene.materials` cannot see a library material, and would dispose a
 * texture shared between a hand-made material and a library one while the
 * library model was still drawing it. The mesh list is the only list that sees
 * everything.
 *
 * And a material the scene does NOT list (`scene.materials`) is never
 * disposed: it belongs to an AssetContainer, whose source meshes still use it
 * (#102: the last instance of a library model going took the model's colour
 * with it).
 *
 * Textures get three extra exemptions, each of which is a thing that holds a
 * texture without any material mentioning it: the scene's environment texture,
 * anything in `customRenderTargets` (water's reflection/refraction), and a
 * light's `projectionTexture` (a lamp's gel).
 */
export declare function disposeMeshTree(mesh: BABYLON.AbstractMesh): void;
/**
 * Apply material conventions based on PBR material properties.
 *
 * Reads actual material data (alpha, metallic, etc.) rather than relying
 * on name suffixes for appearance. Near-opaque alpha is snapped to 1.0
 * to avoid unnecessary blend cost. Translucent materials get depth
 * pre-pass and shadow exclusion automatically.
 */
export declare function applyMaterialConventions(meshes: BABYLON.AbstractMesh[]): void;
/**
 * The same rules on one material: near-opaque alpha snapped to 1, a
 * translucent one sorted with a depth pre-pass. True when it is translucent.
 */
export declare function materialConventions(mat: BABYLON.Material): boolean;
/**
 * Base for every element that lives INSIDE a `<tosi-b3d>` scene. The whole
 * pull-model lifecycle lives here, in ONE place. On connect (by which point tosijs
 * has drained this element's attributes), the child finds its b3d owner and asks to
 * insert itself once the scene is ready: `owner.whenReady(cb)` runs `cb` now if the
 * scene is already up, else when it becomes ready. b3d never *pushes* `sceneReady`
 * at a guessed time — so a child's `sceneReady` only ever runs when the child is
 * genuinely ready AND the scene is ready. On disconnect it removes itself.
 *
 * Subclasses override `sceneReady(owner, scene)` (build/insert into the scene) and
 * `sceneDispose()` (tear down + release). They should NOT touch
 * connected/disconnectedCallback — that plumbing is centralized here so a lifecycle
 * fix lands in exactly one spot.
 */
export declare class B3dChild extends Component {
    owner: B3d | null;
    /**
     * The scene this child has actually attached to, or `null`.
     *
     * It exists because `sceneReady` was being called MORE THAN ONCE without an
     * intervening `sceneDispose`, and everything a child sets up there — render
     * observers, above all — was quietly accumulating.
     *
     * How: `whenReady` QUEUES when the scene is not up yet, and a child can be
     * connected, disconnected and reconnected before that happens (the doc system
     * does exactly this while mounting a live example, and "moving any ancestor
     * does it to every descendant"). Each connect queues another callback; the
     * disconnect in between disposes nothing, because nothing had been set up
     * yet. Then the scene comes up and every queued callback fires.
     *
     * The symptom is not a crash. It is TIME RUNNING FAST — two observers each
     * subtracting `dt` from the same cooldown, so a launcher with `fireRate: 6`
     * fires eleven times a second. Measured at 2.09× on a doc page, and the
     * launcher was blameless: the duplicates were invisible to it because it only
     * keeps a handle on the LAST observer it added.
     */
    private _attachedScene;
    connectedCallback(): void;
    /** The element it was nested in when it attached (see `disconnectedCallback`). */
    private _attachedParent;
    private _leaving;
    disconnectedCallback(): void;
    sceneReady(_owner: B3d, _scene: BABYLON.Scene): void;
    sceneDispose(): void;
}
/**
 * Build a programmatic XYZ axis gizmo (no asset) for reference/debugging: a medium
 * grey origin ball, and an R/G/B shaft-plus-arrowhead for +X/+Y/+Z. All materials
 * are emissive + unlit ("glow, not lit"), so a scene glow layer makes them bloom.
 * Returned as one `TransformNode` — parent it to any node to pin axes on it, or
 * flip the `axes` attribute on any AbstractMesh geometry (b3dBox/b3dSphere/…).
 */
export declare function buildAxes(scene: BABYLON.Scene): BABYLON.TransformNode;
export declare class AbstractMesh extends B3dChild {
    static initAttributes: {
        x: number;
        y: number;
        z: number;
        rx: number;
        ry: number;
        rz: number;
        axes: boolean;
    };
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    axes: boolean;
    mesh?: BABYLON.Mesh;
    protected loadGeneration: number;
    private _axesNode?;
    get roll(): number;
    set roll(v: number);
    get pitch(): number;
    set pitch(v: number);
    get yaw(): number;
    set yaw(v: number);
    sceneReady(owner: B3d, _scene: BABYLON.Scene): void;
    /**
     * Apply a uniform `scale` attribute to the mesh (a non-positive or non-finite
     * value means 1), times a per-axis `stretch` (`"2 1 3"`) if the element has
     * one. Not part of the per-render sync, because most subclasses own
     * `scaling` for their own reasons; elements with a `scale` attribute call
     * this from their `render()` so a later write takes effect.
     */
    protected applyUniformScale(): void;
    private _scaleApplied;
    private _originShift;
    /**
     * Opt in to the **floating origin**: on a rebase, shift the `x`/`z`
     * attributes (the source of truth — the per-render sync then moves the
     * node). NOT `registerWorldRoot`, which moves only the node, so the next
     * render would put it back where it was.
     *
     * For world-placed things only. A mesh parented to something else holds
     * LOCAL coordinates and moves with its parent, so it is left alone.
     */
    protected followOrigin(owner: B3d): void;
    sceneDispose(): void;
    /** Attach/detach the debug axis gizmo to track the `axes` attribute. */
    private _updateAxes;
    private _setHostVisibility;
    /**
     * Load a glTF/glb into an AssetContainer, with race-safe gen tracking.
     * The onLoaded callback is only invoked if the component hasn't been
     * disposed or had a newer load supersede it. Subclasses use this from
     * their sceneReady to safely resolve async asset loads.
     */
    protected loadAssetContainer(scene: BABYLON.Scene, url: string, onLoaded: (container: BABYLON.AssetContainer) => void): void;
    render(): void;
}
/**
 * Is this camera actually listening to the canvas right now?
 *
 * Ground truth from Babylon's own input manager rather than a flag we keep,
 * because several components attach or detach a camera directly instead of
 * going through `setActiveCamera` (b3d-galaxy, b3d-svg-plane, the XR restore)
 * — a remembered flag goes stale behind them.
 *
 * Written defensively (optional chaining all the way down) because it is used
 * on the RESUME path: guessing "attached" wrongly hands the canvas to a camera
 * that was deliberately never given it, and guessing "not attached" wrongly
 * only costs the user a click.
 */
export declare const cameraIsAttached: (cam: {
    inputs?: {
        attachedToElement?: boolean;
    };
} | null | undefined) => boolean;
/**
 * A FETCHED attribute's value, or '' if it is not a string (tosijs-3d#95,
 * from ensemble). `String(value)` turned a JSON array like
 * `["http://evil…"]` into the URL inside it and fetched that, past any
 * consumer's URL rule that only looked at strings. Anything that is not a
 * string is REFUSED (once-per-field warning), never coerced.
 *
 * This is not a URL policy: the element still fetches whatever string it is
 * given, and validating that is the embedder's job (see the `uri-reference`
 * fields in `sceneSchemas`).
 */
export declare function fetchedUrl(value: unknown, where: string): string;
export declare function refuseOwnAncestor(node: BABYLON.Node): void;
/**
 * `refuseOwnAncestor` on a node and on everything above it. For the XR rig
 * whenever it is parented to something: hand tracking parents the TOPMOST
 * ancestor of the hand mesh beneath the rig, and with the rig riding a
 * vehicle that ancestor is the vehicle (or its chase anchor), not the rig.
 * Guarding only the rig let the aircraft be parented beneath it, and the loop
 * hung a Quest mid-flight.
 */
export declare function refuseOwnAncestors(node: BABYLON.Node): void;
/**
 * A node's world matrix as of now, its ancestors first. `computeWorldMatrix`
 * reads the parent's CACHED matrix, which is last frame's when the parent has
 * moved since and has not been drawn yet.
 */
export declare function freshWorldMatrix(node: BABYLON.Node): BABYLON.Matrix;
//# sourceMappingURL=b3d-utils.d.ts.map