"""Fish (a shark, a tuna) and swimmers that beat up and down (a dolphin, a whale):
landmarks, skeleton and swimming clips, on rigkit's tools.

The mesh lies straight, nose to -Y, back up, fins spread. Bones:

    root (no deform)
    └ head (nose back to the gills, pointing forward)
      └ spine.1 … spine.6 (the gills back to the narrowest point before the tail)
          ├ caudal.A, caudal.B (to the tail fin's two tips: upper and lower lobes of a vertical
          │                 fin; left and right flukes of a horizontal one)
          └ (on spine.2) dorsal (to the top of the dorsal fin)
      ├ jaw (hinge under the eye to the chin)
      └ fin.L.1 → fin.L.2 (pectoral fins, traced from their tips; and .R)

Swimming is a wave travelling down the spine, growing toward the tail: sideways (about
the vertical) for a fish, up and down (about the side axis) for a dolphin or whale,
which is decided by the tail fin (taller than wide: vertical).
"""
import math
import bpy
from mathutils import Vector
import rigkit as rk

SPINE = 6


def fish_landmarks(S):
    co = S.co
    lo = Vector((min(p.x for p in co), min(p.y for p in co), min(p.z for p in co)))
    hi = Vector((max(p.x for p in co), max(p.y for p in co), max(p.z for p in co)))
    L = hi.y - lo.y
    W = hi.x - lo.x
    nose = co[S.extreme(1, -1, lambda p: abs(p.x) < 0.05 * W)]
    P = {'nose': Vector((0, nose.y, nose.z))}

    def section(y, slab=0.012):
        pts = [p for p in co if abs(p.y - y) < slab * L]
        if len(pts) < 3:
            return None
        return (min(p.z for p in pts), max(p.z for p in pts), max(abs(p.x) for p in pts))
    # the body's centre line and the narrowest point in the rear third (the peduncle);
    # fins are excluded from the width by taking it near the body's middle height
    ys = [lo.y + L * (0.02 + 0.96 * i / 60) for i in range(61)]
    cen = {}
    for y in ys:
        tb = rk.midline_profile(S, y)
        if tb:
            cen[y] = (tb[0] + tb[1]) / 2, tb[1] - tb[0]
    rear = [y for y in ys if y > lo.y + 0.62 * L and y in cen]
    ped_y = min(rear, key=lambda y: cen[y][1])
    P['peduncle'] = Vector((0, ped_y, cen[ped_y][0]))
    P['gills'] = Vector((0, lo.y + 0.22 * L, cen[min(cen, key=lambda y: abs(y - (lo.y + 0.22 * L)))][0]))
    P['_spine'] = [Vector((0, y, cen[y][0])) for y in sorted(cen) if P['gills'].y <= y <= ped_y]
    # the tail fin: behind the peduncle; vertical if taller than wide
    tail = [p for p in co if p.y > ped_y]
    tz = max(p.z for p in tail) - min(p.z for p in tail)
    tx = max(p.x for p in tail) - min(p.x for p in tail)
    P['_vertical'] = tz > tx
    if P['_vertical']:
        a = max(tail, key=lambda p: p.z + 0.3 * p.y)
        b = min(tail, key=lambda p: p.z - 0.3 * p.y)
        P['caudal.A'], P['caudal.B'] = Vector((0, a.y, a.z)), Vector((0, b.y, b.z))
    else:
        a = max(tail, key=lambda p: p.x)
        P['caudal.A'] = Vector((abs(a.x), a.y, a.z))
        P['caudal.B'] = Vector((-abs(a.x), a.y, a.z))
    # the dorsal fin's tip: the highest point between the gills and the peduncle
    d = S.highest(lambda p: P['gills'].y < p.y < ped_y and abs(p.x) < 0.1 * W)
    P['dorsal'] = co[d].copy()
    P['dorsal'].x = 0
    # pectoral fins: the outermost points ahead of the peduncle, traced back to the body
    for side, sx in (('L', 1), ('R', -1)):
        t = S.extreme(0, sx, lambda p: p.y < lo.y + 0.6 * L)
        line, _ = S.limb(t, stop_growth=2.0, max_len=1.2 * abs(co[t].x))
        cs = [c for c, r in line]
        base = cs[-1] if len(cs) > 2 else co[t].lerp(Vector((0, co[t].y, co[t].z)), 0.8)
        P[f'fin.{side}'] = [base, base.lerp(co[t], 0.5), co[t].copy()]
    # mirror the fins
    a, b = P['fin.L'], P['fin.R']
    avg = [Vector(((abs(p.x) + abs(q.x)) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)) for p, q in zip(a, b)]
    P['fin.L'] = avg
    P['fin.R'] = [Vector((-p.x, p.y, p.z)) for p in avg]
    # the jaw: hinge under the eye, chin at the lower front
    sec = section(P['nose'].y + 0.08 * L)
    low_z = sec[0] if sec else P['nose'].z - 0.05 * L
    P['jaw_hinge'] = Vector((0, P['nose'].y + 0.16 * L, P['gills'].z - 0.1 * (P['gills'].z - low_z)))
    P['chin'] = Vector((0, P['nose'].y + 0.05 * L, low_z + 0.2 * (P['nose'].z - low_z)))
    P['_L'] = L
    return P


def build_fish(P, name='Rig'):
    arm = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones

    def bone(n, h, t, parent=None, connect=False, deform=True):
        b = eb.new(n)
        b.head, b.tail = h, t
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect and (eb[parent].tail - b.head).length < 1e-6
        b.use_deform = deform
        return b
    L = P['_L']
    g = P['gills']
    bone('root', Vector((0, g.y, g.z)), Vector((0, g.y - 0.15 * L, g.z)), deform=False)
    bone('head', g, P['nose'], 'root')
    pts = rk.resample([g] + P['_spine'][1:-1] + [P['peduncle']], SPINE)
    prev = None
    for i in range(SPINE):
        bone(f'spine.{i + 1}', pts[i], pts[i + 1], prev or 'root', connect=prev is not None)
        prev = f'spine.{i + 1}'
    bone('caudal.A', P['peduncle'], P['caudal.A'], prev)
    bone('caudal.B', P['peduncle'], P['caudal.B'], prev)
    sp2 = eb['spine.2']
    bone('dorsal', sp2.head.lerp(sp2.tail, 0.5), P['dorsal'], 'spine.2')
    bone('jaw', P['jaw_hinge'], P['chin'], 'head')
    for s in 'LR':
        f = P[f'fin.{s}']
        bone(f'fin.{s}.1', f[0], f[1], 'head')
        bone(f'fin.{s}.2', f[1], f[2], f'fin.{s}.1', connect=True)
    for b in eb:
        b.select = True
    bpy.ops.armature.calculate_roll(type='GLOBAL_POS_Z')
    bpy.ops.object.mode_set(mode='OBJECT')
    rig['vertical_tail'] = 1 if P['_vertical'] else 0
    return rig


def swim_timing(L, fps=30, fast=False):
    """Tail beats a second by length (a 2.5 m fish about one a second at cruise), and the
    speed it makes (about 0.6 of a body length a beat)."""
    f = 1.0 * math.sqrt(2.5 / max(L, 0.1)) * (2.0 if fast else 1.0)
    frames = max(10, round(fps / f))
    return {'hz': fps / frames, 'frames': frames, 'speed': 0.6 * L * fps / frames * (1.15 if fast else 1.0)}


def _wave(rig, t, amp, cycles=1, recoil=0.25):
    """The body wave: each spine bone turns later and further toward the tail; the head
    recoils a little the other way; the tail fin carries the last bone's phase."""
    pb = rig.pose.bones
    vertical = rig.get('vertical_tail', 1)
    axis = (0, 0, 1) if vertical else (1, 0, 0)
    for i in range(1, SPINE + 1):
        f = i / SPINE
        rk.world_rotation(pb[f'spine.{i}'], axis, amp * (0.15 + 0.85 * f * f) * math.sin(2 * math.pi * (cycles * t - 0.55 * f)), add=True)
    rk.world_rotation(pb['head'], axis, -recoil * amp * math.sin(2 * math.pi * cycles * t), add=True)
    for n in ('caudal.A', 'caudal.B'):
        rk.world_rotation(pb[n], axis, 0.6 * amp * math.sin(2 * math.pi * (cycles * t - 0.7)), add=True)
    return axis


def _fins(rig, t, amp, cycles=1):
    pb = rig.pose.bones
    for s, sg in (('L', 1), ('R', -1)):
        rk.world_rotation(pb[f'fin.{s}.1'], (0, 1, 0), sg * amp * math.sin(2 * math.pi * (cycles * t + 0.25)), add=True)
        rk.world_rotation(pb[f'fin.{s}.2'], (0, 1, 0), sg * 0.5 * amp * math.sin(2 * math.pi * (cycles * t + 0.1)), add=True)


def _whole(rig, rot=None, offset=None):
    """Turn or move the whole fish: the root does not deform, so it is not exported; the two
    bones hanging from it (head and spine.1) meet at the gills and turn together."""
    pb = rig.pose.bones
    for n in ('head', 'spine.1'):
        if rot:
            rk.world_rotation(pb[n], rot[0], rot[1], add=True)
        if offset:
            rk.world_offset(pb[n], offset)


def pose_swim(rig, controls, t, timing=None):
    rk.reset_pose(rig)
    _wave(rig, t, 9)
    _fins(rig, t, 4)


def pose_swim_fast(rig, controls, t, timing=None):
    rk.reset_pose(rig)
    _wave(rig, t, 13, recoil=0.3)
    _fins(rig, t, 2)


def pose_idle(rig, controls, t, timing=None):
    """Hanging in the water: a slow, small wave (two over the loop), fins sculling."""
    rk.reset_pose(rig)
    _wave(rig, t, 3.5, cycles=2, recoil=0.1)
    _fins(rig, t, 7, cycles=2)
    pb = rig.pose.bones
    _whole(rig, offset=(0, 0, 0.004 * rig.dimensions.y * math.sin(2 * math.pi * t)))


def pose_attack(rig, controls, t, timing=None):
    """A lunge: the body bends back to load, snaps straight with a hard tail beat as the
    jaw opens and the head lifts, bites shut, and recovers."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    vertical = rig.get('vertical_tail', 1)
    axis = (0, 0, 1) if vertical else (1, 0, 0)
    load = rk.keys(t, [(0, 0), (0.25, 1), (0.4, -0.6), (0.6, 0.3), (1, 0)])
    for i in range(1, SPINE + 1):
        rk.world_rotation(pb[f'spine.{i}'], axis, 14 * load * (i / SPINE), add=True)
    jaw = rk.keys(t, [(0, 0), (0.3, 0.2), (0.45, 1), (0.6, 0), (1, 0)])
    rk.world_rotation(pb['jaw'], (1, 0, 0), 28 * jaw, add=True)
    rk.world_rotation(pb['head'], (1, 0, 0), 10 * jaw, add=True)
    _whole(rig, offset=(0, -0.12 * rig.dimensions.y * rk.keys(t, [(0, 0), (0.3, 0), (0.5, 1), (1, 0)]), 0))


def pose_die(rig, controls, t, timing=None):
    """Rolls belly up, the wave dying away, and sinks a little."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    u = rk.smooth(min(1.0, t / 0.8))
    _wave(rig, t, 8 * (1 - u), cycles=1.5)
    _whole(rig, rot=((0, 1, 0), 175 * u), offset=(0, 0, -0.15 * rig.dimensions.z * u))
