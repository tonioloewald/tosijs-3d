"""Legs round a body (spider, beetle, scorpion, crab): landmarks, skeleton, leg controls
and clips, on rigkit's tools.

The mesh stands on its legs, nose to -Y, up +Z. The legs are found where they touch the
ground, clustered round the body by angle (`n` a side: 4 for a spider, scorpion or crab,
3 for an insect; a tarantula's palps count as a fifth, `palps`: from the ground if they reach it,
else the front-most limb no leg runs through),
and each is traced from its tip back to the body by rings (rigkit.Surface.limb): the
highest point of the trace is the knee, where the trace meets the body the hip.

Bones:

    root (no deform, on the ground)
    └ body (the thorax, across the hips)
      ├ head (to the front-most point: fangs, mandibles)
      ├ abdomen.1 → abdomen.2 (to the rearmost point)  [or, with a sting, the tail chain]
      │   └ tail.1 … tail.6 (a scorpion's tail, to the sting)
      ├ leg.<i>.L.coxa → .femur → .tibia → .tarsus  (and .R; i from 1 at the front)
      └ claw.L.1 → claw.L.2 → claw.L.3              (crab and scorpion pincers, and .R)

Each leg's femur and tibia reach the ankle by two-bone IK with a pole above the knee;
the tarsus points at the tip. A walk alternates the legs (a tripod for six, alternating
fours for eight): each tip planted then lifted and set down ahead.
"""
import math
import bpy
from mathutils import Vector
import rigkit as rk


def _centre(S):
    co = S.co
    width = max(p.x for p in co) - min(p.x for p in co)
    mid = sorted(p.y for p in co if abs(p.x) < 0.12 * width)
    return Vector((0, mid[len(mid) // 2], 0)), width


def ground_tips(S, n, palps=False, ground_share=0.05, extra=0):
    """The leg tips touching the ground, n a side (plus the palps if they touch), front
    first: {('L', i): vertex index}. Clusters ground vertices round the body by angle in
    the top view, splitting at the biggest gaps."""
    co = S.co
    lo_z = min(p.z for p in co)
    H = max(p.z for p in co) - lo_z
    C, width = _centre(S)
    reach = max((Vector((p.x, p.y - C.y, 0))).length for p in co)
    want = n + (1 if palps else 0) + extra
    tips = {}
    for side, sx in (('L', 1), ('R', -1)):
        g = [(math.degrees(math.atan2(co[i].y - C.y, co[i].x * sx)), i) for i, p in enumerate(co)
             if p.z < lo_z + ground_share * H and p.x * sx > 0
             and Vector((p.x, p.y - C.y, 0)).length > 0.3 * reach]
        g.sort()
        if len(g) < want:
            raise RuntimeError(f'only {len(g)} ground vertices on side {side}')
        want = min(want, len(g))
        gaps = sorted(range(1, len(g)), key=lambda k: g[k][0] - g[k - 1][0], reverse=True)[:want - 1]
        cuts = [0] + sorted(gaps) + [len(g)]
        clusters = [g[a:b] for a, b in zip(cuts, cuts[1:])]
        # angle -90 is straight ahead (-y); front first
        for k, cl in enumerate(clusters):
            far = max(cl, key=lambda e: Vector((co[e[1]].x, co[e[1]].y - C.y, 0)).length)
            tips[(side, k)] = far[1]
    return tips, C, H


def trace_leg(S, tip, C, info=None):
    """A leg's points from its tip: (tip, ankle, knee, hip) by the trace's rings. `info`, a
    dict, gets the trace's centres ('line') and its median ring radius ('radius')."""
    reach = Vector((S.co[tip].x, S.co[tip].y - C.y, 0)).length
    line, _ = S.limb(tip, stop_growth=1.8, max_len=1.3 * reach)
    if len(line) < 8:
        # a foot's claws and segments widen the rings and stop the trace at the foot
        loose, _ = S.limb(tip, stop_growth=2.6, max_len=1.3 * reach)
        line = loose if len(loose) > len(line) else line
    cs = [c for c, r in line]
    if len(cs) < 5:
        raise RuntimeError('leg trace too short')
    if info is not None:
        rs = sorted(r for c, r in line)
        info['line'], info['radius'] = [S.co[tip].copy()] + cs, rs[len(rs) // 2]
    hip_i = len(cs) - 1
    knee_i = max(range(1, hip_i), key=lambda i: cs[i].z)
    if knee_i > 0.85 * hip_i or knee_i < 0.2 * hip_i:
        knee_i = round(0.55 * hip_i)
    ankle = rk.along(cs[:knee_i + 1], 0.45)
    return S.co[tip].copy(), ankle, cs[knee_i], cs[hip_i]


def _off_line(p, line):
    """How far a point is from a polyline."""
    from mathutils.geometry import intersect_point_line
    best = None
    for a, b in zip(line, line[1:]):
        q, f = intersect_point_line(p, a, b)
        d = (p - a.lerp(b, max(0.0, min(1.0, f)))).length
        best = d if best is None or d < best else best
    return best if best is not None else (p - line[0]).length


def free_tip(S, lines, radius, side, width, before_y):
    """The front-most point on one side that no traced leg runs through: a tarantula's
    palps, which reach forward beside the head and stop short of the ground. Points within
    three leg radii of a leg's trace belong to that leg; the head's middle (fangs,
    mandibles) is left out."""
    sx = 1 if side == 'L' else -1
    best = None
    for i, p in enumerate(S.co):
        if p.x * sx < 0.08 * width or p.y > before_y:
            continue
        if best is not None and p.y >= S.co[best].y:
            continue
        if all(_off_line(p, ln) > 3 * radius for ln in lines):
            best = i
    return best


def arthro_landmarks(S, n=4, palps=False, claws=False, sting=False, ground=0.05):
    co = S.co
    # two clusters more than there are legs, then keep the longest traces: antenna tips,
    # mandibles or a claw resting on the ground touch it too, and trace short
    tips, C, H = ground_tips(S, n, palps, ground_share=ground, extra=2)
    P = {'_n': n, '_palps': palps}
    hips = []
    want = n + (1 if palps else 0)
    sides = {}
    width0 = max(p.x for p in co) - min(p.x for p in co)
    radii = []
    for side in 'LR':
        found = []
        for (sd, k), t in sorted(tips.items()):
            if sd != side:
                continue
            info = {}
            try:
                tip, ankle, knee, hip = trace_leg(S, t, C, info)
            except RuntimeError:
                continue
            length = (knee - tip).length + (hip - knee).length
            found.append((k, length, (tip, ankle, knee, hip), info))
            radii.append(info['radius'])
        # one leg touching the ground twice (a tarantula's long foot) traces twice: keep the
        # longer trace, and drop a shorter one whose tip lies on it
        found.sort(key=lambda f: -f[1])
        kept = []
        for f in found:
            if not any(_off_line(f[2][0], g[3]['line']) < 2.5 * g[3]['radius'] for g in kept):
                kept.append(f)
        sides[side] = kept
    radius = sorted(radii)[len(radii) // 2] if radii else 0.01 * width0
    for side in 'LR':
        kept = sides[side]
        if palps and len(kept) < want:
            # the palps stop short of the ground: the front-most limb no leg runs through
            lines = [f[3]['line'] for f in kept]
            before = min(f[2][3].y for f in kept) if kept else C.y
            t = free_tip(S, lines, radius, side, width0, before)
            if t is not None:
                info = {}
                try:
                    tip, ankle, knee, hip = trace_leg(S, t, C, info)
                    kept.append((-1, (knee - tip).length + (hip - knee).length, (tip, ankle, knee, hip), info))
                    print(f'PALP {side} found off the ground at {tuple(round(v, 3) for v in tip)}')
                except RuntimeError:
                    pass
        sides[side] = sorted(sorted(kept, key=lambda f: -f[1])[:want], key=lambda f: f[0])
    # symmetry first: for each leg take the side that traced it further and mirror it
    if max(len(v) for v in sides.values()) < want:
        raise RuntimeError(f'found {[len(v) for v in sides.values()]} legs a side, want {want}')
    def mirror(pts):
        return tuple(Vector((-p.x, p.y, p.z)) for p in pts)
    for j in range(want):
        cands = [(sd, sides[sd][j]) for sd in 'LR' if len(sides[sd]) == want]
        if not cands:
            cands = [(sd, sides[sd][j]) for sd in 'LR' if j < len(sides[sd])]
        sd, (k, length, pts, _info) = max(cands, key=lambda c: c[1][1])
        i = j + (0 if palps else 1)   # palps are leg 0
        for side in 'LR':
            q = pts if side == sd else mirror(pts)
            name = f'leg.{i}.{side}'
            P[f'{name}.tip'], P[f'{name}.ankle'], P[f'{name}.knee'], P[f'{name}.hip'] = q
            hips.append(q[3])
    width = max(p.x for p in co) - min(p.x for p in co)
    hz = sum(h.z for h in hips) / len(hips)
    hy0, hy1 = min(h.y for h in hips), max(h.y for h in hips)
    # the head's tip at about the body's height: below it a beetle's mouthparts reach further
    front_i = S.extreme(1, -1, lambda p: abs(p.x) < 0.08 * width and hz - 0.25 * H < p.z < hz + 0.6 * H)
    rear_i = S.extreme(1, 1, lambda p: abs(p.x) < 0.08 * width and p.z > 0.1 * H)
    P['body_rear'] = Vector((0, hy1 + 0.05 * (hy1 - hy0), hz))
    P['body_front'] = Vector((0, hy0 - 0.15 * (hy1 - hy0), hz))
    P['head_tip'] = Vector((0, co[front_i].y, co[front_i].z))
    rear = Vector((0, co[rear_i].y, co[rear_i].z))
    if sting:
        # the sting is the highest point behind the body; trace the tail back from it
        st = S.highest(lambda p: p.y > P['body_rear'].y and abs(p.x) < 0.08 * width)
        # the tail's segments bulge, so ring growth alone stops early: run on and cut where
        # the ring passes twice the tail's median width (the body)
        tline, _ = S.limb(st, stop_growth=1e9, max_len=2.5 * (co[st] - P['body_rear']).length + 1e-6)
        rs = [r for c, r in tline]
        med = sorted(rs)[len(rs) // 2]
        cut = next((i for i in range(max(3, len(rs) // 4), len(rs)) if rs[i] > 2.2 * med), len(rs) - 1)
        tcs = [Vector((0, c.y, c.z)) for c, r in tline[:cut + 1]]
        P['_tail'] = list(reversed(tcs))  # body end first
        P['abdomen_end'] = P['_tail'][0]
    else:
        P['abdomen_end'] = rear
    if claws:
        for side, sx in (('L', 1), ('R', -1)):
            ct = S.extreme(1, -1, lambda p: p.x * sx > 0.12 * width)
            cline, _ = S.limb(ct, stop_growth=1.8, max_len=2.5 * (hy1 - hy0) + 1e-6)
            ccs = [c for c, r in cline]
            base = ccs[-1]
            P[f'claw.{side}'] = [base, rk.along(list(reversed(ccs)), 0.4), rk.along(list(reversed(ccs)), 0.7), co[ct].copy()]
    return _mirror(P)


def _mirror(P):
    """Average each L/R pair, mirrored."""
    out = dict(P)
    for k, v in P.items():
        if '.L' not in k or '.L.' not in k + '.':
            continue
        r = k.replace('.L', '.R')
        if r not in P:
            continue
        if isinstance(v, Vector):
            a, b = v, P[r]
            m = Vector(((abs(a.x) + abs(b.x)) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2))
            out[k], out[r] = m.copy(), Vector((-m.x, m.y, m.z))
        elif isinstance(v, list):
            ls = []
            rs = []
            for a, b in zip(v, P[r]):
                m = Vector(((abs(a.x) + abs(b.x)) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2))
                ls.append(m.copy()); rs.append(Vector((-m.x, m.y, m.z)))
            out[k], out[r] = ls, rs
    return out


def leg_names(P):
    first = 0 if P['_palps'] else 1
    return [f'leg.{i}' for i in range(first, P['_n'] + 1)]


def build_arthro(P, name='Rig', tail_bones=6):
    arm = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones

    def bone(n, head, tail, parent=None, connect=False, deform=True):
        b = eb.new(n)
        b.head, b.tail = head, tail
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect and (eb[parent].tail - b.head).length < 1e-6
        b.use_deform = deform
        return b
    L = P['abdomen_end'].y - P['head_tip'].y
    mid = (P['body_rear'] + P['body_front']) / 2
    bone('root', Vector((0, mid.y, 0)), Vector((0, mid.y - 0.15 * abs(L), 0)), deform=False)
    bone('body', P['body_rear'], P['body_front'], 'root')
    bone('head', P['body_front'], P['head_tip'], 'body', connect=True)
    if '_tail' in P and len(P['_tail']) > 2:
        a1 = P['body_rear'].lerp(P['abdomen_end'], 0.5)
        bone('abdomen.1', P['body_rear'], a1, 'body')
        bone('abdomen.2', a1, P['abdomen_end'], 'abdomen.1', connect=True)
        pts = rk.resample([P['abdomen_end']] + P['_tail'][1:], tail_bones)
        prev = 'abdomen.2'
        for i in range(tail_bones):
            bone(f'tail.{i + 1}', pts[i], pts[i + 1], prev, connect=True)
            prev = f'tail.{i + 1}'
    else:
        a1 = P['body_rear'].lerp(P['abdomen_end'], 0.5)
        bone('abdomen.1', P['body_rear'], a1, 'body')
        bone('abdomen.2', a1, P['abdomen_end'], 'abdomen.1', connect=True)
    for lg in leg_names(P):
        for s in 'LR':
            n = f'{lg}.{s}'
            hip = P[f'{n}.hip']
            base = Vector((hip.x * 0.35, hip.y, hip.z))
            bone(f'{n}.coxa', base, hip, 'body')
            bone(f'{n}.femur', hip, P[f'{n}.knee'], f'{n}.coxa', connect=True)
            bone(f'{n}.tibia', P[f'{n}.knee'], P[f'{n}.ankle'], f'{n}.femur', connect=True)
            bone(f'{n}.tarsus', P[f'{n}.ankle'], P[f'{n}.tip'], f'{n}.tibia', connect=True)
    for s in 'LR':
        if f'claw.{s}' in P:
            c = P[f'claw.{s}']
            bone(f'claw.{s}.1', c[0], c[1], 'body')
            bone(f'claw.{s}.2', c[1], c[2], f'claw.{s}.1', connect=True)
            bone(f'claw.{s}.3', c[2], c[3], f'claw.{s}.2', connect=True)
    for b in eb:
        b.select = False

    def roll(names, kind):
        for b in eb:
            b.select = b.name in names
        bpy.ops.armature.calculate_roll(type=kind)
        for b in eb:
            b.select = False
    roll([b.name for b in eb], 'GLOBAL_POS_Z')
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def leg_controls(rig, P):
    """Per leg: the ankle (two-bone IK target for femur + tibia), the tip (the tarsus
    points at it) and a pole above the knee. The pole angle is fitted so the rest pose
    holds."""
    controls = {}
    pb = rig.pose.bones
    mw = rig.matrix_world
    for lg in leg_names(P):
        for s in 'LR':
            n = f'{lg}.{s}'
            b = rig.data.bones
            ankle = mw @ b[f'{n}.tibia'].tail_local
            tip = mw @ b[f'{n}.tarsus'].tail_local
            knee = mw @ b[f'{n}.tibia'].head_local
            size = (knee - ankle).length
            pole = knee + Vector((0, 0, 2.5 * size))
            c = {'ankle': rk.empty(f'{n}.ankle', ankle, 0.3 * size), 'tip': rk.empty(f'{n}.tip', tip, 0.2 * size),
                 'pole': rk.empty(f'{n}.pole', pole, 0.3 * size),
                 'rest': {'ankle': ankle.copy(), 'tip': tip.copy(), 'pole': pole.copy(), 'knee': knee.copy()},
                 'length': (mw @ b[f'{n}.femur'].head_local - tip).length, 'side': s}
            ik = pb[f'{n}.tibia'].constraints.new('IK')
            ik.target, ik.chain_count, ik.pole_target = c['ankle'], 2, c['pole']
            t = pb[f'{n}.tarsus'].constraints.new('DAMPED_TRACK')
            t.target, t.track_axis = c['tip'], 'TRACK_Y'
            controls[n] = c
    bpy.context.view_layer.update()
    for n, c in controls.items():
        ik = pb[f'{n}.tibia'].constraints['IK']
        best = None
        for deg in range(-180, 181, 10):
            ik.pole_angle = math.radians(deg)
            bpy.context.view_layer.update()
            err = (mw @ pb[f'{n}.tibia'].head - c['rest']['knee']).length
            if best is None or err < best[0]:
                best = (err, deg)
        for deg in [best[1] + d for d in range(-9, 10)]:
            ik.pole_angle = math.radians(deg)
            bpy.context.view_layer.update()
            err = (mw @ pb[f'{n}.tibia'].head - c['rest']['knee']).length
            if err < best[0]:
                best = (err, deg)
        ik.pole_angle = math.radians(best[1])
        c['pole_err'] = best[0]
    return controls


def strip_controls(rig, controls):
    for pb in rig.pose.bones:
        for c in list(pb.constraints):
            pb.constraints.remove(c)
    for c in controls.values():
        for k in ('ankle', 'tip', 'pole'):
            if c[k].name in bpy.data.objects:
                bpy.data.objects.remove(c[k], do_unlink=True)
    rk.reset_pose(rig)


def stand(controls):
    for c in controls.values():
        for k in ('ankle', 'tip', 'pole'):
            c[k].location = c['rest'][k]


def walk_timing(P, controls, sideways=False, fps=30):
    reach = sum(c['length'] for c in controls.values()) / len(controls)
    stride = 0.35 * reach
    cycle = 0.55 * math.sqrt(max(reach, 1e-3) / 0.1)  # a 0.1 m leg: about two cycles a second
    frames = max(12, round(cycle * fps))
    return {'stride': stride, 'frames': frames, 'cycle': frames / fps, 'speed': stride / (frames / fps), 'sideways': sideways}


def pose_walk(rig, controls, t, T):
    """Alternating legs: neighbours and opposite legs out of step (a tripod for six,
    alternating fours for eight). Each tip is planted 55% of the cycle and slides back
    under the body (the clip is made in place), then lifts and is set down ahead."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    duty = 0.55
    d = Vector((-1, 0, 0)) if T['sideways'] else Vector((0, -1, 0))  # the way it travels
    mean = sum(c['length'] for c in controls.values()) / len(controls)
    for n, c in controls.items():
        stride = T['stride'] * c['length'] / mean   # a short leg (a palp) takes a short step
        i = int(n.split('.')[1])
        ph = 0.5 * ((i + (0 if c['side'] == 'L' else 1)) % 2) + 0.06 * i
        u = (t - ph) % 1.0
        Lg = c['length']
        if u < duty:
            s = u / duty
            off = d * ((0.5 - s) * stride)
            up = 0.0
        else:
            s = (u - duty) / (1 - duty)
            e = rk.smooth(s)
            off = d * ((-0.5 + e) * stride)
            up = math.sin(math.pi * s) * 0.22 * Lg
        c['tip'].location = c['rest']['tip'] + off + Vector((0, 0, up))
        c['ankle'].location = c['rest']['ankle'] + off * 0.8 + Vector((0, 0, 1.3 * up))
        c['pole'].location = c['rest']['pole'] + off * 0.5
    bob = math.sin(4 * math.pi * t)
    rk.world_offset(pb['body'], (0, 0, 0.012 * bob * T['stride']))
    rk.world_rotation(pb['abdomen.1'], (0, 0, 1), 2.5 * math.sin(2 * math.pi * t), add=True)


def pose_idle(rig, controls, t, timing=None):
    """Standing: a slow breath in the abdomen, a leg shifting now and then, the head and
    claws twitching."""
    rk.reset_pose(rig)
    stand(controls)
    pb = rig.pose.bones
    b = math.sin(2 * math.pi * 2 * t)
    pb['abdomen.1'].scale = (1 + 0.01 * b,) * 3
    rk.world_rotation(pb['abdomen.1'], (1, 0, 0), 1.5 * b, add=True)
    rk.world_rotation(pb['head'], (0, 0, 1), 3 * rk.keys(t, [(0, 0), (0.3, 0), (0.35, 1), (0.6, 1), (0.65, -1), (0.85, -1), (0.9, 0), (1, 0)]), add=True)
    # one front leg lifts and taps
    names = sorted(controls)
    if names:
        c = controls[names[0]]
        lift = rk.keys(t, [(0, 0), (0.45, 0), (0.52, 1), (0.6, 0.4), (0.66, 1), (0.74, 0), (1, 0)])
        c['tip'].location = c['rest']['tip'] + Vector((0, -0.05 * c['length'] * lift, 0.18 * c['length'] * lift))
        c['ankle'].location = c['rest']['ankle'] + Vector((0, 0, 0.2 * c['length'] * lift))
    for s in 'LR':
        n = f'claw.{s}.1'
        if n in pb:
            rk.world_rotation(pb[n], (1, 0, 0), 4 * math.sin(2 * math.pi * (t + (0.2 if s == 'R' else 0))), add=True)
    for i in range(1, 7):
        n = f'tail.{i}'
        if n in pb:
            rk.world_rotation(pb[n], (1, 0, 0), 1.5 * math.sin(2 * math.pi * (t - 0.05 * i)), add=True)


def pose_attack(rig, controls, t, timing=None):
    """Rears up on the back legs, front legs and claws raised, then strikes forward (a
    scorpion's tail whips over), and settles back."""
    rk.reset_pose(rig)
    stand(controls)
    pb = rig.pose.bones
    rear = rk.keys(t, [(0, 0), (0.3, 1), (0.5, 1), (0.6, 0.6), (0.8, 0.6), (1, 0)])
    strike = rk.keys(t, [(0, 0), (0.45, 0), (0.55, 1), (0.7, 0), (1, 0)])
    names = sorted(controls, key=lambda n: int(n.split('.')[1]))
    lead = int(names[0].split('.')[1])
    rk.world_rotation(pb['body'], (1, 0, 0), -18 * rear, add=True)   # nose up
    for n, c in controls.items():
        i = int(n.split('.')[1])
        if i == lead or (i == lead + 1 and len(names) > 6):
            Lg = c['length']
            raise_ = Vector((0, -0.25 * Lg * strike, 0.45 * Lg * rear))
            c['tip'].location = c['rest']['tip'] + raise_
            c['ankle'].location = c['rest']['ankle'] + raise_ * 0.8 + Vector((0, 0, 0.1 * Lg * rear))
    for s in 'LR':
        if f'claw.{s}.1' in pb:
            m = 1 if s == 'L' else -1
            rk.world_rotation(pb[f'claw.{s}.1'], (1, 0, 0), -25 * rear + 20 * strike, add=True)
            rk.world_rotation(pb[f'claw.{s}.2'], (0, 0, 1), m * 15 * strike, add=True)
    for i in range(1, 7):
        n = f'tail.{i}'
        if n in pb:
            rk.world_rotation(pb[n], (1, 0, 0), 14 * strike - 3 * rear, add=True)   # + whips forward


def pose_die(rig, controls, t, timing=None):
    """Legs curl in under the body and it settles onto its belly (a dead bug's curl)."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    u = rk.smooth(min(1.0, t / 0.7))
    for n, c in controls.items():
        Lg = c['length']
        hip_dir = (c['rest']['tip'] - c['rest']['knee'])
        hip_dir.z = 0
        inward = -hip_dir.normalized() * 0.45 * Lg * u if hip_dir.length > 1e-6 else Vector()
        c['tip'].location = c['rest']['tip'] + inward + Vector((0, 0, 0.35 * Lg * u))
        c['ankle'].location = c['rest']['ankle'] + inward * 0.6 + Vector((0, 0, 0.15 * Lg * u))
        c['pole'].location = c['rest']['pole']
    drop = rig.data.bones['body'].head_local.z
    rk.world_offset(pb['body'], (0, 0, -0.75 * drop * u))
    for s in 'LR':
        if f'claw.{s}.1' in pb:
            rk.world_rotation(pb[f'claw.{s}.1'], (1, 0, 0), 20 * u, add=True)
    for i in range(1, 7):
        n = f'tail.{i}'
        if n in pb:
            rk.world_rotation(pb[n], (1, 0, 0), 14 * u, add=True)


def rigid_weights(obj, rig, blur=1):
    """Each vertex to its nearest deforming bone (by distance to the bone's segment, in the
    bone's own thickness: rk.nearest_bones), then a light blur across the joints: an
    exoskeleton's segments are rigid. The fallback when bone heat fails (the tarantula's
    hairy legs: 4,900 of 5,000 vertices left unweighted)."""
    names = [b.name for b in rig.data.bones if b.use_deform]
    for g in list(obj.vertex_groups):
        obj.vertex_groups.remove(g)
    groups = {n: obj.vertex_groups.new(name=n) for n in names}
    by = {n: [] for n in groups}
    for v, bn in zip(obj.data.vertices, rk.nearest_bones(obj, rig)):
        by[bn].append(v.index)
    for n, idx in by.items():
        if idx:
            groups[n].add(idx, 1.0, 'REPLACE')
    if blur:
        rk.smooth_weights(obj, repeat=blur, factor=0.5)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    return rk.weight_report(obj)
