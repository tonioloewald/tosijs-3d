# Where the original surface lies against a low mesh: for a sample of the original's points,
# the signed distance to the nearest point of the low mesh along its normal (+ = the original
# is OUTSIDE the low mesh, - = inside, i.e. the low mesh rides outside it). Whiskers left out.
# usage: Blender -b -P offset.py -- file.blend low_object high.glb_or_object [old10k height]
import sys, os, random
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=a[0])
low = bpy.data.objects[a[1]]
if a[2] in bpy.data.objects: high = bpy.data.objects[a[2]]
else:
    ref = rk.import_mesh(a[3], 'Ref'); lo, hi = rk.bounds(ref); s = float(a[4]) / (hi.z - lo.z)
    c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)); bpy.data.objects.remove(ref, do_unlink=True)
    high = rk.import_mesh(a[2], 'High')
    for v in high.data.vertices: v.co = (v.co - c) * s
lb = bmesh.new(); lb.from_mesh(low.data); lb.transform(low.matrix_world)
wm = {i for i, m in enumerate(low.data.materials) if m and 'whisker' in m.name.lower()}
bmesh.ops.delete(lb, geom=[f for f in lb.faces if f.material_index in wm], context='FACES')
tree = BVHTree.FromBMesh(lb)
random.seed(1)
vs = high.data.vertices; idx = random.sample(range(len(vs)), min(30000, len(vs)))
ds = []
for i in idx:
    p = high.matrix_world @ vs[i].co
    loc, nrm, _f, d = tree.find_nearest(p)
    if loc is not None: ds.append((p - loc).dot(nrm))
ds.sort(); n = len(ds)
pct = lambda q: ds[int(q * (n - 1))] * 1000
print(f"OFFSET {a[1]}: mean {sum(ds) / n * 1000:+.2f} mm  median {pct(0.5):+.2f}  p10 {pct(0.1):+.2f}  p90 {pct(0.9):+.2f}  inside(original under the mesh) {100 * sum(1 for x in ds if x < 0) / n:.0f}%")
