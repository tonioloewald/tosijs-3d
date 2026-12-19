# Blender tools for rigging creatures

Python scripts, run in Blender, that take a creature mesh with no skeleton (an
AI-generated model, a scan) to a rigged, skinned and animated GLB a game can
use: a skeleton fitted to the body plan, weights, walk, trot, run and other
clips, and lighter levels of detail. Also the experiments in rebuilding the mesh
for rigging that the doc site's
[Notes and methods](https://3d.tosijs.net/notes-and-methods/) describe, with the
scripts that measured them.

Apache 2.0, as the rest of this repository. Written for and tested in Blender 5.2;
everything runs headless:

```sh
blender -b --factory-startup --python <script.py> -- <arguments>
```

## What is here

| path | |
| --- | --- |
| `rigkit.py` | the library: import and weld a mesh, find landmarks, build a four-legged skeleton, skin it (bone heat, torso weights, helper bones, armpit blend), the gaits and poses, baking clips, export |
| `birdkit.py` | the bird plan on rigkit's tools: landmarks from a standing bird with spread wings, a 29-bone skeleton (legs are the four-legged plan's hind legs; wings upper_arm, forearm, hand, finger), wing poses (fold, flap, sweep, wrist), and idle, walk (head held then thrust), flap and glide; `tools/rig_bird.py` runs it |
| `arthrokit.py` | legs round a body: legs found where they touch the ground, clustered round the body by angle, each traced from its tip (the highest point is the knee) and mirrored from whichever side traced it further; body, head, abdomen, a scorpion's tail traced back from the sting, pincers; two-bone leg IK with the pole above the knee; idle, walk, attack, die; rigid nearest-bone weights when bone heat fails; `tools/rig_arthro.py` runs it |
| `floatkit.py` | floaters: a body that bobs and drifts with appendage chains found from their tips (hanging: the lowest points round the axis; radial: the farthest from the centre; arms: the outermost) and traced back to the body; travelling waves, a jellyfish's pulse, attack, die; `tools/rig_floater.py` runs it |
| `fishkit.py` | fish and the swimmers that beat up and down: a spine from the gills to the narrowest point before the tail, the tail fin's two tips (lobes or flukes), pectoral fins traced from their tips, a dorsal fin and a jaw; a travelling wave growing toward the tail, sideways or up and down by the tail fin's shape; `tools/rig_fish.py` runs it |
| `serpentkit.py` | the serpent: a 16-bone chain down the centre line from the skull to the tail tip, the head and jaw at the front; slither, strike, rattle, idle, die; `tools/rig_serpent.py` runs it |
| `probe_motion.py` | a gait's peak acceleration and jerk |
| `tests/test_rigkit.py` | rigkit's tests: `blender -b --factory-startup -P tests/test_rigkit.py -- mesh.glb` (any four-legged GLB; ours use the shepherd, `https://cdn.tosijs.net/tonio/creatures/german-shepherd/german-shepherd-10k.glb`) |
| `tools/` | the pipeline end to end: rebuild, bake, levels of detail, renders; see its README |
| `references/` | body plans (`body-plans.md`), clip specs (`clips.md`), reference-sheet rules (`reference-sheets.md`), and the 60-creature library audit (`creature-audit-2026-12.md`) |
| `frog/` | the tree frog end to end (proxy, rig, our own baked levels, clips): a worked example of the local pipeline; see its README |
| `remesher/` | the skeleton-aware cage and the alternatives we measured against it |
| `experiments/` | the measurements and the helpers the remesher experiments used |

A script that needs `rigkit` finds it in this folder; set `RIGKIT_DIR` to use
another copy. The pipeline's files name the armature `Rig` and the body `Dog`
(whatever the creature).

## The remesher experiments

From a dense mesh to a 3k and a 10k mesh that bend well, each step a script
(see [Mesh reduction for rigging](https://3d.tosijs.net/mesh-reduction-for-rigging/)
for what each does and how it measured):

1. `remesher/cage.py controls.blend dense.glb old10k.glb height out.blend [m]`:
   the cage, from a controls file holding the fitted rig. Environment:
   `SUBDIV=1` adds the 10k level, `SPACE` sets the ring spacing, `EARS=shell`
   (default) makes stiff ears rigid shells.
2. `remesher/bake_cage.py cage.blend old10k.glb height out.glb [tex]`: UVs, the
   dense mesh's colour and normals baked on (`CAGE=Cage3k EARS_OB=Ears3k` for
   the 3k level).
3. `experiments/swap_body.py controls.blend old10k.glb new.glb height out.blend`
   puts the new mesh in the rig; `experiments/reskin.py` skins it from scratch;
   `remesher/bind_rigid.py in.blend out.blend ear.L.1,ear.R.1,head` binds the
   rigid shells; `experiments/add_whiskers.py` adds strands.
4. `tools/bake_any.py S name v clips` bakes the clips into a GLB.
5. `experiments/deform_metric.py file.glb` measures it: the share of the skin's
   area crushed, stretched and folded over every clip.

The alternatives: `experiments/remesh_bake.py` (a voxel remesh and a bake),
`remesher/cut_rings.py` (three planes cut at every joint into an existing mesh)
and `remesher/ring_weights.py` (each joint's weight split across its loops).
`experiments/offset.py` measures where the original surface lies against a
low mesh, and `experiments/rest_folds.py` lists folded faces at rest.

## Springs

Tails and ears swing best on springs over the clips. Mark a chain with a custom
property on its first bone, in Object or Edit mode (`spring` = stiffness 0 to 1,
optional `springDamping`, `springGravity`, `springRadius`, `springJoints`), and
export with custom properties included; tosijs-3d reads it from the node's
`extras`. Or write the springs into a finished GLB with the repository's
`bin/glb-springs.ts`. See [Springs over clips](https://3d.tosijs.net/springs-over-clips/).
