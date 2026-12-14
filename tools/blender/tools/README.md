# Pipeline tools

Scripts that run the creature pipeline end to end, taking paths as arguments
(`S` is a working folder; `<name>` a creature, `<v>` a version label). Blender is
`/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python ...`.

| script | does | arguments after `--` |
|---|---|---|
| `rebuild_any.py` | mesh → rigged `<name>-controls.blend` (prepare, landmarks, skeleton, skin, leg controls) | see its header |
| `fix_skin.py` | applies `torso_skin` to a controls file | `src.blend dst.blend` |
| `fix_tail.py` | puts a tail chain down the middle of the tail (`tube_centreline`) and weights the tail along it; for a controls file rigged before the fit existed | `src.blend dst.blend [fade] [blend]` |
| `bake_any.py` | bakes clips into `<name>-baked-<v>.blend` and `<name>-rigged-10k-<v>.glb` | `S name v clips` (comma list; `sneak=sneak_cat`, `attack=attack_swipe` name a clip and pick its pose); env `RIGKIT_TAIL_CARRIAGE` (degrees the tail's root is lifted, negative droops), `RIGKIT_TAIL_CURVE` (degrees each later tail bone bends up), `RIGKIT_TAIL_SPREAD` (how many bones share the carriage, tapering 3:2:1, so a big droop is a curve, not a hinge at the rump), `RIGKIT_TAIL_ROOT` (the root's share of the sway, against the tip's 1; the clips use 0.3). The cat: carriage `-60`, curve `10`, spread `4`, root `1.5`; the shepherd: carriage `30` |
| `lods_any.py` | the 3k and full-detail GLBs, weights copied from the 10k at rest; faces a reduction made between feet that stand almost touching are cut first (`unfuse_midline`) | `S name v folder stem height|length value` |
| `render_any.sh` | every clip over a checkered floor, joined into `<name>-clips-<v>.mp4` | `S name v` (shell args) |
| `video_high.py` | the same from a raised, following camera (lying clips); env `HIGH=1 CLIPS=a,b` | `baked.blend outdir` |
| `keys_sheet.py` | stills of key poses, clip frames (`clip:pose_fn:n`) or gait moments (`gait:kind:t1,t2`) | `controls.blend outdir what [views]`; env `DIST` |
| `add_helpers.py` | adds the half-turn helper bones to a controls file (env `SHARE`) | `src.blend dst.blend` |
| `helpercheck.py` | checks each helper turns half as far as its limb after IK | `controls.blend` |
| `fold_probe.py` | the least a gait folds each leg (its hip-to-joint distance over the chain's length), at given crouches | `controls.blend kind c1,c2,...` |
| `weightmap.py` | the mesh coloured by leg weights (red front, blue hind, green shoulder blades) | `controls.blend outdir tag` |
| `validate.ts` | the Khronos glTF validator on a GLB (run with bun from a repo that has `gltf-validator`) | `file.glb` |

`../probe_motion.py` measures a gait's peak acceleration and jerk.
