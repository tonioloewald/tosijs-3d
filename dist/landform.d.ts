/**
 * WHERE A FIELD STOPS — the rectangle outside which it is guaranteed inert.
 *
 * Every factory here already knows its own footprint: `volcano({radius})`
 * early-returns `h` past the radius, `gulley` bails outside its corridor. But
 * that knowledge was closed over and thrown away, so the only thing terrain
 * ever received was a bare `(x, z) => number` — and a point sampler cannot
 * answer "does this province touch this tile", which is the question any
 * per-tile decision has to ask first. Tonio: "A province has a natural
 * boundary, right? It just can affect more than one tile."
 *
 * Both halves of that are why this is an AABB in world space rather than a
 * circle: a province spans tiles, so the useful query is rectangle-vs-rectangle
 * against a tile, and an axis-aligned box is the one shape every footprint —
 * disc, oriented corridor, traced polygon — can be reduced to without knowing
 * what it was.
 *
 * ⚠️ AN EXTENT IS A PROMISE, AND A WRONG ONE IS INVISIBLE. Callers are entitled
 * to skip the field entirely outside it, so an extent that is too SMALL silently
 * clips the thing it describes — geometry that simply is not there, with no
 * error. Too large only costs work. When in doubt, round outward.
 */
export interface Extent {
    minX: number;
    minZ: number;
    maxX: number;
    maxZ: number;
}
/** A field function that knows where it stops. */
export type Bounded<F> = F & {
    extent: Extent;
};
export type LandformFn = (x: number, z: number, h: number) => number;
export type ProvinceFn = (x: number, z: number) => number;
/** Tag a field with the rectangle outside which it does nothing. */
export declare function withExtent<F extends (...args: never[]) => number>(fn: F, extent: Extent): Bounded<F>;
/** The AABB of a disc — the footprint shape most of these factories have. */
export declare const circleExtent: (x: number, z: number, r: number) => Extent;
/**
 * The AABB of an ORIENTED corridor — `gulley` and `cover` work in (along,
 * lateral) about a heading, so their world footprint is a rotated rectangle and
 * its bounding box is not simply the corridor's own dimensions.
 */
export declare function corridorExtent(x: number, z: number, headingDeg: number, alongMin: number, alongMax: number, halfLateral: number): Extent;
/**
 * The extent a field declares, or `null` for a hand-written closure that
 * declares none. `null` means UNBOUNDED — "I might do something anywhere" — so
 * an unannotated field keeps working exactly as before. Fail-open is the only
 * safe default here: guessing a boundary for a function that never promised one
 * would clip it.
 */
export declare function extentOf(fn: unknown): Extent | null;
/** The smallest box containing both. */
export declare const unionExtent: (a: Extent, b: Extent) => Extent;
/**
 * Could this field do anything inside this rectangle? An unbounded field (no
 * extent) always answers yes, so this is safe to put in front of any sampler.
 *
 * Inclusive on the edges: a field whose footprint exactly abuts a tile still
 * counts, because the shared boundary vertices belong to both.
 */
export declare function touchesExtent(fn: unknown, minX: number, minZ: number, maxX: number, maxZ: number): boolean;
/** A landform + its matching volcanism province, made together. */
/**
 * A place where a landform is ACTIVE (EFFECTS-DESIGN, PROVINCE-DESIGN): an
 * effect preset at a point, sized and as busy as the landform says. A
 * terrain given these (`terrain.vents`) puts an effect on each, on the ground.
 */
export interface Vent {
    x: number;
    z: number;
    /** An effect preset: `volcano`, `geyser`, `bubbles`, … */
    preset: string;
    /** The effect's `scale` (its presets are person-sized). */
    scale: number;
    /** The effect's activity, 0 to 1. */
    activity: number;
}
export interface AuthoredLandform {
    /** Where it is active: effects the terrain places (a volcano's vent). */
    vents?: Vent[];
    landform: Bounded<LandformFn>;
    /**
     * The province carries its OWN extent, deliberately not shared with the
     * landform's — the two genuinely differ. A `volcano`'s glow tail dies at
     * `craterRadius + radius * 0.4`, which is well inside the cone for a default
     * crater and OUTSIDE it for a wide one; a crater's glow stops at `0.85 R`
     * while its rim runs to `1.25 R`. One box for both would be wrong in one
     * direction or the other every time.
     */
    province: Bounded<ProvinceFn>;
}
export interface VolcanoOptions {
    /**
     * How active, 0 to 1: the vent's `volcano` effect (0.15 dormant, 0.5
     * semi-active, 1 erupting). 0, the default, is extinct: no effect.
     */
    activity?: number;
    /** Vent position (world coords). */
    x: number;
    z: number;
    /** Footprint radius (m) — outside it the terrain is untouched. */
    radius: number;
    /** Edifice height (m) above `baseLevel`. */
    height: number;
    /** The terrain level the cone rises from — the flanks BLEND the noise
     * toward this before adding the cone, so the edifice dominates its local
     * noise instead of riding it. Default 0 (sea level). */
    baseLevel?: number;
    /** Caldera radius (m). Default `radius * 0.22`. */
    craterRadius?: number;
    /** Caldera depth (m) below the rim — the lava pool sits at rim − depth,
     * so a smaller value holds the melt higher in the bowl. Default
     * `height * 0.35`. */
    craterDepth?: number;
    /** How much the flanks suppress the underlying noise (0..1). Default 0.7. */
    flatten?: number;
    /** Province intensity at the vent (0..1 → the volcanism ladder). The glow
     * fades down the flanks and ends before the footprint. Default 1. */
    glow?: number;
    /** Ravines cut down the flanks, this many round the cone (they wander a
     * little and are spaced unevenly). Default 0: a smooth cone. */
    gullies?: number;
    /** How deep the ravines cut (m) at mid-flank. Default `height * 0.08`. */
    gullyDepth?: number;
    /** How wide a ravine is at mid-flank, as a fraction of `radius` (each
     * varies by a half either way, and opens downhill). Default 0.05. Seen
     * from far off, a terrain's coarse tiles need them wider. */
    gullyWidth?: number;
    /** Where the ravines fall: another seed, another set. Default 0. */
    seed?: number;
    /** How far up from the foot the ground takes to turn to rock, as a
     * fraction of the way to the rim. Default 0.25; larger is a gentler
     * change from the land around it to basalt. */
    apron?: number;
}
export declare function volcano(opts: VolcanoOptions): AuthoredLandform;
export interface CraterOptions {
    /** Impact point (world coords). */
    x: number;
    z: number;
    /** Crater radius (m) — the rim crest sits just inside it. */
    radius: number;
    /** Bowl depth (m) below the original terrain. */
    depth: number;
    /** Raised-rim height (m). Default `depth * 0.3`. */
    rimHeight?: number;
    /** Province intensity at the floor (0..1). ~0.5 reads as cooling ember
     * veins, 1 as a molten floor. Default 0.8. */
    glow?: number;
}
/**
 * An impact/explosion crater: a bowl sunk into the EXISTING terrain (no
 * flattening — the scar inherits the landscape), a raised rim, and a hot
 * floor whose glow fades by the rim. Compose one in at a detonation point
 * and `regenerate()` — the aftermath is two field functions.
 */
export declare function impactCrater(opts: CraterOptions): AuthoredLandform;
export interface CraterFieldOptions {
    /** Same seed, same craters. */
    seed?: number;
    /** Smallest and largest crater RADIUS (m). Sizes come in doubling classes
     * between them. */
    minRadius?: number;
    maxRadius?: number;
    /** How cratered, 0-1: the chance a class's cell holds a crater. 0 = none,
     * ~0.3 Mars, ~0.9 the Moon's highlands (saturated: craters on craters). */
    density?: number;
    /** Bowl depth as a fraction of the radius. Fresh simple craters are about
     * 0.4 (depth/diameter ~0.2). */
    depthRatio?: number;
    /** How worn, 0-1: 0 = every crater fresh, 1 = old ones nearly erased.
     * Each crater gets its own age up to this. */
    wear?: number;
    /** Above this radius (m) a crater is COMPLEX: a flat floor and a central
     * peak, as real ones are past a few km. */
    complexRadius?: number;
}
/**
 * **A crater FIELD**: a whole cratered surface, seeded and unbounded, for
 * Mars, the Moon, Mercury (board #2442). Where `impactCrater` is one scar at a
 * point, this is a population.
 *
 * - **Sizes in doubling classes**, and a real population's count goes as
 *   1/size squared. Each class has its own grid, cells sized to its craters,
 *   so the EXPECTED count per cell is the same in every class: one presence
 *   roll per cell does it, and a crater sits wholly inside its own cell. A
 *   sample therefore checks ONE cell per class, a handful of craters per
 *   terrain vertex, not a search.
 * - **Big first, small last.** Big craters are old; small, young ones punch
 *   into them, which is how real cratered ground overlaps.
 * - **Each crater is worn to its own age** (up to `wear`): shallower, softer
 *   rim. And past `complexRadius` it has a flat floor and a central peak.
 *
 * Returns a landform (no province: craters do not glow), unbounded.
 */
export declare function craterField(opts?: CraterFieldOptions): LandformFn;
/**
 * ONE CRATER's height change at distance `d` from its centre: a bowl, a
 * raised rim, and past `complexRadius` a flat floor and a central peak. `age`
 * (0 fresh … 1 worn) makes it shallower with a softer rim. The flat field and
 * the sphere's share it, so a crater is the same shape on either.
 */
export declare function craterProfile(d: number, radius: number, depthRatio: number, age: number, complexRadius: number): number;
export interface SphereCraterOptions {
    seed?: number;
    /** Smallest and largest crater radius, as fractions of the body's radius. */
    minRadius?: number;
    maxRadius?: number;
    /** How cratered, 0…1, as `craterField`'s. */
    density?: number;
    depthRatio?: number;
    wear?: number;
    /** Above this radius (fraction of the body's) a crater is complex. */
    complexRadius?: number;
    /**
     * WHERE THE CRATERS FALL MORE: a unit direction in the body's frame, and
     * how much more, -1…1. A tidally locked moon is struck more on its leading
     * side (facing its motion); one sheltered by its planet is struck less on
     * the side toward it. 0 is even.
     */
    facing?: {
        x: number;
        y: number;
        z: number;
    };
    asymmetry?: number;
}
/**
 * **Craters on a sphere.** `craterField` on a whole body: give it a point on
 * the unit sphere and it returns the height change there, as a fraction of
 * the body's radius.
 *
 * The cells are cubes in 3D, each crater's centre jittered inside its cube
 * and pushed onto the sphere, and distance is measured between points on it,
 * so there is no seam and no squeeze at the poles. A crater's centre can land
 * up to half a cell outside its cube, so a sample checks its own cell and the
 * 26 around it, per size class.
 */
export declare function sphereCraters(opts?: SphereCraterOptions): (x: number, y: number, z: number) => number;
export interface PadOptions {
    /** Pad centre (world coords). */
    x: number;
    z: number;
    /** Radius of the DEAD-FLAT interior (m). */
    radius: number;
    /** Pad surface height (m, absolute). */
    level: number;
    /** Width of the blended skirt outside the flat interior (m) — the cut/fill
     * slope tying the pad into the terrain. Default `radius * 0.5`. */
    blend?: number;
}
/**
 * A construction pad: dead-flat at `level` across the interior, a smooth
 * cut-and-fill skirt tying into the noise terrain beyond — how cities and
 * bases claim ground. No province (pads don't glow); compose several with
 * `composeLandforms` to terrace a settlement up a hillside.
 */
export declare function pad(opts: PadOptions): Bounded<LandformFn>;
export interface GulleyOptions {
    /** The FACE: where the cliff stands and the tunnel mouth sits. */
    x: number;
    z: number;
    /** Direction the gulley runs OUT from the face, in DEGREES (0 = +x,
     * 90 = +z). The tunnel drives the opposite way, into the hill. */
    heading: number;
    /** Floor width (m) — forced flat across this. */
    width: number;
    /** How far the gulley runs out from the face. */
    length: number;
    /** Floor height at the face (m). ABSOLUTE, not a cut: the floor is this
     * height whether the natural ground was a hill or a hollow. */
    floorY: number;
    /** Height of the forced cliff behind the face (m above the floor). This is
     * what the tunnel mouth is cut into, so it's the number that decides
     * whether the mouth has room. */
    cliffHeight?: number;
    /** Distance over which the cliff rises, going INTO the hill (m). Small =
     * near-vertical. */
    faceRun?: number;
    /** Floor grade going outward (m per m) — 0 is flat, positive climbs out. */
    grade?: number;
    /** Fraction of `length` spent fading back to natural terrain (0..1). */
    fade?: number;
    /** Lateral distance over which the forced floor fades to natural (m). */
    wallFade?: number;
    /** Distance PAST the cliff top over which forcing fades back to the natural
     * surface (m). Too small and the crest is a step you fall off. */
    crestFade?: number;
}
/**
 * A GULLEY: a **height-field FORCING FUNCTION** ending in a predictable cliff
 * — the "friendly geometry to mate with" that makes a tunnel mouth tractable.
 *
 * The distinction that matters, and that the first version got wrong: this
 * FORCES the height rather than cutting it. `min(h, floor)` only lowers ground
 * that was already high, so on a hillside you get a channel and in a hollow
 * you get nothing — the entrance is at the mercy of whatever terrain the seed
 * produced, which is precisely the unpredictability we were trying to escape.
 * Here the floor is `floorY` and the cliff is `cliffHeight` **whatever the
 * natural ground was doing**, so a tunnel author knows the geometry their
 * mouth will meet before they place it.
 *
 * The shape, along the axis:
 *
 * ```
 *      into the hill  |  the face  |        the gulley floor        | ambient
 *   ─────────────────╮|            |                                |
 *    natural terrain  ╲  cliffHeight                                 ╱
 *                      ╲___________|________________________________╱
 *                       ↑ faceRun    floorY, grading out over length
 * ```
 *
 * Forcing fades to the natural surface at the sides (`wallFade`) and at the
 * outer end (`fade`), so the channel joins the landscape instead of ending in
 * a second cliff. Everything outside is untouched, exactly.
 */
export declare function gulley(opts: GulleyOptions): Bounded<LandformFn>;
export interface CoverOptions {
    /** Start of the corridor (usually the gulley's face). */
    x: number;
    z: number;
    /** Direction the corridor runs, in DEGREES (0 = +x, 90 = +z) — the way the
     * tunnel drives. Was radians until 0.7.0; see the CHANGELOG. */
    heading: number;
    /** Corridor width (m). */
    width: number;
    /** How far along the heading the cover extends (m). */
    length: number;
    /** The ground is forced to AT LEAST this height over the corridor (m). */
    minHeight: number;
    /** Lateral distance over which the forcing fades out (m). */
    fade?: number;
}
/**
 * COVER — force the ground ABOVE a tunnel to be high enough that the tunnel
 * stays buried.
 *
 * This is the other half of making an entrance predictable, and the half the
 * first gulley missed: shaping the ground in FRONT of the face does nothing
 * about the ground OVER the run. Where the natural terrain dips below the
 * tunnel's roof, the tube surfaces — a glancing blow that opens a hole
 * nobody authored, complete with its own seam and its own tile skirts hanging
 * into the tunnel. That is exactly the pathology the gulley was adopted to
 * escape, reappearing 200m further in.
 *
 * `minHeight` should be the tunnel's ceiling plus a few metres of rock, so
 * the tube meets the surface EXACTLY ONCE — at the face, where the geometry
 * is conditioned for it. Raising ground is visually safe: it reads as the
 * hill the tunnel goes through.
 */
export declare function cover(opts: CoverOptions): Bounded<LandformFn>;
/** Chain landforms left → right (each sees the previous result). */
export declare function composeLandforms(...fns: LandformFn[]): LandformFn;
/** Merge province fields by max — overlapping glows don't sum past 1. */
export declare function mergeProvinces(...fields: ProvinceFn[]): ProvinceFn;
//# sourceMappingURL=landform.d.ts.map