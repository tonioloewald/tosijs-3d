# Pipeline tools

Scripts that run the creature pipeline end to end, taking paths as arguments
(`S` is a working folder; `<name>` a creature, `<v>` a version label). Blender is
`/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python ...`.

| script | does | arguments after `--` |
|---|---|---|
| `dense_import.py` | a Meshy dense mesh at real size (scaled by head height, so a raised tail does not count), paw gaps printed | `dense.glb out.blend ear_height [renders_dir]` |
| `remesh_bake.py` | our own levels with no Meshy remesh: a 10k voxel remesh shrink-wrapped onto the dense surface and smaller symmetric decimates of it (`TRIS_LEVELS`, default 3000; the library tries 5000,1500), each baked from the dense mesh. Thin wing membranes do not survive the voxel (the wyvern's came out holed) | `dense.blend out.blend`; env `TRIS_LEVELS`, `QUADS`, `FINE`, `CAGE`, `RAY`, `ROUGH`, `TEX`, `TEX3` |
| `rig_quadruped_lods.py` | rig, skin, clips, collapse smoothing, each smaller level's weights, whiskers, springs and export for those levels. It rigged the Siberian tiger from its Meshy mesh with the cat's clips (`TAIL_TIP=rearmost WHISKERS=1 RIGKIT_TAIL_ROOT=1.5`) | `lods.blend out_dir name`; env `CLIPS`, `TAIL_SPRING`, `EAR_SPRING`, `WHISKERS`, `TRACK_HIND`, `TRACK_FRONT`, `SMOOTH_CLIPS`, `RIGKIT_TAIL_*`, `TAIL_TIP` (highest, rearmost, lowest: a tail hanging straight down; short: a stub from the rump, for a tail too small to trace or fused to the hind legs, the red deer stag's and the giraffe's), `HIND_TRACE` (how far up a hind leg its trace runs, a share of the ear height, default 0.45; a long-legged animal's hock is higher: the stag and giraffe take 0.65), `EAR_ZMAX` (metres: ears looked for below it, anything above it in front of the neck weighted to the head; antlers, the stag's 1.62). Loose specks under 20 vertices are dropped first (the giant zombie rat's). The v2 cat: `WHISKERS=1 TRACK_HIND=0.95 TRACK_FRONT=0.85 RIGKIT_TAIL_ROOT=1.5` |
| `rig_bird.py` | a bird (birdkit's plan) from one mesh standing with its wings spread: landmarks, skeleton, bone heat, leg controls, idle / walk / flap / glide, export. The raven, red-tailed hawk, herring gull, red-crowned crane and snowy owl (Meshy 10k meshes). The tosi owl fails: its square head is wider than its wings, so its head is taken for the wing tips | `mesh.glb out_dir name height\|length value`; env `STOP=skeleton` (landmarks and skeleton renders only), `CLIPS` |
| `rig_arthro.py` | legs round a body (arthrokit's plan): a spider, beetle, scorpion or crab standing on its legs; idle, walk (alternating legs; sideways for a crab), attack (rears up, claws raised, a sting whipped over), die (legs curled in). The stag beetle, emperor scorpion and red rock crab. Bone heat fails on the tarantula's hairy legs, so it falls back to rigid nearest-bone weights, and its walk still crumples the front legs (#5594) | `mesh.glb out_dir name height\|length value`; env `LEGS` (a side, default 4), `PALPS=1`, `CLAWS=1`, `STING=1`, `SIDEWAYS=1`, `GROUND`, `STOP=skeleton`, `CLIPS` |
| `rebuild_any.py` | mesh → rigged `<name>-controls.blend` (prepare, landmarks, skeleton, skin, leg controls) | see its header |
| `fix_skin.py` | applies `torso_skin` to a controls file | `src.blend dst.blend` |
| `fix_tail.py` | puts a tail chain down the middle of the tail (`tube_centreline`) and weights the tail along it; for a controls file rigged before the fit existed | `src.blend dst.blend [fade] [blend]` |
| `bake_any.py` | bakes clips into `<name>-baked-<v>.blend` and `<name>-rigged-10k-<v>.glb` | `S name v clips` (comma list; `sneak=sneak_cat`, `attack=attack_swipe` name a clip and pick its pose); env `RIGKIT_TAIL_CARRIAGE` (degrees the tail's root is lifted, negative droops), `RIGKIT_TAIL_CURVE` (degrees each later tail bone bends up), `RIGKIT_TAIL_SPREAD` (how many bones share the carriage, tapering 3:2:1, so a big droop is a curve, not a hinge at the rump), `RIGKIT_TAIL_ROOT` (the root's share of the sway, against the tip's 1; the clips use 0.3). The cat: carriage `-60`, curve `10`, spread `4`, root `1.5`; the shepherd: carriage `30` |
| `lods_any.py` | the 3k and full-detail GLBs, weights copied from the 10k at rest; faces a reduction made between feet that stand almost touching are cut first (`unfuse_midline`) | `S name v folder stem height|length value` |
| `levels_from_baked.py` | more levels for a creature already rigged and baked (its 10k decimated, a fresh bake from the dense mesh, the 10k's weights at rest, the same clips): the shepherd's 5k and 1.5k | `baked.blend dense.glb folder stem height\|length value out_dir levels` |
| `render_any.sh` | every clip over a checkered floor, joined into `<name>-clips-<v>.mp4` | `S name v` (shell args) |
| `video_high.py` | the same from a raised, following camera (lying clips); env `HIGH=1 CLIPS=a,b` | `baked.blend outdir` |
| `keys_sheet.py` | stills of key poses, clip frames (`clip:pose_fn:n`) or gait moments (`gait:kind:t1,t2`) | `controls.blend outdir what [views]`; env `DIST` |
| `add_helpers.py` | adds the half-turn helper bones to a controls file (env `SHARE`) | `src.blend dst.blend` |
| `helpercheck.py` | checks each helper turns half as far as its limb after IK | `controls.blend` |
| `fold_probe.py` | the least a gait folds each leg (its hip-to-joint distance over the chain's length), at given crouches | `controls.blend kind c1,c2,...` |
| `weightmap.py` | the mesh coloured by leg weights (red front, blue hind, green shoulder blades) | `controls.blend outdir tag` |
| `validate.ts` | the Khronos glTF validator on a GLB (run with bun from a repo that has `gltf-validator`) | `file.glb` |

`../probe_motion.py` measures a gait's peak acceleration and jerk.
