# Puts a rigged creature's tail chain down the middle of its tail and weights the tail along
# it: every joint moves onto rk.tube_centreline (the root onto the line run back), each
# bone keeps its roll's up, and every tail vertex past the root is weighted to the bone it
# lies along, blended across each joint (`blend` of a bone either side); the pelvis and
# whatever else bone heat gave a vertex fade out over the first `fade` of tail.1, so the
# root still blends into the rump. (The cat's chain zigzagged, 65 degrees down then 29 up,
# and the tail's first half read as stiff.)
# usage: Blender -b -P fix_tail.py -- in-controls.blend out-controls.blend [fade] [blend]
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
fade = float(a[2]) if len(a) > 2 else 0.35
blend = float(a[3]) if len(a) > 3 else 0.35
bpy.ops.wm.open_mainfile(filepath=a[0])
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
rk.reset_pose(rig)
W = rig.matrix_world; Wi = W.inverted(); b = rig.data.bones
tails = sorted([x.name for x in b if x.name.startswith('tail.')], key=lambda n: int(n.split('.')[1]))
old = [W @ b[tails[0]].head_local] + [W @ b[n].tail_local for n in tails]
mw = body.matrix_world
co = [mw @ v.co for v in body.data.vertices]
nos = [(mw.to_3x3() @ v.normal).normalized() for v in body.data.vertices]
new = rk.tube_centreline(co, old, len(tails), fix_root=False, normals=nos)
ang = lambda pts: [round(math.degrees(math.asin((q - p).normalized().z)), 1) for p, q in zip(pts, pts[1:])]
print('OLD chain', ang(old), 'length', round(sum((q - p).length for p, q in zip(old, old[1:])), 3))
print('NEW chain', ang(new), 'length', round(sum((q - p).length for p, q in zip(new, new[1:])), 3))
bpy.context.view_layer.objects.active = rig
for o in bpy.context.selected_objects: o.select_set(False)
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones
ups = {n: eb[n].z_axis.copy() for n in tails}
for i, n in enumerate(tails):
    eb[n].head = Wi @ new[i]
    eb[n].tail = Wi @ new[i + 1]
for n in tails: eb[n].align_roll(ups[n])
bpy.ops.object.mode_set(mode='OBJECT')
# weights along the new chain
groups = {n: body.vertex_groups.get(n) or body.vertex_groups.new(name=n) for n in tails}
tail_ids = {g.index for g in groups.values()}
n_b = len(tails)
L = sum((q - p).length for p, q in zip(new, new[1:]))
def seg_r(p, i):
    h, t = new[i], new[i + 1]; d = t - h
    u = (p - h).dot(d) / d.length_squared
    return (p - (h + d * max(0, min(1, u)))).length if 0 <= u <= 1 else None
rs = sorted(r for p in co for i in range(2, n_b - 1) for r in [seg_r(p, i)] if r is not None and r < 0.3 * L)
radius = 1.4 * rs[int(0.9 * (len(rs) - 1))]
print('TAIL radius', round(radius, 4))
moved = 0
def place(p):
    best = None
    for i in range(n_b):
        h, t = new[i], new[i + 1]; d = t - h
        u = (p - h).dot(d) / d.length_squared
        uc = u if (i == 0 and u < 0) or (i == n_b - 1 and u > 1) else max(0, min(1, u))
        r = (p - (h + d * max(0, min(1, uc)))).length
        if best is None or r < best[0]: best = (r, i + uc)
    return best
for v, p in zip(body.data.vertices, co):
    r, s = place(p)
    if s <= 0: continue
    # the tail's own radius here: half a bone either side of the line, generous at the root
    if r > radius * (1 + 0.6 * max(0.0, 1 - s)): continue   # wider at the root, where the tail meets the rump
    named = {body.vertex_groups[g.group].name: g.weight for g in v.groups}
    tw = sum(named.values()) or 1
    if (named.get('pelvis', 0) + sum(named.get(n, 0) for n in tails)) / tw < 0.5: continue   # a thigh, not the tail
    keep = max(0.0, 1 - s / fade)
    others = [(g.group, g.weight) for g in v.groups if g.group not in tail_ids]
    other_total = sum(w for _, w in others)
    tot = other_total + sum(g.weight for g in v.groups if g.group in tail_ids)
    other_share = (other_total / tot if tot else 0) * keep
    w = {}
    k = min(int(math.floor(max(s, 0))), n_b - 1); u = s - k
    w[k] = 1.0
    if u < blend and k > 0:
        x = 0.5 + 0.5 * u / blend; w[k] = x; w[k - 1] = 1 - x
    elif u > 1 - blend and k < n_b - 1:
        x = 0.5 + 0.5 * (1 - u) / blend; w[k] = x; w[k + 1] = 1 - x
    for gi, gw in others:
        g = body.vertex_groups[gi]
        g.add([v.index], (gw / other_total) * other_share if other_total else 0, 'REPLACE')
    for j, n in enumerate(tails):
        groups[n].add([v.index], w.get(j, 0.0) * (1 - other_share), 'REPLACE')
    moved += 1
print('TAIL re-weighted', moved, 'vertices')
bpy.ops.wm.save_as_mainfile(filepath=a[1])
