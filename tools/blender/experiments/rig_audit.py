# What a person sees wrong with a rig, checked without a person (Tonio: a hoof left behind
# "seems like something we should be able to check programmatically").
#
# usage: Blender -b -P rig_audit.py -- file.blend|file.glb [clip]
#
#   MIRROR  each vertex off the middle against its mirror twin (the nearest vertex to its
#           reflection): their heaviest bones should be each other's mirror (thigh.L against
#           thigh.R). A twin on another bone, or on another PART (a hoof on the body, a front
#           foot on a hind leg), is one side rigged differently from the other.
#   FEET    each foot on the ground against its own foot bone, seen from above: a mesh made
#           mid-stride with its legs mirrored put the right front foot bone 27 cm from its hoof
#           (the giraffe), and the hoof was dragged into a sheet
#   TOES    the skin well ahead of the ball that stays with the foot instead of bending with the
#           toe bone, left beside right: the dragon's two outer right toes stayed flat while the
#           rest bent down. Solid feet (an elephant's) keep some on both sides, and that is fine
#   ISLES   patches of skin the torso holds in the middle of a leg's: the dragon's outer right hind toe
#           hung on the pelvis and stayed behind, drawn out like a spear, whenever the foot lifted
#           (TOES did not see it: that looks only at skin the foot or its toe bone holds)
#   JOINTS  each wrist and hock against the leg round it: how far to the side of the leg's middle it
#           sits, in half widths, on a level slice through it. The dragon's wrists were at the skin and
#           outside it, traced from one side toe, and every bend at them rolled the foot
#   FLAT    how far each foot tips sideways from rest while it is down, over the clip: a foot takes the
#           shin's lean unless it is held level (rk.level_feet; the dragon walked on the edges of its feet)
#   CROSS   vertices weighted to two limbs at once (a front foot and the other front foot):
#           in a clip they are pulled between the two, the sheet between two hooves. Those at the
#           middle between a pair (a web the remesh fused, the cat's forearms) are counted apart:
#           blended there, the web stretches evenly, and every way of separating the legs looked
#           worse (rk.part_weights tore it down the middle, cutting it left black walls).
#   STRETCH each limb's edges over the clip, against rest: the 99th percentile and the worst
#           (an edge three times its length is a vertex left behind), left beside right; and
#           `joins`, the edges between two parts (a leg's skin meeting the chest's), where the
#           worst tearing was and which the per-part rows leave out (the cat's brisket: 9.7x).
#   GAIT    each foot's travel over the walk (fore-aft and lift) and where its cycle is centred,
#           left beside right: a walk should be the same both sides, half a cycle apart.
#   VOLUME  crumpling, which edge lengths miss (a chest caving in can keep every edge): each
#           triangle's signed tetrahedron to the head of the bone that moves it (divergence
#           theorem, v0.(v1 x v2)/6), summed per bone, against rest over the clip. A patch moving
#           rigidly with its bone keeps its volume; one folding in toward it loses it. The whole
#           mesh's volume too (about the origin: a closed body's true volume). Tonio's idea.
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
    bpy.context.scene.render.fps = 30  # the clips' rate: at Blender's 24 they are resampled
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

# ---- FEET: each foot on the ground (the lowest vertices, by side and front or back) against
# its own foot bone: the tip of the last bone of that leg should be in the hoof
z0 = lo.z; hgt = hi.z - lo.z
ground = [i for i, p in enumerate(co) if p.z < z0 + 0.05 * hgt]
ym = sum(p.y for p in co) / len(co)
ends = {'F': ('finger', 'hand'), 'H': ('toe', 'foot')}
print('FEET each foot on the ground against its own foot bone (seen from above, the hoof\'s middle to the bone, share of the height)')
for leg in ('F', 'H'):
    for side, sx in (('L', 1), ('R', -1)):
        ids = [i for i in ground if co[i].x * sx > 0 and ((co[i].y < ym) == (leg == 'F'))]
        bone = next((f'{b}.{side}' for b in ends[leg] if f'{b}.{side}' in rig.data.bones), None)
        if not ids or not bone:
            continue
        c = sum((co[i] for i in ids), Vector()) / len(ids)
        from mathutils.geometry import intersect_point_line
        h = rig.matrix_world @ rig.data.bones[bone].head_local
        tip = rig.matrix_world @ rig.data.bones[bone].tail_local
        flat = lambda v: Vector((v.x, v.y, 0))
        q, t = intersect_point_line(flat(c), flat(h), flat(tip))
        q = flat(h).lerp(flat(tip), min(1.0, max(0.0, t)))
        d = (flat(c) - q).length
        own = sum(1 for i in ids if top[i] and rk.part_of(top[i]) == f'{leg}.{side}')
        flag = '   <- NOT IN ITS HOOF' if d > 0.04 * hgt else ''
        print(f'   {leg}.{side}: hoof at y {c.y:+.3f}, {bone} tip at y {tip.y:+.3f}: {d:.3f} m ({100 * d / hgt:.1f}%); {100 * own / len(ids):.0f}% of the hoof on its own leg{flag}')

# ---- TOES: every toe bends with the toe bone (rk.toe_skin)
print('TOES skin 0.3 toe lengths ahead of the ball that stays with the foot (left beside right)')
for low, dig in (('hand', 'finger'), ('foot', 'toe')):
    row = []
    for side in 'LR':
        L, D = f'{low}.{side}', f'{dig}.{side}'
        if L not in rig.data.bones or D not in rig.data.bones:
            continue
        ball, tip = (rig.matrix_world @ v for v in (rig.data.bones[D].head_local, rig.data.bones[D].tail_local))
        if ball.y - tip.y < 0.3 * (tip - ball).length:
            continue  # not a toe pointing ahead (a wing's finger, a pterosaur's hand)
        ws = [{body.vertex_groups[g.group].name: g.weight for g in v.groups} for v in body.data.vertices]
        ahead = [i for i, w in enumerate(ws) if w.get(L, 0) + w.get(D, 0) > 0.6 and ball.y - co[i].y > 0.3 * (tip - ball).length]
        left = [i for i in ahead if ws[i].get(D, 0) < ws[i].get(L, 0)]
        row.append((side, len(left), len(ahead)))
    if row:
        share = [n / m if m else 0.0 for _, n, m in row]
        flag = '   <- ONE FOOT\'S TOES LEFT BEHIND' if len(share) == 2 and min(m for _, _, m in row) >= 20 and abs(share[0] - share[1]) > 0.1 else ''
        print(f'   {dig}: ' + ', '.join(f'{side} {n} of {m} vertices' for side, n, m in row) + flag)

# ---- ISLES: skin the torso holds, cut off from the torso's own by a leg's (rk.body_islands)
_at, _twins = {}, {}
for i, p in enumerate(co):
    _twins.setdefault(tuple(round(c, 5) for c in p), []).append(i)
_near = [set() for _ in co]
for e in me.edges:
    _near[e.vertices[0]].add(e.vertices[1])
    _near[e.vertices[1]].add(e.vertices[0])
for same in _twins.values():  # an imported GLB is split along its seams
    for i in same:
        _near[i].update(j for j in same if j != i)
isles = [p for p in rk.body_islands(body, nbr=_near) if any(rk.part_of(n) != 'body' for i in p for _w, n in W[i])]
isles = [(p, sum(sum(w for w, n in W[i] if n in rk.TORSO) for i in p) / len(p)) for p in isles]
isles = [(p, w) for p, w in isles if len(p) >= 3 and w > 0.2]
print('ISLES skin of a limb held by the torso: ' + ('none' if not isles else ''))
for p, w in isles:
    c = sum((co[i] for i in p), Vector()) / len(p)
    print(f'   {len(p)} vertices, {100 * w:.0f}% on the torso, at x {c.x:+.2f} y {c.y:+.2f} z {c.z:+.2f}   <- LEFT BEHIND WHEN THE LIMB MOVES')

# ---- JOINTS: wrists and hocks in the middle of their legs
import bmesh
_bm = bmesh.new()
_bm.from_mesh(me)
bmesh.ops.remove_doubles(_bm, verts=_bm.verts, dist=1e-5)
_wm = bpy.data.meshes.new('welded')
_bm.to_mesh(_wm)
_bm.free()
_wo = bpy.data.objects.new('welded', _wm)
_wo.matrix_world = body.matrix_world
_S = rk.Surface(_wo)
print('JOINTS how far to the side of the middle of its leg each lies, in half widths (1 is at the skin)')
for low in ('hand', 'foot'):
    row = []
    for side in 'LR':
        n = f'{low}.{side}'
        if n not in rig.data.bones:
            continue
        j = rig.matrix_world @ rig.data.bones[n].head_local
        loops = [d for d in rk.slice_loops(_S, j.z) if d['c'].x * j.x > 0]
        if not loops:
            continue
        d = min(loops, key=lambda d: max(d['x0'] - j.x, j.x - d['x1'], 0) + max(d['y0'] - j.y, j.y - d['y1'], 0) + 0.01 * (d['c'] - j).length)
        row.append((side, abs(j.x - (d['x0'] + d['x1']) / 2) / max(1e-6, (d['x1'] - d['x0']) / 2)))
    if row:
        print(f'   {low}: ' + ', '.join(f'{s} {v:.2f}' for s, v in row) + ('   <- AT THE EDGE OF ITS LEG' if max(v for _, v in row) > 0.7 else ''))

# ---- CROSS
# how far from the middle each limb's skin lies, on average: a vertex between a pair at under a
# third of that is in the web between them
spread = {}
for t, p in zip(top, co):
    if t:
        spread.setdefault(rk.part_of(t), []).append(abs(p.x))
spread = {k: sum(v) / len(v) for k, v in spread.items()}
cross, web = {}, {}
for gs, p in zip(W, co):
    parts = {}
    for w, n in gs:
        pt = rk.part_of(n)
        if pt != 'body' and w >= 0.05:
            parts[pt] = parts.get(pt, 0) + w
    if len(parts) > 1:
        k = ' + '.join(sorted(parts))
        kinds = {x.split('.')[0] for x in parts}
        pair = len(parts) == 2 and len(kinds) == 1 and all('.' in x for x in parts)
        if pair and abs(p.x) < sum(spread.get(x, 0) for x in parts) / 6:
            web[k] = web.get(k, 0) + 1
        else:
            cross[k] = cross.get(k, 0) + 1
fmt = lambda d: ', '.join(f'{k}: {n}' for k, n in sorted(d.items(), key=lambda kv: -kv[1])) or 'none'
print('CROSS ' + fmt(cross) + '   (in the web at the middle between a pair, blended: ' + fmt(web) + ')')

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
# a clip's shape keys (a folded wing's correctives) play from the same action, in the key's own slot
_sk = body.data.shape_keys
if _sk:
    _sk.animation_data_create(); _sk.animation_data.action = act
    _slot = next((s for s in getattr(act, 'slots', []) if s.identifier.startswith('KE')), None)
    if _slot is not None:
        _sk.animation_data.action_slot = _slot
f0, f1 = (int(round(x)) for x in act.frame_range)
part = [rk.part_of(t) if t else 'body' for t in top]
edges = [(e.vertices[0], e.vertices[1]) for e in me.edges]
rest = {e: (co[e[0]] - co[e[1]]).length for e in edges}
worst = {}
feet = [n for n in ('hand.L', 'hand.R', 'foot.L', 'foot.R', 'toe.L', 'toe.R') if n in rig.pose.bones]
track = {n: [] for n in feet}
step = max(1, (f1 - f0) // 24)
# VOLUME: each triangle's bone (the most common heaviest bone of its corners)
me.calc_loop_triangles()
tris = []
for t in me.loop_triangles:
    a_, b_, c_ = t.vertices
    bs = [top[a_], top[b_], top[c_]]
    bn = max(set(bs), key=bs.count)
    if bn:
        tris.append((a_, b_, c_, bn))
vol_bones = sorted({t[3] for t in tris})
def tet(p0, p1, p2, h):
    return (p0 - h).dot((p1 - h).cross(p2 - h)) / 6.0
heads0 = {n: rig.matrix_world @ rig.data.bones[n].head_local for n in vol_bones}
vrest, ntri = {}, {}
for a_, b_, c_, bn in tris:
    vrest[bn] = vrest.get(bn, 0.0) + tet(co[a_], co[b_], co[c_], heads0[bn])
    ntri[bn] = ntri.get(bn, 0) + 1
zero = Vector()
# FLAT: each foot's own skin, for its turn from rest
import numpy as np
soles, tips = {}, {}
for low, dig in (('hand', 'finger'), ('foot', 'toe')):
    for side in 'LR':
        ids = [i for i, gs in enumerate(W) if sum(w for w, n in gs if n in (f'{low}.{side}', f'{dig}.{side}')) > 0.8]
        if len(ids) >= 8 and min(co[i].z for i in ids) < lo.z + 0.05 * (hi.z - lo.z):  # a foot that stands
            soles[f'{low}.{side}'] = (ids, np.array([co[i] for i in ids]))
total0 = sum(tet(co[a_], co[b_], co[c_], zero) for a_, b_, c_, _ in tris)
vlow, vhigh, total, lost = {}, {}, [], {}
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
        pt = part[e[0]] if part[e[0]] == part[e[1]] else 'joins'
        worst.setdefault(pt, []).append(s)
    for n in feet:
        track[n].append(rig.matrix_world @ rig.pose.bones[n].tail)
    for n, (ids, P) in soles.items():
        Q = np.array([pc[i] for i in ids])
        if Q[:, 2].min() > lo.z + 0.02 * (hi.z - lo.z):
            continue  # in the air
        u, _s, vt = np.linalg.svd((P - P.mean(0)).T @ (Q - Q.mean(0)))
        R = vt.T @ np.diag([1, 1, np.sign(np.linalg.det(vt.T @ u.T))]) @ u.T
        out = R @ np.array([1.0 if n.endswith('.L') else -1.0, 0, 0])
        tips.setdefault(n, []).append(math.degrees(math.asin(max(-1, min(1, out[2])))))
    heads = {n: rig.matrix_world @ rig.pose.bones[n].head for n in vol_bones}
    vnow = {}
    for a_, b_, c_, bn in tris:
        vnow[bn] = vnow.get(bn, 0.0) + tet(pc[a_], pc[b_], pc[c_], heads[bn])
    for bn, v in vnow.items():
        share = (vrest[bn] - v) / total0
        if bn not in lost or share > lost[bn][0]:
            lost[bn] = (share, f)
        if abs(vrest[bn]) > 1e-12:
            r = v / vrest[bn]
            if bn not in vlow or r < vlow[bn][0]:
                vlow[bn] = (r, f)
            if bn not in vhigh or r > vhigh[bn][0]:
                vhigh[bn] = (r, f)
    total.append(sum(tet(pc[a_], pc[b_], pc[c_], zero) for a_, b_, c_, _ in tris) / total0 if abs(total0) > 1e-12 else 1.0)
print('FLAT how far each foot tips sideways from rest while it is down, degrees (outer edge up +)')
for low in ('hand', 'foot'):
    row = [(n, max(tips[n], key=abs), sorted(tips[n], key=abs)[len(tips[n]) // 2]) for n in (f'{low}.L', f'{low}.R') if n in tips]
    if row:
        flag = '   <- WALKS ON THE EDGE OF ITS FEET' if max(abs(m) for _, _, m in row) > 5 else ''
        print('   ' + ', '.join(f'{n} {m:+.0f} (worst {w:+.0f})' for n, w, m in row) + flag)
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
# where the volume went: the bones whose triangles lost (or gained) the most, as a share of the
# whole body. A bone's own ratio says how badly its patch crumpled; a feather's slab turned inside
# out reads below zero, but holds little of the body
print(f'VOLUME over {act.name}: the whole mesh {100 * min(total):.1f}% to {100 * max(total):.1f}% of rest'
      + ('   <- CRUMPLED (over 10% lost)' if min(total) < 0.90 else '') + '; the bones losing the most (share of the whole, its own patch at that moment):')
groups = {}
for bn, (l, f) in lost.items():
    groups.setdefault(rk.part_of(bn), []).append(l)
for bn in sorted(lost, key=lambda n: -lost[n][0])[:8]:
    l, f = lost[bn]
    if l < 0.002:
        break
    own = vlow[bn][0] if bn in vlow else 1.0
    mark = '   <- CRUMPLED (its patch under 85%)' if own < 0.85 and ntri[bn] >= 30 else ''
    print(f'   {bn:16s} {100 * l:5.1f}% of the whole at frame {f:3d}; its patch down to {100 * own:6.1f}%{mark}')
# approximate: each bone's volume is about its own head, so these do not add up to the whole
print('   by part, roughly (each bone at its worst, added up):', ', '.join(f'{k} {100 * sum(v):.1f}%' for k, v in sorted(groups.items(), key=lambda kv: -sum(kv[1]))[:6]))
if feet:
    print('GAIT foot travel over the clip (fore-aft, lift), left beside right')
    for base in ('hand', 'foot', 'toe'):
        l, r = track.get(base + '.L'), track.get(base + '.R')
        if not l or not r:
            continue
        span = lambda ps, k: max(p[k] for p in ps) - min(p[k] for p in ps)
        fl, fr = span(l, 1), span(r, 1)
        ll, lr = span(l, 2), span(r, 2)
        # where each foot's cycle is centred fore and aft: a stride left in the rest pose shows
        # as the two feet swinging about different places
        mid = lambda ps: (max(p[1] for p in ps) + min(p[1] for p in ps)) / 2
        cl, cr = mid(l), mid(r)
        # spans under a hundredth of the height are no stride at all (a T. rex's arms, held still,
        # read as ASYMMETRIC on a hundredth of a millimetre)
        tiny = 0.01 * hgt
        flag = '   <- ASYMMETRIC' if max(fl, fr) > 1.25 * max(tiny, min(fl, fr)) or max(ll, lr) > 1.35 * max(tiny, min(ll, lr)) or abs(cl - cr) > 0.15 * max(tiny / 0.15, fl, fr) else ''
        print(f'   {base:5s} fore-aft L {fl:.3f} R {fr:.3f}   lift L {ll:.3f} R {lr:.3f}   centred at y L {cl:+.3f} R {cr:+.3f}{flag}')
