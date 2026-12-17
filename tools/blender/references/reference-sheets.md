# Reference sheets for image-to-3D and rigging

Prompting conventions and pre-Meshy visual audit rules for generating character
and creature turnaround sheets (Nano Banana / Gemini) that reconstruct cleanly
into riggable meshes.

The goal is to prevent downstream rigging failures *before* spending Meshy
credits or baking weights: a fused limb, touching paws, or a view that disagrees
with the others costs hours to fix in Blender and seconds to fix on the sheet.

## Standard header prompt

Prepend this to every subject brief, adapting the layout clause to the subject's
aspect ratio:

> Clean orthographic character turnaround reference sheet in **manga
> illustration style** with clean readable forms, flattish cel/illustrated
> shading, and soft even diffuse lighting (no harsh directional shadows, no wet
> specular glare patches, no ground plane, no floor or cast shadows, no props)
> on a solid uniform `#E6E6E6` background. Generous empty margin around every
> limb, wing, tail, and digit so nothing approaches the image edge or another
> view. Label each view neatly underneath (`FRONT`, `SIDE`, `BACK`, `TOP` — or
> `TOP`, `SIDE`, `UNDERSIDE` + head `FRONT` for serpents/fish). **All views must
> depict the exact same frozen, symmetric rigging bind pose** with clear empty
> background separation between every limb segment and the torso (feet/paws
> apart, arms clear of torso, tail arched clear of thighs, digits spread and
> uncurled).

### Layout by body silhouette (do not force 2×2)

Pick the layout that maximizes usable pixel coverage without shrinking the
subject into thin strips or forcing it to curl up:

| Silhouette | Layout | Pose notes |
| --- | --- | --- |
| Tall (bipeds, walkers) | Side-by-side vertical columns (`FRONT`, `SIDE`, `BACK`, optional `TOP`) | Neutral symmetric A-pose; arms clear of torso, legs slightly apart, hands empty, hair clear of shoulders/arms |
| Long (snakes, crocodiles, fish, eels) | Stacked full-width horizontal strips (`TOP`, `SIDE`, `UNDERSIDE` + head `FRONT` inset) | Straight or very gentle open curve—never coiled over itself |
| Compact / wide (frogs, quadrupeds, crabs, winged creatures) | 2×2 grid (`FRONT`, `SIDE`, `BACK`, `TOP`) | Quadrupeds standing symmetrically with paws clearly separated and tail clear of thighs; frogs/amphibians in a floating semi-extended splayed bind pose (never crouched with thighs folded against flanks); wings open and clear of panel edges |

### Why manga style

Manga character-reference style aligns with tosijs-3d's *"behavioural richness,
not photorealism"* north star: clean silhouettes and flattish illustrated
shading neither fight dynamic scene shadows (`b3dSun` / `b3dSkybox`) nor look
flat or muddy under modest real-time lighting (Quest / WebGL).

## Automated visual audit (before human sign-off / Meshy)

Run a multimodal check on every generated sheet before presenting it for human
approval or submitting to Meshy:

1. **Outlier view check:** Do all views agree on limb angles, hip/shoulder
   elevation, tail carriage, and silhouette? **If 3 views agree and 1 diverges,
   identify the single outlier and run a targeted edit fixing only that view**
   rather than conforming the consistent views to it (or regenerating from
   scratch).
2. **Fusion & clearance check:** Any limb pressed against the torso/flank
   (classic crouched-frog failure), adjacent limbs touching, tail pressed
   against a thigh, or left/right feet nearly touching across the midline
   (causes webbing on LOD reduction)?
3. **Framing & pixel coverage check:** Any wingtip, ear, tail tip, or toe
   clipped or within ~5% of the edge or a neighboring view? Does the layout fit
   the subject's aspect ratio cleanly?
4. **Anatomy & count consistency:** Same finger/toe, wing, horn, limb, and major
   marking counts across every view?
5. **Albedo hygiene:** Free of cast floor shadows, ground planes, props, and
   strong directional glare that would bake into the albedo texture?

## Downstream pipeline (local rig-aware remesh)

Once the human approves the sheet:

1. Submit the **single turnaround sheet** to Meshy's image-to-3D API with
   remesh off (`none`) to obtain the dense textured mesh (`<slug>-full.glb`).
   Only when the local levels below are made in the same pass: the library
   shows a subject through its 10k or 3k (full meshes are 30–80 MB, over the
   CDN's 25 MB limit), and in December 11 creatures and 3 bipeds generated with
   `none` sat showing only their sheets until Meshy's remeshes were bought.
   A single coherent sheet avoids the multi-image epipolar hallucinations caused
   by tiny proportion/angle mismatches across separate crops.
2. **Fast naive local proxy:** Run a quick headless Blender voxel/decimate
   remesh (~8–15k, no UVs, no bake) purely as a clean watertight surface for
   landmarking and skeleton fitting.
3. **Fit the rig** (`rigkit.py`) on the proxy.
4. **Rig-aware final remesh + direct dense bake:** Build the target LODs
   (10k voxel/remesh, 3k skeleton-aware cage, rigid shells for stiff ears/parts)
   and bake albedo + normal maps directly from Meshy's untouched dense GLB (zero
   Meshy remesh credits, zero double-bake loss).
5. **Skin, animate, mark springs, validate** (`deform_metric.py`, `validate.ts`,
   visual strip renders).

**What is implemented** (`tools/`, each taking its paths as arguments):
`dense_import.py` (the dense mesh at real size, paw gaps printed),
`remesh_bake.py` (10k voxel remesh shrink-wrapped onto the dense surface, 3k
symmetric decimate of it, both baked from the dense mesh), and
`rig_quadruped_lods.py` (landmarks with the stocky-body and raised-tail fixes,
skin, clips, weights smoothed where the gaits collapse the skin, the 3k's
weights copied at rest, whiskers, springs as bone properties, export). That
order remeshes first and rigs the 10k; the rig-aware remesh of step 4 (the
skeleton-aware cage in `remesher/`) is still the experiment, not the path.

## Empirical validation (Dec 2026)

Two end-to-end runs validated this workflow (zero Meshy remesh credits; local
Stage 1 proxy → rig → local 10k/3k remesh + Cycles dense bake):

1. **Tree Frog v2** (promoted to `static-assets/assets/tonio/creatures/tree-frog/`,
   v1 archived under `archive/v1-crouched/`, Meshy task
   `01a280cd-2baa-752b-8f59-7c1ebc9174a3`):
   - Replacing the crouched sheet with a floating semi-extended splayed bind
     pose eliminated flank/thigh fusion on the first try.
   - Local 10k voxel quad remesh + 3k symmetric decimate (both baked directly
     from the 1.04M dense GLB) shrank static GLBs from 8.6 MB / 7.9 MB to
     0.69 MB / 0.27 MB (rigged 4-clip GLBs: 1.22 MB / 0.70 MB, 24 joints,
     `gltf-validator` 0 errors).
   - `deform_metric.py` across `idle`, `idle_look`, `hop`, `swim`: **0.171%
     crushed / 0.249% stretched / 0.047% folded** at 10k (0.139% / 0.206% /
     0.025% at 3k).

2. **British Shorthair Cat v2 A/B test** (staged for review in
   `static-assets/assets/tonio/creatures/british-shorthair-cat/_meshy-v2/`,
   Meshy task `01a282c4-9c04-71db-851a-bb18950ecec2`, rigged comparison GLBs &
   renders in `_meshy-v2/ab-review/`):
   - Whiskerless smooth cheeks, shoulder-width paw clearance, and a centered
     upward-arched tail (`x = 0`) were tested head-to-head against the published
     v1 cat across the **exact same 9 clips** (`walk`, `trot`, `run`,
     `sneak=sneak_cat`, `idle`, `idle_look`, `attack=attack_swipe`, `take_hit`,
     `die`):
     - **10k:** crushed `2.198% → 1.402%` (-36%), stretched `1.583% → 1.034%`
       (-35%), folded `0.165% → 0.139%` (-16%).
     - **3k:** crushed `2.347% → 1.462%` (-38%), stretched `1.547% → 0.951%`
       (-39%), folded `0.288% → 0.160%` (-44%), `unfuse_midline` cut **0 faces**
       (down from 8).
   - **Note on `SIDE` strict orthographics:** Meshy reconciled staggered far
     legs in `SIDE` cleanly against symmetric `FRONT`/`BACK`/`TOP` (front paws
     0.0 mm Y asymmetry, hind paws 0.7 mm), so strict single-silhouette leg
     occlusion in `SIDE` is not required when the other three views are
     symmetric.
   - **Note on local baking & 3k LOD:** Keep Cycles `cage_extrusion` tight
     (~`0.005–0.006 * L`) so narrow inner-thigh/toe gaps do not ray-hit across
     opposite surfaces; triangulate quads before glTF export so exact tangents
     are emitted; for 3k LODs, X-symmetric Collapse Decimate + fresh 512px
     dense bake avoids UV seam distortion across eyes/toes.
   - **Two `rigkit.py` `quadruped_landmarks` bugs exposed by v2 cat:**
     1. `S.limb(tip, max_len=0.8 * hi.z)` uses full mesh `hi.z` (inflated by an
        upright tail) and lets short thick cat legs trace straight into the
        mid-belly, collapsing `elbow`/`stifle`/`chest`/`pelvis` near `y ≈ 0`.
     2. `tail_tip = S.extreme(1, 1, ...)` grabs the rearmost outer bend of an
        upward J-tail instead of the actual tip (`max z` behind the rump),
        creating a 150° hairpin turn.
     Both workarounds are demonstrated in `_meshy-v2/ab-review/run_cat_ab_clean.py`.

3. **Cat v2, fixed for promotion** (Claude, same day; rebuilt end to end with the
   scripts above, which reproduce the A/B numbers exactly). Caveat on the A/B: part
   of v1's figure is its 60° tail droop, which v2's raised tail does not need.
   - A crumple between the hind legs in the walk (B's 10k, both sides in turn):
     skin at the groin midline weighted to both thighs, sheared flat when the
     legs scissor. Not a collision (self-intersection counts and painted faces
     ruled that out) and not the bake (it shows untextured). Five weight fixes
     were tried; moving each leg's weight to its own side, handing it to the
     torso, and a midline band did not remove it; `rigkit.smooth_collapses`
     (Blender's weight smooth where the walk, trot and run crush faces, after
     baking, before the 3k copies the weights) did best, with a wider hind
     track (`TRACK_HIND=0.95`; the walk sets the hind feet at 60% of their width,
     too narrow for a plump body). Walk collapse 231 → 88 vertices; a faint patch
     remains in one frame.
   - Whiskers added after the remesh and bake (`experiments/add_whiskers.py`,
     now sized from the head so a raised tail does not stretch them).
   - Tail spring 0.97 / 0.97 (0.9 / 0.93 read as floppy on v1; on v2, 0.95 / 0.95 was a
     little springy at the tip and stiffness, not damping, calmed it: tip lag 25° → 18–20° at worst).
   - **10k: 1.318% crushed / 0.898% stretched / 0.091% folded; 3k: 1.368% /
     0.862% / 0.125%** (v1: 2.198 / 1.583 / 0.165 and 2.347 / 1.547 / 0.288).
