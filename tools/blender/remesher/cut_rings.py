# cut_rings.py: Tonio's simpler idea. Take a reduced mesh as it is (its UVs and texture
# kept), and cut it with planes normal to the bones at every joint: three loops a joint
# (at the joint and one each side), each cut only through the faces belonging to that
# joint's two bones, near it. Points already close to a plane are moved onto it first, so
# the cut does not leave slivers. Triangles can then fold along the loops at the joints.
# usage: Blender -b -P cut_rings.py -- in-controls.blend out-controls.blend
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy, bmesh
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, dst = a[0], a[1]
DELTA = float(os.environ.get('DELTA', 0.5))     # side loops at DELTA x the limb's radius
SNAP = float(os.environ.get('SNAP', 0.3))       # points within SNAP x the median edge go onto the plane
bpy.ops.wm.open_mainfile(filepath=src)
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
rk.reset_pose(rig)
W = rig.matrix_world; B = rig.data.bones
def head(n): return W @ B[n].head_local
def tail(n): return W @ B[n].tail_local
segs = [(b.name, head(b.name), tail(b.name)) for b in B if b.use_deform and '_half' not in b.name]
def seg_d(p, h, t):
    d = t - h; f = max(0, min(1, (p - h).dot(d) / max(d.length_squared, 1e-12))); return (p - h - d * f).length
def nearest(p): return min(segs, key=lambda s: seg_d(p, s[1], s[2]))[0]
joints = []
for s in 'LR':
    joints += [('upper_arm.' + s, 'forearm.' + s), ('forearm.' + s, 'hand.' + s), ('hand.' + s, 'finger.' + s),
               ('shoulder.' + s, 'upper_arm.' + s),
               ('thigh.' + s, 'shin.' + s), ('shin.' + s, 'foot.' + s), ('foot.' + s, 'toe.' + s)]
joints += [('spine.1', 'spine.2'), ('spine.2', 'spine.3'), ('spine.3', 'chest'), ('chest', 'neck.1'), ('neck.1', 'neck.2'), ('neck.2', 'head')]
tb = rk.tail_bones(rig); joints += list(zip(tb, tb[1:]))
joints = [j for j in joints if j[0] in B and j[1] in B]
bm = bmesh.new(); bm.from_mesh(body.data); bm.transform(body.matrix_world)
el = sorted(e.calc_length() for e in bm.edges); med = el[len(el) // 2]
label = {v: nearest(v.co) for v in bm.verts}
cuts = 0
for b_in, b_out in joints:
    p = head(b_out)
    n = ((head(b_out) - head(b_in)).normalized() + (tail(b_out) - head(b_out)).normalized()).normalized()
    own = {b_in, b_out}
    rads = sorted(seg_d(v.co, head(b_out), tail(b_out)) for v, l in label.items() if l == b_out and v.is_valid)
    r = rads[len(rads) // 2] if rads else 0.02
    R = 2.5 * r
    for d in (-DELTA * r, 0.0, DELTA * r):
        q = p + n * d
        region = [f for f in bm.faces if (f.calc_center_median() - q).length < R and
                  all(label.get(v) in own for v in f.verts)]
        if not region: continue
        vs = {v for f in region for v in f.verts}
        for v in vs:
            off = (v.co - q).dot(n)
            if abs(off) < SNAP * med: v.co = v.co - n * off
        es = {e for f in region for e in f.edges}
        res = bmesh.ops.bisect_plane(bm, geom=list(region) + list(es) + list(vs), plane_co=q, plane_no=n, dist=1e-6)
        for x in res['geom']:
            if isinstance(x, bmesh.types.BMVert) and x not in label: label[x] = b_out if (x.co - p).dot(n) >= 0 else b_in
        cuts += 1
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.transform(body.matrix_world.inverted())
n0 = len(body.data.polygons)
bm.to_mesh(body.data); bm.free(); body.data.update()
print('CUT', cuts, 'planes;', n0, '->', len(body.data.polygons), 'triangles')
bpy.ops.wm.save_as_mainfile(filepath=dst)
