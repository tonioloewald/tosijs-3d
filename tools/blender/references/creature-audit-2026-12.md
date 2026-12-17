# Creature library audit (60 subjects, Dec 2026)

Visual audit of all 60 reference sheets and existing Meshy meshes in
`static-assets/assets/tonio/creatures/` against the rigging & reconstruction
criteria in `reference-sheets.md`.

**Summary counts:** 60 creatures total — 4 rigged (`german-shepherd`,
`british-shorthair-cat` [v2 staged in `_meshy-v2/ab-review/`], `tree-frog`
[v2 promoted], `snowpup`), 48 unrigged with Meshy meshes, 8 with sheets only
(`NO-MESH`).

---

## 1. Fix / redo before rigging or spending Meshy credits (high impact)

### Existing meshes that should be regenerated with a cleaner sheet

| Creature | Plan | Problem observed | Fix |
| --- | --- | --- | --- |
| `naga` | serpent with a person | **Meshy truncated the tail** into a short stubby fish-tail because `FRONT`/`BACK` showed a short vertical base while `SIDE`/`TOP` showed a long trailing serpent body. | Split build (Meshy upper body + procedural serpent tail, matching `guardian-naga` plan on `#5092`) or keep a single consistent straight serpent pose. |
| `sphinx` | four-legged (winged) | **Wings hang straight down hugging the flanks** in `FRONT`/`BACK`, so Meshy fused wing tips against the shoulders/body; front paws are nearly touching; tail wraps asymmetrically around one hind leg. | Spread-wing T-pose, shoulder-width paw clearance, centered tail (`x = 0`). |
| `brown-rat` | four-legged | Drawn whiskers turned into spiky cheek tufts on the Meshy mesh (same as v1 cat); short tucked legs with almost no belly clearance. | Whiskerless cheeks, slightly raised symmetric stance with paw clearance, straight centered tail. |
| `siberian-tiger` | four-legged | Same v1 cat pattern: drawn whiskers, close front paws, asymmetric tail curving sideways in `FRONT`/`BACK` vs straight in `TOP`. | Regenerate whiskerless with shoulder-width paw gap and centered tail *if* rigging a second feline; lower priority than new body plans. |
| `mounted-knight`, `mounted-cowboy` | rider | Rider, horse, saddle (and lance/shield) are fused into one mesh. | Per `body-plans.md`, rig riders as two separate assets: a biped seated on `saddled-horse`'s saddle socket rather than un-fusing a combined mesh. |

### Ungenerated (`NO-MESH`) sheets to fix *before* spending Meshy credits

| Creature | Plan | Problem observed | Fix before Meshy |
| --- | --- | --- | --- |
| `saltwater-crocodile` | four-legged (sprawling) | Belly nearly flat on ground with limbs tucked tightly against flanks (same fusion trap as v1 frog). | Raise torso into a clear high-walk / sprawling bind pose with elbow/knee daylight; stacked horizontal strips if needed for tail resolution. |
| `giant-rat` | four-legged | Tail curls asymmetrically forward into the right paw; drawn whiskers; paws nearly touching; `BACK` hunched tall vs low `SIDE`. | Whiskerless cheeks, symmetric wide stance, straight centered tail. |
| `flamingo` | bird | Ultra-thin legs nearly touching across midline; `SIDE` shows folded wings while `FRONT`/`BACK`/`TOP` spread them. | Widen leg spacing cleanly; align `SIDE` wings (or drop `SIDE` before Meshy). |
| `canada-goose` | bird | Legs close together across midline; `SIDE` wing angle disagrees slightly with spread `FRONT`/`BACK`/`TOP`. | Widen leg gap slightly so 3k reduction doesn't web the legs. |
| `guardian-naga` | serpent with a person | Tightly coiled closed loop around itself — impossible to uncoil/rig from a single mesh. | Keep `#5344` plan: generate upper humanoid only, attach procedural tail. |
| `rhinoceros` | four-legged | Mostly solid! Only minor caution: narrow gap between front legs and tiny tail tucked tight against rump. | Quick check on front-leg clearance; otherwise safe to generate. |
| `jellyfish`, `tosi-owl-logo` | floater / bird | Intentionally not generated per `#5344` (`sea-nettle-jellyfish` and `tosi-owl` already cover them). | Skip. |

---

## 2. Moderate rigging watch-outs (existing meshes usable — handle locally)

- **Thick/short-legged quadrupeds (`brown-bear`, `indian-elephant`, `giant-zombie-rat`):**
  Will trigger the `rigkit.py` short-leg belly-trace bug (`#5466`) until fixed.
  On `indian-elephant`, guard bone heat so the hanging trunk doesn't bleed onto
  the inner front legs.
- **Slender-legged quadrupeds (`giraffe`, `red-deer-stag`, `saddled-horse`):**
  Clean Meshy meshes; verify midline leg separation at 3k (`unfuse_midline`)
  and use fine enough voxel size on antlers/hooves so thin tines don't pinch.
- **Spread-wing birds with meshes (`raven`, `red-tailed-hawk`, `herring-gull`,
  `red-crowned-crane`, `snowy-owl`):** Meshy reconciled the spread wings cleanly
  despite folded `SIDE` views! **Do not use a coarse voxel remesh** on thin
  feather tips or crane/gull legs — use fine voxel or symmetric decimate + dense
  bake.
- **Thin membranes & tendrils (`brown-bat`, `pteranodon`, `dragon-four-legged`,
  `wyvern`, `manticore`, `pegasus`, `ghost`, `sea-nettle-jellyfish`):** Wing
  membranes, tattered cloth, and tentacles will puncture or fuse under coarse
  voxelization. Use decimate from dense (or fine voxel + targeted decimate) with
  tight Cycles `cage_extrusion` (`~0.005 * L`) so opposite wing faces don't
  cross-bake.
- **Multi-appendage / hair checks before rigging:**
  - `hydra`: verify the 7 necks aren't fused at the base in the dense GLB.
  - `beholder`: verify curled eyestalks aren't fused to each other before adding
    spring chains.
  - `mermaid`: long hair drapes slightly over the chest/shoulders (unlike
    `triton`, whose hair hangs cleanly behind).

---

## 3. Ready to rig as-is (excellent sheets & Meshy meshes — do NOT regenerate)

These 25 subjects have clean, well-separated, symmetric Meshy meshes ready for
the local proxy → rig → local 10k/3k dense-bake pipeline with zero extra Meshy
credits:

- **Serpent (1):** `rattlesnake` (textbook straight stacked horizontal layout)
- **Fish & marine (4):** `bottlenose-dolphin`, `humpback-whale`,
  `great-white-shark`, `bluefin-tuna`
- **Octopus & arthropods (5):** `octopus` (8 cleanly splayed arms),
  `tarantula`, `stag-beetle`, `emperor-scorpion`, `red-rock-crab`
- **Sprawling & dinosaurs (4):** `komodo-dragon` (clean raised stance),
  `velociraptor`, `t-rex`, `brachiosaurus`
- **Winged & fantasy (8):** `brown-bat`, `pteranodon`, `pegasus`,
  `dragon-four-legged`, `wyvern`, `manticore`, `centaur`, `triton`
- **Apes (3):** `gorilla`, `spider-monkey`, `tree-sloth`

---

## Cross-cutting win for the whole library

Most of the 48 unrigged creatures currently ship Meshy's 10k/3k remeshes
(7–10 MB each with 2048 PNG textures and uneven triangles — `#5330`). Re-baking
their existing `-full.glb` meshes locally (even before rigging) will shrink CDN
payloads ~8–10× and give clean quad/decimated topology with zero Meshy credits.
