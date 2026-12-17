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
