# What a person sees wrong with a rig, checked without a person (Tonio: a hoof left behind
# "seems like something we should be able to check programmatically").
#
# usage: Blender -b -P rig_audit.py -- file.blend|file.glb [clip]
#
#   MIRROR  each vertex off the middle against its mirror twin (the nearest vertex to its
#           reflection): their heaviest bones should be each other's mirror (thigh.L against
#           thigh.R). A twin on another bone, or on another PART (a hoof on the body, a front
#           foot on a hind leg), is one side rigged differently from the other.
#   CROSS   vertices weighted to two limbs at once (a front foot and the other front foot):
#           in a clip they are pulled between the two, the sheet between two hooves.
#   STRETCH each limb's edges over the clip, against rest: the 99th percentile and the worst
#           (an edge three times its length is a vertex left behind), left beside right.
#   GAIT    each foot's travel over the walk (fore-aft and lift), left beside right: a walk
#           should be the same both sides, half a cycle apart.
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
from mathutils import Vector, kdtree
import rigkit as rk

a = sys.argv[sys.argv.index('--') + 1:]
path = a[0]
clip = a[1] if len(a) > 1 else 'walk'
if path.endswith('.blend'):
    bpy.ops.wm.open_mainfile(filepath=path)
else:
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
body = max(meshes, key=lambda o: len(o.data.vertices))
me = body.data
names = {g.index: g.name for g in body.vertex_groups}
deform = {b.name for b in rig.data.bones if b.use_deform}


def flip(n):
    bits = n.split('.')
    return '.'.join({'L': 'R', 'R': 'L'}.get(b, b) for b in bits)


W = []
for v in me.vertices:
    gs = sorted(((g.weight, names[g.group]) for g in v.groups if g.weight > 0 and names[g.group] in deform), reverse=True)
    W.append(gs)
top = [gs[0][1] if gs else '' for gs in W]
co = [body.matrix_world @ v.co for v in me.vertices]
lo = Vector((min(p.x for p in co), min(p.y for p in co), min(p.z for p in co)))
hi = Vector((max(p.x for p in co), max(p.y for p in co), max(p.z for p in co)))
size = (hi - lo).length
name = os.path.basename(path).rsplit('.', 1)[0]
print(f'AUDIT {name}: {len(co)} vertices, {len(deform)} deforming bones, size {size:.2f} m')

# ---- MIRROR
kd = kdtree.KDTree(len(co))
for i, p in enumerate(co):
    kd.insert(p, i)
kd.balance()
tol = 0.02 * size
off = 0.01 * size
twins = bad_bone = bad_part = 0
by = {}
for i, p in enumerate(co):
    if p.x < off or not top[i]:
        continue
    q, j, d = kd.find(Vector((-p.x, p.y, p.z)))
    if d > tol or not top[j]:
        continue
    twins += 1
    want = flip(top[i])
    if top[j] == want:
        continue
    bad_bone += 1
    pa, pb = rk.part_of(want), rk.part_of(top[j])
    if pa != pb:
        bad_part += 1
        k = f'{top[i]} -> twin on {top[j]}'
        by[k] = by.get(k, 0) + 1
print(f'MIRROR {twins} twins; {bad_bone} on another bone ({100 * bad_bone / max(1, twins):.1f}%), {bad_part} on another PART ({100 * bad_part / max(1, twins):.1f}%)')
for k, n in sorted(by.items(), key=lambda kv: -kv[1])[:8]:
    print(f'   {n:5d}  {k}')

# ---- CROSS
cross = {}
for gs in W:
    parts = {}
    for w, n in gs:
        p = rk.part_of(n)
        if p != 'body' and w >= 0.05:
            parts[p] = parts.get(p, 0) + w
    if len(parts) > 1:
        k = ' + '.join(sorted(parts))
        cross[k] = cross.get(k, 0) + 1
print('CROSS ' + (', '.join(f'{k}: {n}' for k, n in sorted(cross.items(), key=lambda kv: -kv[1])) or 'none'))

# ---- STRETCH and GAIT over the clip
if rig.animation_data is None:
    rig.animation_data_create()
for tr in rig.animation_data.nla_tracks:
    tr.mute = True
act = bpy.data.actions.get(clip) or next((x for x in bpy.data.actions if x.name.split('|')[0] == clip or x.name.startswith(clip)), None)
if act is None:
    print('NO CLIP', clip, [x.name for x in bpy.data.actions][:20])
    sys.exit(0)
rig.animation_data.action = act
f0, f1 = (int(round(x)) for x in act.frame_range)
part = [rk.part_of(t) if t else 'body' for t in top]
edges = [(e.vertices[0], e.vertices[1]) for e in me.edges if part[e.vertices[0]] == part[e.vertices[1]]]
rest = {e: (co[e[0]] - co[e[1]]).length for e in edges}
worst = {}
feet = [n for n in ('hand.L', 'hand.R', 'foot.L', 'foot.R', 'toe.L', 'toe.R') if n in rig.pose.bones]
track = {n: [] for n in feet}
step = max(1, (f1 - f0) // 24)
for f in range(f0, f1 + 1, step):
    bpy.context.scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg).data.vertices
    pc = [body.matrix_world @ v.co for v in ev]
    for e in edges:
        r = rest[e]
        if r < 1e-6:
            continue
        s = (pc[e[0]] - pc[e[1]]).length / r
        pt = part[e[0]]
        worst.setdefault(pt, []).append(s)
    for n in feet:
        track[n].append(rig.matrix_world @ rig.pose.bones[n].tail)
print(f'STRETCH over {act.name} ({f1 - f0} frames): per part, edge length against rest, p99 / worst')
rows = {}
for pt, ss in worst.items():
    ss.sort()
    rows[pt] = (ss[int(0.99 * (len(ss) - 1))], ss[-1])
for pt in sorted(rows):
    tw = flip(pt) if pt != flip(pt) else None
    mark = ''
    if tw and tw in rows:
        r0, r1 = rows[pt][1], rows[tw][1]
        if max(r0, r1) > 2 and max(r0, r1) > 1.5 * min(r0, r1):
            mark = f'   <- {max(r0, r1) / min(r0, r1):.1f}x its other side'
    if rows[pt][1] > 3:
        mark += '   <- LEFT BEHIND (an edge over 3x)'
    print(f'   {pt:6s} {rows[pt][0]:5.2f} / {rows[pt][1]:5.2f}{mark}')
if feet:
    print('GAIT foot travel over the clip (fore-aft, lift), left beside right')
    for base in ('hand', 'foot', 'toe'):
        l, r = track.get(base + '.L'), track.get(base + '.R')
        if not l or not r:
            continue
        span = lambda ps, k: max(p[k] for p in ps) - min(p[k] for p in ps)
        fl, fr = span(l, 1), span(r, 1)
        ll, lr = span(l, 2), span(r, 2)
        flag = '   <- ASYMMETRIC' if max(fl, fr) > 1.25 * max(1e-6, min(fl, fr)) or max(ll, lr) > 1.35 * max(1e-6, min(ll, lr)) else ''
        print(f'   {base:5s} fore-aft L {fl:.3f} R {fr:.3f}   lift L {ll:.3f} R {lr:.3f}{flag}')
