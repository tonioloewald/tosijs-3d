# Faces of a mesh object whose normal turns against its neighbours' (the deform metric's fold
# test, at rest), with where they are (nearest bone) and how sharp.
import bpy, bmesh, sys
from collections import Counter
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=a[0])
ob = bpy.data.objects[a[1]]
rig = bpy.data.objects['Rig']; W = rig.matrix_world
segs = [(b.name, W @ b.head_local, W @ b.tail_local) for b in rig.data.bones if b.use_deform and '_half' not in b.name]
def nb(p):
    best = None
    for n, h, t in segs:
        d = t - h; f = max(0, min(1, (p - h).dot(d) / max(d.length_squared, 1e-12))); dist = (p - h - d * f).length
        if best is None or dist < best[0]: best = (dist, n)
    return best[1]
bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update()
bad = []
for f in bm.faces:
    ns = [g.normal for e in f.edges for g in e.link_faces if g is not f]
    if not ns: continue
    avg = sum(ns, Vector())
    if avg.length and f.normal.dot(avg.normalized()) < 0.2: bad.append((nb(f.calc_center_median()), round(f.normal.dot(avg.normalized()), 2), [round(x, 3) for x in f.calc_center_median()]))
print('REST FOLDS', len(bad), Counter(b[0] for b in bad).most_common())
for b in bad:
    if 'forearm' in b[0] or 'upper_arm' in b[0] or 'chest' in b[0]: print('  ', b)
