# The tree frog, end to end

Antigravity's rebuild of the tree frog (December 2026), the first creature made with no
Meshy remesh: rough proxy, rig, then our own levels baked from the dense mesh. Run in
order, each step reading the last one's file from a shared work folder:

```sh
B="blender -b --factory-startup -P"
$B inspect_dense.py -- work tree-frog-full.glb   # stand at 0.40 m long, render, make the proxy
$B fit_frog_rig.py -- work                       # measurements only (how the joints were chosen)
$B build_frog_rig.py -- work                     # the 24-joint frog skeleton on the proxy
$B remesh_and_bake_frog.py -- work               # 10k + 3k, baked from the dense mesh
$B skin_and_animate_frog.py -- work              # skin, idle / idle_look / hop / swim, rigged GLBs
$B export_static_lods.py -- work                 # unrigged 10k and 3k
```

It rebuilds the published frog exactly (same deformation numbers and file sizes).

**It is a worked example, not a body plan yet:** `build_frog_rig.py`'s joint positions
were chosen by hand for this mesh from `fit_frog_rig.py`'s measurements, in metres at its
0.40 m length. Another frog needs them measured again, or a frog body plan in `rigkit`
that finds them, as `quadruped_landmarks` does for four-legged animals.

The frog stands 0.40 m long, about ten times a real tree frog: scale it at use, or change
`inspect_dense.py`'s `length` (the joint positions would then need rescaling too).

**Lower polygon counts** (`FROG_QUADS`, default 5000 quads, about 10k triangles; `FROG_TRIS3`,
default 3000, for `remesh_and_bake_frog.py`): make the smaller levels by DECIMATING the clean
10k, not by a coarser voxel. A 5k voxel cut the thin toes and left the toe pads floating as
separate pieces; a 5k or 1.5k decimated from the 10k stays in one piece, looks nearly the same
and deformed as well or better (5k: 0.10 / 0.23 / 0.01% crushed / stretched / folded, against
the 10k's 0.14 / 0.25 / 0.05%). The files barely shrink (10k 1.22 MB, 5k 0.82, 1.5k 0.60): the
textures are most of each file.
