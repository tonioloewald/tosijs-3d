"""The bird body plan: landmarks, skeleton, wing poses and clips, on rigkit's tools.

A bird is two legs and a tail with wings. The mesh is expected the way Meshy makes our
birds from their reference sheets: standing, wings spread level to the sides, nose to
-Y, up +Z (rigkit.prepare stands it at real size).

Bones (the four-legged plan's names where the part is the same):

    root (no deform, on the ground)
    └ pelvis (hips to the tail's root)
      ├ spine.1 → spine.2 → chest (hips to the shoulders, then the neck's root)
      │   ├ neck.1 … neck.4 → head (skull to beak tip)
      │   │   └ jaw (lower beak)
      │   └ upper_arm.L → forearm.L → hand.L → finger.L   (and .R; finger is the primaries)
      ├ thigh.L → shin.L → foot.L → toe.L                  (and .R)
      └ tail.1 → tail.2

The legs are the four-legged plan's hind legs: knee forward (inside the body), ankle
back (the joint you see), the foot being the bare tarsus, so rigkit.leg_controls drives
them unchanged. Wing poses are forward kinematics: every turn of a wing bone is about
the world's vertical (folding, in the wing's plane) or its forward axis (flapping), and
a spread wing lies level, so turns about those axes stay clean down the chain.

Symmetry first (Tonio): everything axial sits on x = 0 and pairs are mirrored. Only tips
and contacts come from the geometry (feet, beak tip, wing tips, tail tip) plus the
wrist, which is the forward-most point of a spread wing's leading edge. Joints inside
the body come from proportions.
"""
import math
import bpy
from mathutils import Quaternion, Vector
import rigkit as rk

BIRD_LEGS = {
    'HL': ('thigh.L', 'shin.L', 'foot.L', 'toe.L', -1, -1),
    'HR': ('thigh.R', 'shin.R', 'foot.R', 'toe.R', -1, -1),
}
NECK_BONES = 4


def _side_mean(points):
    return sum(points, Vector()) / len(points)


def wing_edge(S, side, x0, x1, n=24):
    """The spread wing between |x| = x0 and x1 in n slabs: for each, the leading edge's
    y (front-most), the trailing edge's y and the mean z of the front third of the chord
    (where the bones run). Returns a list of (x, lead_y, trail_y, z).

    Traced from the tip inward, so that where the wing meets the body the slab is the wing's
    root, not the whole flank: the leading edge and the bones' height come from the points
    within half a chord of the height the slab outside found, the trailing edge from the
    points within the height range the wing had there (its feathers may hang well below its
    bones). A crane holds its wings high over its back, and the body's slab (legs and all)
    put its shoulder down by its knee: a 0.68 m upper arm ran up through the body and the
    folded wing dragged the flank to the ground."""
    w = (x1 - x0) / n
    out, prev = [], None
    for i in reversed(range(n)):
        a, b = x0 + i * w, x0 + (i + 1) * w
        pts = [p for p in S.co if a <= p.x * side < b]
        bone = wing = pts
        if prev:
            zf, half, lo, hi = prev
            bone = [p for p in pts if abs(p.z - zf) <= half]
            wing = [p for p in pts if lo - half / 2 <= p.z <= hi + half / 2]
            if len(bone) < 3 or len(wing) < 3:
                bone = wing = pts
        if len(pts) < 3:
            continue
        lead = min(p.y for p in bone)
        trail = max(p.y for p in wing)
        front = [p for p in bone if p.y < lead + 0.33 * (trail - lead)] or bone
        z = sum(p.z for p in front) / len(front)
        prev = (z, 0.5 * (trail - lead), min(p.z for p in wing), max(p.z for p in wing))
        out.append(((a + b) / 2 * side, lead, trail, z))
    return out[::-1]


def wing_root(edge, semi):
    """The slab of `edge` (wing_edge's) where the wing leaves the body: walking in from the wing's
    middle, the last one before the chord jumps (the flank joining it). A fixed share of the span
    (0.14) was inside a fat bird: the snowy owl's wing leaves its body at 0.24, and its shoulder
    was low in the breast, the upper arm running up through the body to the wing."""
    mid = sorted(e[2] - e[1] for e in edge if 0.3 * semi < abs(e[0]) < 0.5 * semi)
    if not mid:
        return min(edge, key=lambda e: abs(abs(e[0]) - 0.14 * semi))
    chord = mid[len(mid) // 2]
    root = None
    for e in sorted(edge, key=lambda e: -abs(e[0])):
        if abs(e[0]) > 0.4 * semi:
            continue
        if e[2] - e[1] > ROOT_JUMP * chord:
            break
        root = e
    return root or min(edge, key=lambda e: abs(abs(e[0]) - 0.14 * semi))


ROOT_JUMP = 1.4      # a slab this many times the wing's own chord is the body's flank
SHOULDER_IN = 0.7    # the shoulder joint, inside the body: a share of the root's distance from the middle
SHOULDER_DROP = 0.1  # how far below the wing's root the shoulder joint sits, a share of the body's height there
FOREARM = 1.1        # the forearm's length over the upper arm's: in a flying bird the forearm is the
                     # longer, so the folded wing's Z closes, the wrist forward beside the shoulder


def wing_elbow(edge, shoulder, wrist, back=0.22):
    """The elbow on the wing's own bone line between shoulder and wrist, where the forearm is
    FOREARM times the upper arm (halfway along the span, the owl's was half of it)."""
    sx = 1 if wrist.x > 0 else -1
    e = sorted(edge, key=lambda q: abs(q[0]))

    def at(x):
        for a, b in zip(e, e[1:]):
            if abs(a[0]) <= x <= abs(b[0]):
                u = (x - abs(a[0])) / max(abs(b[0]) - abs(a[0]), 1e-9)
                q = [a[i] + u * (b[i] - a[i]) for i in range(4)]
                return Vector((sx * x, q[1] + back * (q[2] - q[1]), q[3]))
        q = min(e, key=lambda q: abs(abs(q[0]) - x))
        return Vector((sx * x, q[1] + back * (q[2] - q[1]), q[3]))
    x0, x1 = abs(shoulder.x), abs(wrist.x)
    pts = [at(x0 + (x1 - x0) * k / 60) for k in range(6, 55)]
    return min(pts, key=lambda p: abs((wrist - p).length - FOREARM * (p - shoulder).length))


def _ray_mid(S, x, y):
    """The middle of the mesh's thickness at (x, y), by a ray up from below and one down from
    above; None where either misses."""
    lo_z, hi_z = S.zrange
    up = S.bvh.ray_cast(Vector((x, y, lo_z - 1)), Vector((0, 0, 1)))
    down = S.bvh.ray_cast(Vector((x, y, hi_z + 1)), Vector((0, 0, -1)))
    if up[0] is None or down[0] is None or down[0].z < up[0].z:
        return None
    return (up[0].z + down[0].z) / 2


LEG_X = (0.08, 0.15)  # where legs_behind looks for a trailing foot: how far to the side, shares of the span


def legs_behind(S, P, span, profile_at):
    """A bat's legs: not under the body but splayed out behind it in the membrane's plane, the
    feet the rearmost points either side of the tail (beside it, inside the wing's root). Found
    as a bird's, from below, the brown bat's two legs landed on the middle of its belly, one bone
    each running forward from the rump. The joints go by proportion along hip to toe (knee 0.38,
    ankle 0.72, the ball of the foot 0.88), the knee bowed out to the side; each at the middle of
    the mesh's thickness there. The hip is level with the body's middle, a third of the way from
    the toes to the nose. LEG_X is a bat's; a pteranodon's legs trail close together behind a wing
    ten times their width across (0.03 to 0.08 of its span): from a bat's, its feet were the
    membrane's back edge."""
    co = S.co
    mid_y = (min(p.y for p in co) + max(p.y for p in co)) / 2
    for side, sx in (('L', 1), ('R', -1)):
        pts = [p for p in co if LEG_X[0] * span <= p.x * sx <= LEG_X[1] * span and p.y > mid_y]
        toe = max(pts, key=lambda p: p.y).copy()
        hip_y = toe.y - 0.3 * (toe.y - P['nose'].y)
        hb, ht = profile_at(hip_y)
        hip = Vector((0.35 * toe.x, hip_y, hb + 0.5 * (ht - hb)))
        leg = toe - hip

        def at(f, bow=0.0):
            p = hip + leg * f + Vector((sx * bow * leg.length, 0, 0))
            z = _ray_mid(S, p.x, p.y)
            return Vector((p.x, p.y, z if z is not None else p.z))
        P[f'hip.{side}'] = hip
        P[f'stifle.{side}'] = at(0.38, 0.12)
        P[f'hock.{side}'] = at(0.72)
        P[f'paw.{side}'] = at(0.88)
        P[f'toe_tip.{side}'] = toe
        P[f'_foot.{side}'] = P[f'paw.{side}']


def bird_landmarks(S, arms='wings', legs='down'):
    """Landmarks for a standing bird with spread wings. Returns P as rigkit's
    quadruped_landmarks does (the keys build_bird reads). legs='back': a bat's, splayed out
    behind the body (legs_behind), the tail starting at the hips."""
    co = S.co
    lo = Vector((min(p.x for p in co), min(p.y for p in co), min(p.z for p in co)))
    hi = Vector((max(p.x for p in co), max(p.y for p in co), max(p.z for p in co)))
    span = hi.x - lo.x
    P = {}
    # ---- the head: the beak tip is the front-most point; trace back along the head and
    # neck by surface distance (rings), and find the skull (widest ring near the front)
    # and the neck's root (where the rings jump: the body)
    beak = S.extreme(1, -1, lambda p: abs(p.x) < 0.08 * span)
    P['nose'] = co[beak]
    line, _ = S.limb(beak, stop_growth=1e9, max_len=0.9 * (hi.y - lo.y), min_band=3)
    cs = [c for c, r in line]
    rs = [r for c, r in line]
    n = len(rs)
    # the skull: the first bulge in the rings that the neck then narrows from (a crane's long
    # beak filled the first quarter of the trace, so "the widest ring in the first quarter"
    # landed partway down the beak and the head was weighted to the neck); a bird with no
    # visible neck (an owl) falls back to the widest ring in the first quarter
    sm = [sum(rs[max(0, i - 1):i + 2]) / len(rs[max(0, i - 1):i + 2]) for i in range(n)]
    skull_i = None
    for i in range(2, max(3, int(0.6 * n) - 3)):
        ahead = sm[i + 1:i + 7]
        if ahead and sm[i] > 2.0 * sm[0] and sm[i] >= max(sm[max(0, i - 2):i + 3]) and min(ahead) < 0.8 * sm[i]:
            skull_i = i
            break
    if skull_i is None:
        head_end = max(3, n // 4)
        skull_i = max(range(1, head_end), key=lambda i: rs[i])
    # beak base: the ring before the skull's where the radius has climbed most of the way
    base_i = next((i for i in range(skull_i) if rs[i] > 0.6 * rs[skull_i]), max(0, skull_i - 1))
    # the neck: narrowest ring after the skull; its root where the ring passes 1.7x that
    # the neck ends where the rings reach 40% of the body's (the median of the trace's
    # last third). Against the neck's own narrowest ring, one thin band in a crane's S-bend
    # set the bar so low that the neck "ended" just under the head
    # (the body measured through its middle, top to bottom: the trace's later rings run out
    # over the spread wings and came out wing-sized, the gull's)
    tb_mid = rk.midline_profile(S, (lo.y + hi.y) / 2)
    body_r = 0.5 * (tb_mid[1] - tb_mid[0]) if tb_mid else max(sm)
    # and wider than the head by a third: a gull's head is already 40% of its body
    neck_i = next((i for i in range(skull_i + 2, n) if sm[i] > max(0.4 * body_r, 1.3 * sm[skull_i])), min(n - 1, skull_i + 3))
    # the skull's joint at the back of the head, not its middle: from the middle, the back of
    # the cranium was weighted to the neck and the crown pinched as the neck bent (the crane)
    back_dir = (cs[min(skull_i + 2, n - 1)] - cs[skull_i])
    back_dir = back_dir.normalized() if back_dir.length > 1e-9 else Vector((0, 1, 0))
    sk = cs[skull_i] + back_dir * 0.6 * rs[skull_i]
    P['skull'] = Vector((0, sk.y, sk.z))
    P['_head_r'] = rs[skull_i]
    P['_head_c'] = Vector((0, cs[skull_i].y, cs[skull_i].z))
    beak_base = Vector((0, cs[base_i].y, cs[base_i].z))
    P['neck_base'] = Vector((0, cs[neck_i].y, cs[neck_i].z))
    P['_neck'] = [Vector((0, c.y, c.z)) for c in cs[skull_i:neck_i + 1]]
    if arms == 'wings':
        # a bird's neck ends at its shoulders, where the wings join the body: from the rings, a
        # raven's or a gull's head merges into a thick neck with no narrowing, and the "neck"
        # ended just under the head. The neck base goes level with the wing's root, 70% of
        # the way up the body there; the neck runs from the skull down the trace to it
        tip = co[S.extreme(0, 1)]
        semi = abs(tip.x)
        ed = wing_edge(S, 1, 0.08 * semi, semi)
        if ed:
            root = min(ed, key=lambda e: abs(abs(e[0]) - 0.14 * semi))
            sh_y = root[1] + 0.18 * (root[2] - root[1])
            tb = rk.midline_profile(S, sh_y)
            if tb and sh_y > P['skull'].y:
                P['neck_base'] = Vector((0, sh_y, tb[0] + 0.7 * (tb[1] - tb[0])))
                path = []
                for c in cs[skull_i:]:
                    if c.y >= sh_y:
                        break
                    path.append(Vector((0, c.y, c.z)))
                P['_neck'] = path + [P['neck_base']]
    beak_len = (P['nose'] - beak_base).length
    P['jaw_hinge'] = beak_base + Vector((0, 0.15 * beak_len, -0.25 * rs[base_i]))
    P['chin'] = P['nose'] + Vector((0, 0.12 * beak_len, -0.3 * rs[base_i]))
    # ---- the tail: its tip is the rearmost point near the midline; trace forward until
    # the rings jump (the body)
    # (inside the feet, when the legs trail beside it)
    side = 0.6 * LEG_X[0] if legs == 'back' and LEG_X[0] < 0.08 else 0.08
    tail_tip = S.extreme(1, 1, lambda p: abs(p.x) < side * span)
    tline, _ = S.limb(tail_tip, stop_growth=1.6, max_len=0.6 * (hi.y - lo.y))
    tcs = [c for c, r in tline]
    P['tail_tip'] = Vector((0, co[tail_tip].y, co[tail_tip].z))
    P['tail_base'] = Vector((0, tcs[-1].y, tcs[-1].z)) if len(tcs) > 2 else P['tail_tip'].lerp(P['neck_base'], 0.3)
    P['tail_mid'] = P['tail_base'].lerp(P['tail_tip'], 0.5)
    P['_tailpts'] = [Vector((0, c.y, c.z)) for c in reversed(tcs)] if len(tcs) > 2 else []
    # ---- the body between them, on the midline
    body_y0, body_y1 = P['neck_base'].y, P['tail_base'].y
    L = body_y1 - body_y0

    def profile(t):
        tb = rk.midline_profile(S, body_y0 + t * L)
        return tb if tb else (P['neck_base'].z - 0.3 * L, P['neck_base'].z)
    if legs == 'back':
        legs_behind(S, P, span, lambda y: profile((y - body_y0) / L))
        hip_y = (P['hip.L'].y + P['hip.R'].y) / 2
        belly, back = profile((hip_y - body_y0) / L)
        trunk_h = back - belly
        # the tail runs from the hips through the membrane between the legs: traced from its tip,
        # the rings never jumped and it was a stub at the membrane's edge
        hb, ht = belly, back
        P['pelvis'] = Vector((0, hip_y, hb + 0.55 * (ht - hb)))
        P['tail_base'] = P['pelvis'].lerp(P['tail_tip'], 0.2)
        P['tail_mid'] = P['tail_base'].lerp(P['tail_tip'], 0.5)
        P['_tailpts'] = []
        cb, ct = profile(0.2)
        P['chest'] = Vector((0, body_y0 + 0.2 * L, cb + 0.6 * (ct - cb)))
    ground = 0.035 * (hi.z - lo.z) + lo.z
    for side, sx in (('L', 1), ('R', -1)) if legs != 'back' else ():
        pts = [p for p in co if p.z < ground and p.x * sx > 0]
        F = _side_mean(pts)
        toe = min(pts, key=lambda p: p.y)
        P[f'toe_tip.{side}'] = toe.copy()
        P[f'paw.{side}'] = Vector((F.x, F.y, lo.z + 0.6 * (ground - lo.z)))
        P[f'_foot.{side}'] = F
    feet_y = (P['_foot.L'].y + P['_foot.R'].y) / 2
    t_feet = (feet_y - body_y0) / L
    if legs != 'back':
        belly, back = profile(min(max(t_feet, 0.15), 0.85))
        trunk_h = back - belly
    for side in 'LR' if legs != 'back' else ():
        F = P[f'_foot.{side}']
        # the bare tarsus: slices up from the foot while the ring stays thin
        z, prev_r, top = F.z, None, None
        dz = 0.02 * (belly - lo.z) + 1e-4
        cx, cy = F.x, F.y
        while z < belly:
            band = [p for p in co if z <= p.z < z + dz and (Vector((p.x - cx, p.y - cy, 0))).length < 0.06 * span]
            if len(band) < 3:
                z += dz
                continue
            c = _side_mean(band)
            r = sorted((Vector((p.x - c.x, p.y - c.y, 0))).length for p in band)[len(band) // 2]
            if z > F.z + 0.1 * (belly - F.z):
                if prev_r is not None and r > 2.2 * prev_r:
                    break
                top = c
            prev_r = r if prev_r is None else 0.7 * prev_r + 0.3 * r
            cx, cy = c.x, c.y
            z += dz
        ankle_z = min(max(top.z if top else 0.45 * belly, lo.z + 0.25 * (belly - lo.z)), lo.z + 0.75 * (belly - lo.z))
        ankle = Vector((F.x, (top.y if top else F.y) + 0.0, ankle_z))
        P[f'hock.{side}'] = ankle
        knee = Vector((F.x * 0.85, ankle.y - 0.12 * L, belly + 0.12 * trunk_h))
        P[f'stifle.{side}'] = knee
        P[f'hip.{side}'] = Vector((F.x * 0.65, knee.y + 0.22 * L, belly + 0.5 * trunk_h))
    hip_y = (P['hip.L'].y + P['hip.R'].y) / 2
    if legs != 'back':
        hb, ht = profile((hip_y - body_y0) / L)
        P['pelvis'] = Vector((0, hip_y, hb + 0.55 * (ht - hb)))
        cb, ct = profile(0.2)
        P['chest'] = Vector((0, body_y0 + 0.2 * L, cb + 0.6 * (ct - cb)))
    # a long tail that widens smoothly into the body never jumps: keep its root behind
    # the hips (a dinosaur's)
    if P['tail_base'].y < P['pelvis'].y + 0.06 * L and P['_tailpts']:
        keep = [q for q in P['_tailpts'] if q.y >= P['pelvis'].y + 0.08 * L]
        if len(keep) > 2:
            P['_tailpts'] = keep
            P['tail_base'] = keep[0]
            P['tail_mid'] = P['tail_base'].lerp(P['tail_tip'], 0.5)
    if arms == 'small':
        # small arms (a T. rex's): the front-most points out to the side of the chest, below
        # the neck and above the belly, traced back to the body
        for side, sx in (('L', 1), ('R', -1)):
            cand = [i for i, p in enumerate(co) if p.x * sx > 0.18 * span and P['neck_base'].y - 0.05 * L < p.y < P['pelvis'].y
                    and belly - 0.3 * trunk_h < p.z < back - 0.2 * trunk_h]
            t = min(cand, key=lambda i: co[i].y)
            line, _ = S.limb(t, stop_growth=1.8, max_len=0.3 * L)
            cs = [c for c, r in line]
            tip = co[t].copy()
            sh = cs[-1] if len(cs) > 3 else tip.lerp(P['chest'], 0.6)
            arm = list(reversed(cs)) if len(cs) > 3 else [sh, tip]
            P[f'shoulder.{side}'] = sh
            P[f'elbow.{side}'] = rk.along(arm, 0.45)
            P[f'wrist.{side}'] = rk.along(arm, 0.8)
            P[f'hand_tip.{side}'] = rk.along(arm, 0.92)
            P[f'wing_tip.{side}'] = tip
        P['_span'] = span
        P['_trunk'] = (belly, back)
        return symmetrise_bird(P)
    # ---- the wings: wing tips are the outermost points; the wrist the front-most point
    # of the leading edge out past a third of the span
    for side, sx in (('L', 1), ('R', -1)):
        tip_i = S.extreme(0, sx)
        tip = co[tip_i]
        semi = abs(tip.x)
        edge = wing_edge(S, sx, 0.08 * semi, semi)
        def at(fx):
            return min(edge, key=lambda e: abs(abs(e[0]) - fx * semi))
        outer = [e for e in edge if 0.38 * semi < abs(e[0]) < 0.7 * semi]
        w = min(outer, key=lambda e: e[1]) if outer else at(0.55)
        root = wing_root(edge, semi)
        ht_ = at((abs(w[0]) / semi + 1) / 2)
        def onbone(e, back=0.12):
            return Vector((e[0], e[1] + back * (e[2] - e[1]), e[3]))
        sh = onbone(root, 0.18)
        sh.x *= SHOULDER_IN
        tb = rk.midline_profile(S, sh.y)
        if tb:
            sh.z -= SHOULDER_DROP * (tb[1] - tb[0])
        P[f'shoulder.{side}'] = sh
        P[f'wrist.{side}'] = onbone(w, 0.10)
        el = wing_elbow([e for e in edge if abs(e[0]) >= abs(root[0])], sh, P[f'wrist.{side}'])
        P[f'elbow.{side}'] = el
        P[f'hand_tip.{side}'] = onbone(ht_, 0.08)
        P[f'wing_tip.{side}'] = tip.copy()
        # the flight feathers' fans, each from the arm bone it grows on back to the trailing
        # edge: a tertial off the upper arm, three secondaries off the forearm, three primaries
        # off the hand (the finger bone is the outermost). Folding swings them all to lie back
        # along the body, so the blade closes like a fan rather than hanging off the arm
        fe, fw = abs(el.x) / semi, abs(w[0]) / semi
        ft = (abs(root[0]) / semi + fe) / 2  # the tertial, from the middle of the upper arm
        def trail(e):
            return Vector((e[0], e[2], e[3]))
        fans = [('ter.1', onbone(at(ft), 0.2), trail(at(ft)), 'upper_arm')]
        for k, f in enumerate((fe + (fw - fe) * q for q in (0.15, 0.5, 0.85)), 1):
            fans.append((f'sec.{k}', onbone(at(f), 0.2), trail(at(f)), 'forearm'))
        fans += primary_fans(at, trail, P[f'wrist.{side}'], P[f'hand_tip.{side}'], fw, 'hand')
        P[f'_fans.{side}'] = fans
    if HEAD_CUT:
        cut_head(P, S)
    # symmetry first: the right wing's fans are the left's, mirrored
    mir = lambda v: Vector((-v.x, v.y, v.z))
    P['_fans.R'] = [(n, mir(b), mir(t), par) for n, b, t, par in P['_fans.L']]
    P['_span'] = span
    P['_trunk'] = (belly, back)
    return symmetrise_bird(P)


PRIMARIES = 3
HEAD_CUT = None  # (y, z of the nape, y, z of the throat): where the neck ends, for a head whose rings do not
# say (cut_head)


def cut_head(P, S):
    """The head as everything on the beak's side of a cut across the neck (HEAD_CUT), for a long beak
    and a crest: a pteranodon's rings bulge a little half way up its beak, which was taken for the
    skull, and the real one was weighted to the neck, so the beak bent at its root whenever the head
    turned. Moves the skull's joint to the cut's middle and the jaw's hinge under the eye."""
    y0, z0, y1, z1 = HEAD_CUT
    nape, throat = Vector((0, y0, z0)), Vector((0, y1, z1))
    P['skull'] = (nape + throat) / 2
    P['_head_r'] = (nape - throat).length / 2
    P['_neck'] = [P['skull']] + [q for q in P['_neck'][1:] if q.y > P['skull'].y + 0.3 * P['_head_r']]
    back = P['skull'].lerp(throat, 0.5)
    P['jaw_hinge'] = back.lerp(P['nose'], 0.12)
    P['chin'] = P['nose'] + Vector((0, 0.05 * (P['nose'] - back).length, -0.1 * P['_head_r']))
    return P


def head_side(obj, nape, throat):
    """The vertices on the beak's side of a cut across the neck from the nape to the throat: from the
    beak's tip along the skin, not crossing the cut. (By the cut's plane alone, a crest swept back over
    the neck was behind it.)"""
    mid, r = (nape + throat) / 2, 0.55 * (nape - throat).length
    n = (nape - throat).cross(Vector((1, 0, 0))).normalized()
    co = [obj.matrix_world @ v.co for v in obj.data.vertices]
    tip = min(range(len(co)), key=lambda i: co[i].y)
    if (co[tip] - mid).dot(n) < 0:
        n = -n
    side = [(p - mid).dot(n) for p in co]
    near = lambda a, b: ((co[a].lerp(co[b], side[a] / (side[a] - side[b])) - mid)).length < 1.6 * r
    link = [[] for _ in co]
    for e in obj.data.edges:
        a, b = e.vertices
        if not (side[a] * side[b] < 0 and near(a, b)):
            link[a].append(b)
            link[b].append(a)
    seen, todo = {tip}, [tip]
    while todo:
        for j in link[todo.pop()]:
            if j not in seen:
                seen.add(j)
                todo.append(j)
    return seen


def primary_fans(at, trail, wrist, hand_tip, fw, parent, n=None):
    """The primaries radiate from the hand, as a bird's (or a bat's fingers) do: n of them
    (PRIMARIES), heads spaced along the hand bone, tails round the trailing edge from behind
    the wrist out toward the tip, so the outer ones lie nearly along the span. Laid chordwise
    like the secondaries, they kept the spread fan's angle when the hand folded back, and the
    slotted tips splayed out behind like fingers."""
    n = n or PRIMARIES
    out = []
    for k in range(n):
        t = k / max(1, n - 1)
        u, q = 0.15 + 0.75 * t, 0.2 + 0.65 * t
        out.append((f'pri.{k + 1}', wrist.lerp(hand_tip, u), trail(at(fw + (1 - fw) * q)), parent))
    return out


def _pris(pb, s):
    """The primaries' fan bones on one side, in order, with each one's share of the fan (1 at
    the outermost of three, so the angles written for three keep their size)."""
    names = sorted((n for n in pb.keys() if n.startswith('pri.') and n.endswith(f'.{s}')),
                   key=lambda n: int(n.split('.')[1]))
    return [(n, 3 * (i + 1) / len(names)) for i, n in enumerate(names)]


def symmetrise_bird(P):
    """Average each L/R pair (mirrored) and put axial points on x = 0."""
    out = dict(P)
    for k, v in P.items():
        if not isinstance(v, Vector) or not k.endswith('.L'):
            continue
        r = k[:-2] + '.R'
        if r not in P:
            continue
        a, b = v, P[r]
        m = Vector(((abs(a.x) + abs(b.x)) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2))
        out[k] = Vector((m.x, m.y, m.z))
        out[r] = Vector((-m.x, m.y, m.z))
    return out


def build_bird(P, name='Rig', tail_bones=2):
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

    L = P['tail_tip'].y - P['nose'].y
    bone('root', Vector((0, P['pelvis'].y, 0)), Vector((0, P['pelvis'].y - 0.15 * L, 0)), deform=False)
    bone('pelvis', P['pelvis'], P['tail_base'], 'root')
    back = [P['pelvis'].lerp(P['chest'], t) for t in (0, 0.5, 1)]
    bone('spine.1', back[0], back[1], 'pelvis')
    bone('spine.2', back[1], back[2], 'spine.1', connect=True)
    bone('chest', P['chest'], P['neck_base'], 'spine.2', connect=True)
    neck = list(reversed(P['_neck'])) if len(P.get('_neck', [])) > 2 else [P['neck_base'], P['skull']]
    neck = [P['neck_base']] + neck[1:-1] + [P['skull']]
    pts = rk.resample(neck, NECK_BONES)
    prev = 'chest'
    for i in range(NECK_BONES):
        bone(f'neck.{i + 1}', pts[i], pts[i + 1], prev, connect=True)
        prev = f'neck.{i + 1}'
    bone('head', P['skull'], P['nose'], prev, connect=True)
    bone('jaw', P['jaw_hinge'], P['chin'], 'head')
    for s in 'LR':
        bone(f'upper_arm.{s}', P[f'shoulder.{s}'], P[f'elbow.{s}'], 'chest')
        bone(f'forearm.{s}', P[f'elbow.{s}'], P[f'wrist.{s}'], f'upper_arm.{s}', connect=True)
        bone(f'hand.{s}', P[f'wrist.{s}'], P[f'hand_tip.{s}'], f'forearm.{s}', connect=True)
        bone(f'finger.{s}', P[f'hand_tip.{s}'], P[f'wing_tip.{s}'], f'hand.{s}', connect=True)
        for n, base, tip, par in P.get(f'_fans.{s}', []):
            bone(f'{n}.{s}', base, tip, f'{par}.{s}')
        bone(f'thigh.{s}', P[f'hip.{s}'], P[f'stifle.{s}'], 'pelvis')
        bone(f'shin.{s}', P[f'stifle.{s}'], P[f'hock.{s}'], f'thigh.{s}', connect=True)
        bone(f'foot.{s}', P[f'hock.{s}'], P[f'paw.{s}'], f'shin.{s}', connect=True)
        bone(f'toe.{s}', P[f'paw.{s}'], P[f'toe_tip.{s}'], f'foot.{s}', connect=True)
    if tail_bones > 2 and len(P.get('_tailpts', [])) > 2:
        pts = rk.resample([P['tail_base']] + P['_tailpts'][1:-1] + [P['tail_tip']], tail_bones)
    else:
        pts = [P['tail_base'], P['tail_mid'], P['tail_tip']]
    prev = 'pelvis'
    for i in range(len(pts) - 1):
        bone(f'tail.{i + 1}', pts[i], pts[i + 1], prev, connect=True)
        prev = f'tail.{i + 1}' 
    for b in eb:
        b.select = False

    def roll(names, kind):
        for b in eb:
            b.select = b.name in names
        bpy.ops.armature.calculate_roll(type=kind)
        for b in eb:
            b.select = False
    legs = [b.name for b in eb if any(b.name.startswith(p) for p in ('thigh', 'shin', 'foot', 'toe'))]
    wings = [b.name for b in eb if any(b.name.startswith(p) for p in ('upper_arm', 'forearm', 'hand', 'finger'))]
    axial = [b.name for b in eb if b.name not in legs + wings]
    roll(legs, 'GLOBAL_NEG_Y')
    roll(wings, 'GLOBAL_NEG_Y')
    roll(axial, 'GLOBAL_POS_Z')
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


# ---------------------------------------------------------------- poses

def _chain_rest_dirs(rig, names):
    return {n: (rig.data.bones[n].tail_local - rig.data.bones[n].head_local).normalized() for n in names}


WING_BONES = ('upper_arm', 'forearm', 'hand', 'finger')


def pose_wing(rig, side, fold=0.0, flap=0.0, sweep=0.0, wrist=0.0, droop=0.0, twist=0.0, bones=WING_BONES):
    """One wing's pose, in degrees, added to whatever the bones already have:
    fold 0 spread .. 1 folded against the body (a Z: arm back, forearm forward, hand back),
    flap + down / - up (about the forward axis, at the shoulder),
    sweep + back (the whole wing in its plane), wrist + the hand swept back (an upstroke's
    bend), droop + the folded wing let down along the side, twist + leading edge down."""
    pb = rig.pose.bones
    m = 1 if side == 'L' else -1
    ua, fa, ha, fi = (f'{b}.{side}' for b in bones)
    # fold first (about the vertical), then flap and droop about the forward axis, then twist
    rk.world_rotation(pb[ua], (0, 0, 1), m * (sweep + 78 * fold), add=True)
    rk.world_rotation(pb[ua], (0, 1, 0), m * flap, add=True)
    rk.world_rotation(pb[ua], (1, 0, 0), -twist, add=True)
    # a folded wing lies down against the side, not over the back: turned about the upper
    # arm's own length, which points back once folded
    rk.local_rotation(pb[ua], (0, 1, 0), -m * droop * fold)
    rk.world_rotation(pb[fa], (0, 0, 1), -m * (150 * fold), add=True)
    rk.world_rotation(pb[ha], (0, 0, 1), m * (165 * fold + wrist), add=True)
    rk.world_rotation(pb[fi], (0, 0, 1), m * (8 * fold + 0.35 * wrist), add=True)


def tuck_legs(controls, amount, back=0.6):
    """In flight the legs fold up under the body: each leg's three points move up toward
    the hips and back toward the tail by `amount` (0..1) of the leg's length. The knee poles go
    back to rest: left where the clip baked before had them (a bat's hanging idle), the legs
    bent in twisted planes through the whole flight."""
    rk.poles_rest(controls)
    for c in controls.values():
        Lg = c['length']
        a = amount * c.get('tuck', 1.0)  # a bat's legs already trail behind in flight: 0
        off = Vector((0, back * a * Lg, 0.55 * a * Lg))
        for k in ('joint', 'paw', 'toe'):
            p = c['rest'][k] + off
            if k == 'toe':
                p = p + Vector((0, 0.35 * a * Lg, 0.25 * a * Lg))
            if k == 'paw':
                p = p + Vector((0, 0.2 * a * Lg, 0.15 * a * Lg))
            c[k].location = p


def flap_hz(span):
    """Wingbeats per second, by size: about 3.5 for a raven's 1.3 m."""
    return 3.5 * (1.3 / max(span, 0.1)) ** 0.7


def _stroke_phase(t, down=0.55):
    """The beat's phase angle: 0 at the top, pi at the bottom; the downstroke takes `down` of
    the cycle. A cosine of it has zero speed at both turns, so nothing snaps."""
    t = t % 1.0
    return math.pi * t / down if t < down else math.pi + math.pi * (t - down) / (1 - down)


def _shoulder(t):
    return -2.5 - 42.5 * math.cos(_stroke_phase(t))  # -45 (up) at the top, +40 (down) at the bottom


def pose_flap(rig, controls, t, timing=None, bones=WING_BONES):
    """Flapping, not a hinge (Tonio: the first was super mechanical). The shoulder beats on a
    smooth curve (downstroke 55% of the cycle); the forearm, hand and primaries trail it, so
    the wing bends through each turn and the tip whips; on the upstroke the elbow and wrist
    fold and the hand sweeps back; the wing pronates (leading edge down) on the downstroke.
    The body rises on each downstroke, the tail answers, and the head is held steady."""
    rk.reset_pose(rig)
    tuck_legs(controls, 1.0)
    pb = rig.pose.bones
    phi = _stroke_phase(t)
    up = max(0.0, -math.sin(phi)) ** 1.5      # 0 through the downstroke, peaks mid-upstroke
    a0 = _shoulder(t)
    for s, m in (('L', 1), ('R', -1)):
        ua, fa, ha, fi = (f'{b}.{s}' for b in bones)
        rk.world_rotation(pb[ua], (0, 0, 1), m * (-5 * math.sin(phi) + 12 * up), add=True)
        rk.world_rotation(pb[ua], (0, 1, 0), m * a0, add=True)
        rk.world_rotation(pb[ua], (1, 0, 0), -8 * math.sin(phi), add=True)
        for n, lag, g in ((fa, 0.05, 0.3), (ha, 0.1, 0.45), (fi, 0.16, 0.6)):
            rk.world_rotation(pb[n], (0, 1, 0), m * g * (_shoulder(t - lag) - a0), add=True)
        rk.world_rotation(pb[fa], (0, 0, 1), -m * 28 * up, add=True)
        rk.world_rotation(pb[ha], (0, 0, 1), m * 52 * up, add=True)
        rk.world_rotation(pb[fi], (0, 0, 1), m * 14 * up, add=True)
    stretch_wings(rig, 0.7 * max(0.0, math.sin(phi)), bones=bones)
    close_fans(rig, up)
    lift = -math.cos(phi)                     # +1 at the bottom of the downstroke
    h = rig.dimensions.z
    if 'spine.1' in pb:
        rk.world_offset(pb['pelvis'], (0, 0, 0.006 * lift * h))
        rk.world_rotation(pb['spine.1'], (1, 0, 0), 2.5 * lift, add=True)
        for i in range(1, NECK_BONES + 1):
            rk.world_rotation(pb[f'neck.{i}'], (1, 0, 0), -2.5 * lift / NECK_BONES, add=True)
        # a bat's tail runs through the membrane between its legs: swung on its own it tore the
        # membrane (rig['tail_still'], set with LEGS=back)
        rk.world_rotation(pb['tail.1'], (1, 0, 0), -5 * math.cos(phi - 0.6) * (0 if rig.get('tail_still') else 1), add=True)


def pose_glide(rig, controls, t, timing=None, bones=WING_BONES):
    """Soaring with the wings stretched out (Tonio: wings should stretch for flight, especially
    glide): the elbow and wrist opened past the rest pose, the primaries reaching forward, a
    slight dihedral, small slow corrections, the tail steering, the head looking down now
    and then; legs tucked."""
    rk.reset_pose(rig)
    tuck_legs(controls, 1.0)
    pb = rig.pose.bones
    s1 = math.sin(2 * math.pi * t)
    s2 = math.sin(2 * math.pi * 2 * t + 1.0)
    for s, sg in (('L', 1), ('R', -1)):
        m = sg
        ua, fa, ha, fi = (f'{b}.{s}' for b in bones)
        pose_wing(rig, s, flap=-6 + 2 * s2 * sg, sweep=1.5 * s1, bones=bones)
        rk.world_rotation(pb[fi], (0, 1, 0), -m * 3 * s2, add=True)  # the tips flex in the air
    stretch_wings(rig, 1.0, bones=bones)
    if 'tail.1' in pb and not rig.get('tail_still'):
        rk.world_rotation(pb['tail.1'], (0, 0, 1), 4 * s1, add=True)
        rk.world_rotation(pb['tail.1'], (1, 0, 0), 2 * s2, add=True)
    look = rk.keys(t, [(0, 0), (0.2, 0), (0.35, 22), (0.55, 22), (0.7, -10), (0.85, -10), (1, 0)])
    rk.world_rotation(pb['head'], (0, 0, 1), look, add=True)
    rk.world_rotation(pb[f'neck.{NECK_BONES}'], (1, 0, 0), -0.3 * abs(look), add=True)


# where each wing bone points when folded (for the left wing; x mirrored for the right):
# the arm back along the top of the flank, the forearm forward under it, the hand back, the
# primaries back over the tail. (Aimed steeply down the flank, the feathers' width hung to
# the ground; the fans now close the blade instead.)
FOLD_DIRS = ((0.15, 0.97, -0.12), (0.1, -0.99, -0.05), (0.0, 0.995, -0.05), (-0.06, 0.995, -0.02))
FAN_GROUPS = {'ter': 'arm', 'sec': 'forearm', 'pri': 'hand'}
# a bat folds its wing in a Z of three: the forearm forward, the hand back along it, and the finger
# (the third digit's outer joints) forward again, so the folded wing is about a forearm long
# (rig['fold_z']). Folded straight back after the hand, the brown bat's wingtips stood up past its
# feet as it hung.
BAT_FINGER = (-0.06, -0.99, -0.1)  # a little in toward the side: tipped out (x 0.08) the fingertip poked down past the head
FAN_STEP = 0.02  # how much lower (z, of a unit direction) each folded fan bone lies than the one outside it


# the bones whose skin is one stretch of the wing's surface, from the body out
FACE_GROUPS = (('upper_arm', 'ter'), ('forearm', 'sec'), ('hand', 'finger', 'pri'))
QUAD_FACES = (('wing.1', 'ter'), ('wing.2', 'sec'), ('wing.3', 'wing.4', 'pri'))  # the same on a four-legged body (QUAD_WING)


def _base(n, wing=WING_BONES):
    """A wing or fan bone's name without its side (and a fan's number): 'forearm', 'sec', or on a
    four-legged body 'wing.2', whose number is part of its name."""
    return n[:-2] if n[:-2] in wing else n.split('.')[0]


def wing_faces(rig, body, groups=FACE_GROUPS):
    """Which way the wing's UPPER FACE looks, measured from its skin at rest and kept on each wing
    and fan bone as bone['face'] (in the bone's own rest frame, square to the bone). A mesh's
    spread wings are not level: every one of ours is pitched back, trailing edge down, by 20 to
    68 degrees (the gull's 43, the wyvern's 68). Folded as if its top faced straight up, a wing
    came to rest that far out of true: the hand's feathers hung down through the tail, and
    passed over the arm on the way there instead of under it (Tonio: "folding DOWN not up").
    One face per stretch of the wing (arm, forearm, hand), the two sides averaged. Returns the
    pitch of each, in degrees, trailing edge down."""
    names = {g.index: g.name for g in body.vertex_groups}
    where = {b: k for k, g in enumerate(groups) for b in g}
    wing = [b for b in where if b not in FAN_GROUPS]
    own = []
    for v in body.data.vertices:
        gs = [(g.weight, names[g.group]) for g in v.groups if g.weight > 0]
        n = max(gs)[1] if gs else ''
        own.append((where.get(_base(n, wing)), n[-1:]) if n[-2:] in ('.L', '.R') else (None, ''))
    R = (rig.matrix_world.inverted() @ body.matrix_world).to_3x3()
    faces = [[] for _ in groups]
    for p in body.data.polygons:
        o = {own[i] for i in p.vertices}
        if len(o) == 1:
            k, s = o.pop()
            if k is not None:
                n = R @ p.normal
                faces[k].append((Vector((n.x if s == 'L' else -n.x, n.y, n.z)), p.area))
    out = []
    for fs in faces:
        ref = Vector((0, 0, 1))
        for _ in range(8):  # the upper side's faces only: those within a right angle of the answer
            acc = sum((n * a * n.dot(ref) for n, a in fs if n.dot(ref) > 0), Vector())
            if acc.length < 1e-12:
                break
            ref = acc.normalized()
        out.append(ref)
    # the arm's own patch is small and shades into the shoulder: far off the forearm's, it is the body's
    if out[0].dot(out[1]) < math.cos(math.radians(35)):
        out[0] = out[1].copy()
    for b in rig.data.bones:
        k = where.get(_base(b.name, wing))
        if k is None or b.name[-2:] not in ('.L', '.R'):
            continue
        n = out[k]
        f = b.matrix_local.to_3x3().inverted() @ Vector((n.x if b.name.endswith('.L') else -n.x, n.y, n.z))
        f.y = 0
        if f.length > 1e-3:
            b['face'] = list(f.normalized())
    return [round(math.degrees(math.atan2(n.y, n.z))) for n in out]


def _aim(pb, n, d, m, tilt, feather=None, normal=False, upper=False):
    """Aim bone `n` along `d` (the left wing's direction; x mirrored by `m`), its z (the leading
    edge) up and leaning in toward the body's middle by `tilt`. With `normal`, its z is instead
    the folded wing's outward face, leaning the same way: a feather fan bone's z is the spread
    wing's upper face, not its leading edge, and aimed up it held each feather out flat from
    the flank like a shelf (the hawk's folded wings flared into a skirt, seen from in front).
    With `feather` (a direction in the bone's rest frame: where its own feathers point), the
    FEATHERS are aimed along `d` instead of the bone: a fan bone running from the hand to the
    trailing edge is not the direction of the feathers it carries. With `upper`, an ARM bone (its
    z the leading edge) is turned so the wing's upper surface faces out, as `normal` turns a fan
    bone: a wing's elbow and wrist are hinges in the wing's own plane, so folded, the upper
    surface faces out all along the Z and the leading edge is down on the parts that point
    back, up on the forearm. Where the wing's face was measured (wing_faces), that is what faces
    out, for both."""
    from mathutils import Matrix
    y = Vector((m * d[0], d[1], d[2])).normalized()
    face = pb[n].bone.get('face') if (normal or upper) else None
    if face is not None:
        o = Vector((m, 0, tilt))
        o = (o - y * o.dot(y)).normalized()
        f, e = Vector(face), Vector((0, 1, 0))
        T = Matrix((y.cross(o), y, o)).transposed() @ Matrix((e.cross(f), e, f))
        M = T.to_4x4()
        M.translation = pb[n].head
        pb[n].matrix = M
        bpy.context.view_layer.update()
        return
    up = Vector((m, 0, tilt)) if normal else Vector((-m * tilt, 0, 1))
    z = (up - y * up.dot(y)).normalized()
    if upper:
        out = Vector((m, 0, tilt))
        z = m * y.cross((out - y * out.dot(y)).normalized())
    x = y.cross(z)
    T = Matrix((x, y, z)).transposed()
    if feather is not None:
        fy = Vector(feather).normalized()
        fz = Vector((0, 0, 1)) - fy * fy[2]
        fz = fz.normalized() if fz.length > 1e-6 else Vector((1, 0, 0))
        F = Matrix((fy.cross(fz), fy, fz)).transposed()
        T = T @ F.transposed()
    M = T.to_4x4()
    M.translation = pb[n].head
    pb[n].matrix = M
    bpy.context.view_layer.update()


# the folded wing as a perched bird holds it (a pigeon in slow motion, side and rear): the hand
# and its feathers aimed at a point over the tail's middle, so the tips cross on top of the
# tail; the stack closed into one blade, a feather further out from the body each (FOLD_DEPTH),
# the finger innermost and the tertials on top; the hand's blade leaning in over the rump like
# a roof (FOLD_ROOF), the arm's standing against the flank (the old fold's tilt).
FOLD_TIP = (0.25, 0.7, 0.02)  # the tips' point: x a share of the tail's half width there, y a share along the tail, z above its top (body lengths)
PERCH_SLOPE = 0.5   # the upper arm lies back along the body, down by this share of the trunk's own slope
PERCH_ELBOW = 25    # degrees between the folded upper arm and forearm: the wrist this far below the
                    # elbow's line, beside the breast, so the secondaries stack over the primaries
PERCH_OUT = (0.05, 0.1)  # how far out (x, of a unit direction) the upper arm and the forearm lean


def perch_dirs(rig, elbow=PERCH_ELBOW, out=PERCH_OUT[1], lift=0.0):
    """The folded upper arm's and forearm's directions (the left's), along this bird's own back: an
    owl's trunk falls away steeply, and folded level its wings stood up behind its head. `lift`
    raises the elbow, in degrees."""
    b = rig.data.bones
    a, c = b['chest'].head_local.lerp(b['chest'].tail_local, 0.5), b['tail.1'].head_local
    t = PERCH_SLOPE * math.atan2(a.z - c.z, max(c.y - a.y, 1e-6)) - math.radians(lift)
    f = t - math.radians(elbow)
    return (Vector((PERCH_OUT[0], math.cos(t), -math.sin(t))), Vector((out, -math.cos(f), math.sin(f))))


FOLD_ROOF = 0.8   # the hand's feathers' lean in toward the middle (tilt: 0.8 is about 39 degrees; past 1.5
                  # the feathers lie out flat like a shelf)
FOLD_HAND = 1.0   # the hand bone's own lean
FOLD_DEPTH = 0.015  # how much further out from the body (x, of a unit direction) each feather in the stack lies
FOLD_SEC, FOLD_TER = 0.5, 0.25  # how far the secondaries and the tertials turn from straight back toward the hand's direction
# the bones aimed by their feathers' direction rather than their own (bone['feather']): none. Tried
# on all the fans, it closed the blade tighter and crushed the skin between the feathers (the
# raven's folded pose 13% to 18% of its area, the hawk's 12% to 22%) and turned the crane's drooping
# secondaries inside out; aimed by their bones, the converging hand and the roof already close it
FOLD_FEATHER = ()


def fold_targets(rig, body, wing=WING_BONES):
    """What the folded wing needs from the mesh, measured once at rest and kept on the rig (so a
    clip needs no mesh): each wing and fan bone's FEATHER direction in its own rest frame (from
    its head to the far half of the vertices it carries), as bone['feather'], and the point the
    folded tips aim at, over the tail's middle, as rig['fold_tip'] (the left wing's; x mirrored).
    Without a rump or a tail to measure, nothing is kept and the old fold is used."""
    names = {g.index: g.name for g in body.vertex_groups}
    own = []
    for v in body.data.vertices:
        gs = [(g.weight, names[g.group]) for g in v.groups if g.weight > 0]
        own.append(max(gs)[1] if gs else '')
    inv = rig.matrix_world.inverted() @ body.matrix_world
    co = [inv @ v.co for v in body.data.vertices]
    L = max(p.y for p in co) - min(p.y for p in co)
    tail = [p for p, o in zip(co, own) if o.startswith('tail')]
    if len(tail) < 10 and 'tail.1' in rig.data.bones:
        # a stub of a tail (the pteranodon's) carries no skin of its own: the rump's end stands for it
        h = rig.data.bones['tail.1'].head_local
        tail = [p for p in co if p.y > h.y - 0.02 * L and abs(p.x) < 0.04 * L]
    if len(tail) < 4:
        return None
    ty0, ty1 = min(p.y for p in tail), max(p.y for p in tail)
    yk = ty0 + FOLD_TIP[1] * (ty1 - ty0)
    slab = [p for p in tail if abs(p.y - yk) < 0.08 * (ty1 - ty0)] or tail
    tip = (FOLD_TIP[0] * max(abs(p.x) for p in slab), yk, max(p.z for p in slab) + FOLD_TIP[2] * L)
    rig['fold_tip'] = tip
    kept = 0
    for b in rig.data.bones:
        base = _base(b.name, wing)
        if not (b.name.endswith('.L') or b.name.endswith('.R')) or not (base in FAN_GROUPS or base in wing):
            continue
        h = b.head_local
        pts = [p for p, o in zip(co, own) if o == b.name]
        if len(pts) < 4:
            continue
        ds = sorted((p - h).length for p in pts)
        far = [p for p in pts if (p - h).length >= ds[len(ds) // 2]]
        f = b.matrix_local.to_3x3().inverted() @ (sum((p - h for p in far), Vector()) / len(far))
        if f.length > 1e-6:
            b['feather'] = list(f.normalized())
            kept += 1
    return {'tip': tuple(round(v, 3) for v in tip), 'feathers': kept}


# what fit_fold tunes per creature, with where it starts and how far it may go. Degrees: between the
# folded upper arm and forearm; the hand's direction in toward the middle, and up; how far the finger
# comes down again from the hand (an arch over the rump). `out` is the forearm's lean out (PERCH_OUT)
# and `roof` the hand's feathers' lean in (FOLD_ROOF), `lean` the tertials'
# (the secondaries' is between the hand's and the arm's).
FIT = (('elbow', PERCH_ELBOW, 5, 35), ('in', 15.0, 0, 40), ('rise', -15.0, -50, 25), ('bow', 0.0, 0, 30),
       ('roof', FOLD_ROOF, 0.5, 1.5), ('out', PERCH_OUT[1], 0.0, 0.12), ('lean', 0.8, 0.2, 4.0))

# the same for a four-legged body's wing (QUAD_WING), which hangs along its flank past the haunch. The
# start is a pose Tonio made by hand on the manticore (2026-12-24, the Pose panel): the elbow raised
# (`arm`, over the trunk's slope), the forearm steep, the hand heading OUT past the haunch (`in`
# negative) and the membrane half open, each blade in from the finger higher than the one outside it
# (`fan`, degrees from the finger to the innermost primary; the arm's a third more). `tight` is the fold
# before it, which lay along the side and let the thigh through the membrane; FOLD_OPEN goes between
# them. `rise` is over the back's slope here. (name, tight, open, lowest, highest)
FLANK_FIT = (('elbow', 25, 41, -10, 60), ('in', 7.0, -15.0, -32, 15), ('rise', 0.0, 6.0, -8, 22), ('bow', 0.0, 9.0, 0, 25),
             ('roof', 0.25, 0.25, 0.0, 0.8), ('out', 0.1, 0.24, 0.05, 0.45), ('lean', 0.3, 0.3, 0.0, 1.5),
             ('arm', 0.0, 18.0, 0, 65), ('fan', 0.0, 23.0, 0, 45))
# (the arm may rise to 65 degrees: held to 35, the dragon's knees came up through its wings in the run
# and the attack, however the rest was set)
FOLD_OPEN = 1.0


def _fit_of(rig):
    kept = rig.get('fold_fit')
    names = [n for n, *_ in FLANK_FIT] if kept is not None and len(kept) == len(FLANK_FIT) else [n for n, *_ in FIT]
    return dict(zip(names, kept)) if kept is not None else {n: v for n, v, *_ in FIT}


def _fold_new(rig, pb, s, m, names, fans, tilt, full, group):
    """The perched fold (FOLD_TIP and friends): see fold_targets and fit_fold."""
    ua, fa, ha, fi = names[:4]
    groups = ('arm', 'forearm', 'hand', 'hand')
    fit = _fit_of(rig)
    d_arm, d_fore = perch_dirs(rig, fit['elbow'], fit['out'], fit.get('arm', 0.0))
    _aim(pb, ua, d_arm, m, tilt, upper=True)
    _aim(pb, fa, d_fore, m, tilt, upper=True)
    way = lambda az, el: Vector((-math.sin(math.radians(az)) * math.cos(math.radians(el)),
                                 math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
    if rig.get('fold_fit') is not None:
        dh, df = way(fit['in'], fit['rise']), way(fit['in'], fit['rise'] - fit['bow'])
    else:
        tail = pb[fa].tail
        dh = df = (Vector(rig['fold_tip']) - Vector((m * tail.x, tail.y, tail.z))).normalized()
    _aim(pb, ha, dh, m, FOLD_HAND, upper=True)
    feather = lambda n: rig.data.bones[n].get('feather') if n.split('.')[0] in FOLD_FEATHER else None
    # the stack from the body outward: the finger (the wing's point), the primaries from the tip
    # in, the secondaries, the tertials on top
    num = lambda n: -int(n.split('.')[1])
    pris = sorted((n for n in fans if n.startswith('pri.')), key=num)
    stack = [fi] + pris
    back = Vector((0.0, d_arm.y, d_arm.z)).normalized()
    for k, n in enumerate(stack):
        d = df.lerp(dh, k / max(1, len(pris)))
        if fit.get('fan') and k:
            d = way(fit['in'], fit['rise'] + fit['fan'] * k / len(pris))
        _aim(pb, n, d + Vector((FOLD_DEPTH * k, 0, 0)), m, fit['roof'], feather(n), normal=n != fi, upper=n == fi)
    k0 = len(stack)
    rest = sorted((n for n in fans if n.startswith('sec.')), key=num) + [n for n in fans if n.startswith('ter.')]
    for k, n in enumerate(rest, k0):
        sec = n.startswith('sec.')
        d = back.lerp(dh, FOLD_SEC if sec else FOLD_TER) + Vector((FOLD_DEPTH * k, 0, 0))
        if fit.get('fan'):
            d = way((FOLD_SEC if sec else 0.0) * fit['in'], fit['rise'] + 1.3 * fit['fan']) + Vector((FOLD_DEPTH * (k - k0), 0, 0))
        _aim(pb, n, d, m, tilt + (fit['roof'] - tilt) * 0.5 if sec else fit['lean'], feather(n), normal=True)
    for n, g in zip(names[:4], groups):
        full[n], group[n] = pb[n].rotation_quaternion.copy(), g
    for n in fans:
        full[n], group[n] = pb[n].rotation_quaternion.copy(), 'fan'


def fit_fold(rig, body, wing=WING_BONES, rounds=4, clear=0.006, sample=500, poses=()):
    """Fit the folded wing to this creature's own body (FIT), so it lies ON the back and over the
    tail rather than in them: the left wing's skin, posed, scored by how deep it is in the trunk
    (or less than `clear` body lengths off it), how far under the tail, how far past the middle
    into the other wing, how far the hand rides over the arm's feathers, how much of the back
    shows between the wings, and how far it floats off; the hand is pulled toward the slope of
    this back. A pattern search from several starts. Kept as rig['fold_fit']. Returns the score before and after."""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    if wing[0] in QUAD_WING:
        return fit_flank(rig, body, wing, poses=poses)
    pb = rig.pose.bones
    names = {g.index: g.name for g in body.vertex_groups}
    to = rig.matrix_world.inverted() @ body.matrix_world
    co = [to @ v.co for v in body.data.vertices]
    own, wts = [], []
    for v in body.data.vertices:
        gs = sorted(((g.weight, names[g.group]) for g in v.groups if g.weight > 0 and names[g.group] in pb), reverse=True)[:4]
        own.append(gs[0][1] if gs else '')
        wts.append(gs)
    fan_of = lambda n: _base(n, wing)
    winged = lambda n: n[-2:] in ('.L', '.R') and (fan_of(n) in wing or fan_of(n) in FAN_GROUPS)
    trunk = [tuple(p.vertices) for p in body.data.polygons if not any(winged(own[i]) for i in p.vertices)]
    T = BVHTree.FromPolygons(co, trunk)
    L = max(p.y for p in co) - min(p.y for p in co)
    # the wing's skin past the upper arm (which grows out of the body), area weighted by count
    pick = [i for i, n in enumerate(own) if n.endswith('.L') and winged(n) and fan_of(n) != wing[0]]
    pick = pick[::max(1, len(pick) // sample)]
    bones = sorted({n for i in pick for _, n in wts[i]})
    bi = {n: k for k, n in enumerate(bones)}
    P = np.array([(*co[i], 1.0) for i in pick])
    W = np.zeros((len(pick), len(bones)))
    for r, i in enumerate(pick):
        for w, n in wts[i]:
            W[r, bi[n]] += w
    W /= W.sum(1, keepdims=True)
    inv = [rig.data.bones[n].matrix_local.inverted() for n in bones]
    hand = np.array([fan_of(own[i]) in (wing[2], wing[3], 'pri') for i in pick])
    y0 = rig.data.bones['tail.1'].head_local.y - 0.12 * L  # behind this the wing is over the rump and the tail
    # the body's top along its length, off the middle where the wing lies
    top = {}
    def back(y):
        k = round(y / (0.02 * L))
        if k not in top:
            h = T.ray_cast(Vector((0.02 * L, k * 0.02 * L, 10 * L)), Vector((0, 0, -1)))
            top[k] = h[0].z if h[0] is not None else None
        return top[k]

    # the slope of the back from the rump to the tail's end, which the hand follows
    ys = [y for y in np.arange(y0, y0 + 0.4 * L, 0.02 * L) if back(y) is not None]
    slope = math.degrees(math.atan2(back(ys[-1]) - back(ys[0]), ys[-1] - ys[0])) if len(ys) > 2 else -15.0
    # and stays near: free, the owl's hand found more of the back by pointing up off it
    fit = [(n, slope, slope - 15, slope + 20) if n == 'rise' else (n, v, lo, hi) for n, v, lo, hi in FIT]
    start = [v for _, v, *_ in fit]

    def score(vals):
        rig['fold_fit'] = [float(v) for v in vals]
        fold_wings(rig, bones=wing)
        M = np.array([np.array(pb[n].matrix @ k) for n, k in zip(bones, inv)])
        X = np.einsum('vb,bij,vj->vi', W, M, P)[:, :3]
        deep = under = far = low = 0.0
        for x, is_hand in zip(X, hand):
            v = Vector(x)
            q, nrm, _, d = T.find_nearest(v)
            if q is None:
                continue
            sd = d if (v - q).dot(nrm) >= 0 else -d
            deep += max(0.0, clear * L - sd)
            far += max(0.0, sd - 0.03 * L)
            z = back(x[1])
            if z is not None:
                low += max(0.0, z - x[2])
            h = T.ray_cast(Vector((x[0], x[1], x[2] + 1e-4 * L)), Vector((0, 0, 1)))
            if h[0] is not None:  # something of the body above it: the flank may be, not the rump or tail
                under += min(0.2 * L, h[3]) * (1.0 if x[1] > y0 else 0.15)
        past = float(np.maximum(0.0, -X[:, 0] - 0.01 * L).sum())
        # the hand under the arm's feathers: how far out past their sheet it lies, where they overlap
        A, H = X[~hand], X[hand]
        up = np.array((pb[f'{wing[1]}.L'].matrix.to_3x3() @ Vector(rig.data.bones[f'{wing[1]}.L']['face'])).normalized())
        H = H[H[:, 1] < np.percentile(A[:, 1], 85)]
        over = float(np.maximum(0.0, (H - A.mean(0)) @ up + 0.01 * L).sum()) if len(H) else 0.0
        # the back between the two wings, behind the body's middle: how far their inner edges stop short of it
        gap, n = 0.0, 0
        for y in np.arange(y0, X[:, 1].max() - 0.05 * L, 0.03 * L):
            row = X[np.abs(X[:, 1] - y) < 0.03 * L]
            if len(row) > 3:
                gap, n = gap + max(0.0, float(row[:, 0].min()) - 0.005 * L), n + 1
        stray = sum(((v - v0) / (hi - lo)) ** 2 for v, v0, (_, _, lo, hi) in zip(vals, start, fit))
        return float((6 * deep + 6 * under + 3 * past + 3 * far + 0.5 * low + 4 * over) / (len(X) * L)
                     + gap / max(1, n) / L + 0.03 * stray)
    first = score(start)
    names_ = [n for n, *_ in FIT]
    best, vals = first, start
    for elbow in (10, 20, 30):
        for rise in (slope - 8, slope + 8):
            v0 = list(start)
            v0[names_.index('elbow')], v0[names_.index('rise')] = elbow, rise
            c0 = score(v0)
            step = [(hi - lo) / 5 for _, _, lo, hi in fit]
            for r in range(rounds):
                for k, (_, _, lo, hi) in enumerate(fit):
                    for sg in (1, -1):
                        while True:
                            t = list(v0)
                            t[k] = max(lo, min(hi, t[k] + sg * step[k]))
                            if t[k] == v0[k]:
                                break
                            c = score(t)
                            if c >= c0 - 1e-6:
                                break
                            v0, c0 = t, c
                step = [x / 2 for x in step]
            if c0 < best:
                best, vals = c0, v0
    rig['fold_fit'] = [float(v) for v in vals]
    for b in pb:
        b.matrix_basis.identity()
    bpy.context.view_layer.update()
    return round(first, 4), round(best, 4), f'back {slope:.0f}', {n: round(v, 3) for (n, *_), v in zip(FIT, vals)}


def inside(T, v):
    """Whether point `v` is inside the surface T: most of the rays out of it (left, right, up) leave
    through the skin. The nearest face's normal alone called points far off inside, where the body is
    open at the wing's root."""
    n = 0
    for d in ((1, 0, 0), (-1, 0, 0), (0, 0, 1)):
        h = T.ray_cast(v, Vector(d))
        n += h[0] is not None and h[1].dot(Vector(d)) > 0
    return n >= 2


def fit_flank(rig, body, wing, poses=(), rounds=3, sample=350, clear=0.012, trials=0):
    """fit_fold for a four-legged body: the folded wing hangs along the flank, half open, and passes
    OUTSIDE the haunch (FLANK_FIT). Scored on points spread over the wing's skin, not its vertices (the
    dragon's thigh came through the middle of a membrane with no vertex in it), against the body at rest
    and against its hind legs in each of `poses` (functions that pose the rig: a walk's and a run's
    extremes), seen from the chest, which carries the wings: how much is inside, or closer to a leg than
    `clear` body lengths; how far off the body it stands; how far under the knees it hangs; and how far
    it strays from the pose it started from. The search moves one setting at a time; `trials` more
    then move a few together, in steps that shrink, and keep what scores better (the dragon's stopped
    with its thigh through 8% of the wing and three settings at their limits)."""
    import random
    import numpy as np
    from mathutils.bvhtree import BVHTree
    pb = rig.pose.bones
    names = {g.index: g.name for g in body.vertex_groups}
    to = rig.matrix_world.inverted() @ body.matrix_world
    co = [to @ v.co for v in body.data.vertices]
    wts = [sorted(((g.weight, names[g.group]) for g in v.groups if g.weight > 0 and names[g.group] in pb), reverse=True)[:4]
           for v in body.data.vertices]
    own = [g[0][1] if g else '' for g in wts]
    winged = lambda n: n[-2:] in ('.L', '.R') and (_base(n, wing) in wing or _base(n, wing) in FAN_GROUPS)
    legs = lambda n: n.split('.')[0] in ('thigh', 'shin', 'foot', 'toe', 'pelvis')
    faces = [tuple(p.vertices) for p in body.data.polygons if not any(winged(own[i]) for i in p.vertices)]
    rear = [f for f in faces if any(legs(own[i]) for i in f)]
    T = BVHTree.FromPolygons(co, faces)
    L = max(p.y for p in co) - min(p.y for p in co)
    moved = []
    chest = rig.data.bones['chest'].matrix_local
    for pose in poses:
        pose()
        bpy.context.view_layer.update()
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        back_to = chest @ pb['chest'].matrix.inverted() @ to
        moved.append(BVHTree.FromPolygons([back_to @ v.co for v in me.vertices], rear))
        ev.to_mesh_clear()
    for b in pb:
        b.matrix_basis.identity()
    # points spread evenly over the left wing's skin past the upper arm, which grows out of the body
    body.data.calc_loop_triangles()
    tris = [tuple(t.vertices) for t in body.data.loop_triangles
            if all(own[i].endswith('.L') and winged(own[i]) and _base(own[i], wing) != wing[0] for i in t.vertices)]
    rnd = random.Random(7)
    area = [(co[j] - co[i]).cross(co[k] - co[i]).length for i, j, k in tris]
    bones = sorted({n for t in tris for i in t for _, n in wts[i]})
    bi = {n: k for k, n in enumerate(bones)}
    row = {}
    for i in {i for t in tris for i in t}:
        r = np.zeros(len(bones))
        for w, n in wts[i]:
            r[bi[n]] += w
        row[i] = r / r.sum()
    # each point carries, per bone, its weight times its place at rest (a face's point is a mix of three
    # skinned corners, so the products mix too)
    Q = np.zeros((sample, len(bones), 4))
    for q, t in enumerate(rnd.choices(tris, area, k=sample)):
        u, v = rnd.random(), rnd.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        for i, f in zip(t, (1 - u - v, u, v)):
            Q[q] += f * np.outer(row[i], (*co[i], 1.0))
    inv = [rig.data.bones[n].matrix_local.inverted() for n in bones]
    knee = 0.9 * rig.data.bones['shin.L'].head_local.z
    y1, y2 = rig.data.bones[f'{wing[0]}.L'].head_local.y, rig.data.bones['tail.1'].head_local.y
    top = []
    for y in np.arange(y1 + 0.3 * (y2 - y1), y2, 0.02 * L):
        h = T.ray_cast(Vector((0.02 * L, y, 10 * L)), Vector((0, 0, -1)))
        if h[0] is not None:
            top.append((y, h[0].z))
    slope = math.degrees(math.atan2(top[-1][1] - top[0][1], top[-1][0] - top[0][0])) if len(top) > 2 else -10.0
    base = lambda n: slope if n == 'rise' else 0.0
    fit = [(n, base(n) + a + (b - a) * FOLD_OPEN, base(n) + lo, base(n) + hi) for n, a, b, lo, hi in FLANK_FIT]
    start = [v for _, v, *_ in fit]

    def score(vals, tell=False):
        rig['fold_fit'] = [float(v) for v in vals]
        fold_wings(rig, bones=wing)
        M = np.array([np.array(pb[n].matrix @ k) for n, k in zip(bones, inv)])
        X = np.einsum('qbj,bij->qi', Q, M)[:, :3]
        deep = near = far = low = 0.0
        hits = 0
        for x in X:
            v = Vector(x)
            d = T.find_nearest(v)[3] or 0.0
            if inside(T, v):
                deep += 0.01 * L + d
                hits += 1
            else:
                far += max(0.0, d - 0.06 * L)
            worst = 0.0
            for K in moved:
                q, _, _, d = K.find_nearest(v, 0.25 * L)
                if q is not None:
                    worst = max(worst, clear * L + d if inside(K, v) else clear * L - d)
            near += worst
            hits += worst > clear * L
            low += max(0.0, knee - x[2])
        past = float(np.maximum(0.0, 0.015 * L - X[:, 0]).sum())  # short of the spine, where the other wing is
        stray = sum(((v - v0) / (hi - lo)) ** 2 for v, v0, (_, _, lo, hi) in zip(vals, start, fit))
        if tell:
            return f'{100 * hits / len(X):.0f}% in the body or a moving leg'
        return float((6 * deep + 6 * near + 10 * past + 2 * far + 4 * low) / (len(X) * L) + 0.03 * stray)
    v0, c0 = list(start), score(start)
    first, was = c0, score(start, tell=True)
    step = [(hi - lo) / 5 for _, _, lo, hi in fit]
    for r in range(rounds):
        for k, (_, _, lo, hi) in enumerate(fit):
            for sg in (1, -1):
                while True:
                    t = list(v0)
                    t[k] = max(lo, min(hi, t[k] + sg * step[k]))
                    if t[k] == v0[k]:
                        break
                    c = score(t)
                    if c >= c0 - 1e-6:
                        break
                    v0, c0 = t, c
        step = [x / 2 for x in step]
    for i in range(trials):
        size = 0.25 * (0.1 ** (i / trials))
        t = list(v0)
        for k in rnd.sample(range(len(fit)), rnd.choice((1, 2, 2, 3, 4))):
            _, _, lo, hi = fit[k]
            t[k] = max(lo, min(hi, t[k] + rnd.gauss(0, size) * (hi - lo)))
        c = score(t)
        if c < c0:
            v0, c0 = t, c
    now = score(v0, tell=True)
    rig['fold_fit'] = [float(v) for v in v0]
    for b in pb:
        b.matrix_basis.identity()
    bpy.context.view_layer.update()
    return round(first, 4), round(c0, 4), f'{was} -> {now}', f'back {slope:.0f}', {n: round(v, 3) for (n, *_), v in zip(fit, v0)}


FOLD_LIFT = 10  # degrees the wing is held up while it folds flat, its face turned to look up (the mesh's
# is pitched back): folded as it was spread, a gull's wingtips dragged past its feet and rose through its tail
FOLD_DIP = 12  # degrees the hand's tip dips under the arm's feathers half way through a fold
# the arm bone each fan's feathers go with, and which way round each of the arm's joints goes, seen
# from above on the left wing (+ is the tip swinging back): the arm back, the forearm forward, the hand back
FAN_STAGE = {'ter': 'arm', 'sec': 'forearm', 'pri': 'hand'}
HINGE_WAY = {'upper_arm': 1, 'forearm': -1, 'hand': 1, 'wing.1': 1, 'wing.2': -1, 'wing.3': 1}


def _measured(rig, bones=WING_BONES):
    """Whether the wing folds by its own measured face (wing_faces, fold_targets)."""
    return rig.get('fold_tip') is not None and all(
        b.get('face') is not None for b in rig.data.bones
        if b.name[-2:] in ('.L', '.R') and (b.name.split('.')[0] in FAN_GROUPS or b.name[:-2] in bones))


def fold_stages(t):
    """How far each part of a measured fold has gone at `t` (0 spread, 1 folded). The joints are a
    linkage and go nearly together, the hand leading; the wing folds FLAT, held up and level, and
    only then rolls down against the flank ('roll'). Rolled while the arm was still coming in,
    its tips swept past the feet and rose through the tail."""
    return {'hand': _ramp(t, 0.0, 0.62), 'forearm': _ramp(t, 0.04, 0.66), 'arm': _ramp(t, 0.06, 0.7), 'roll': _ramp(t, 0.55, 1.0)}


def _hinge(q, face, way):
    """A wing joint's whole turn `q` as (the rest of it, its angle about the wing's own face): the
    angle going round the `way` the joint bends. A slerp of a turn near 180 degrees takes
    whichever way round is a hair shorter, out of the wing's plane: the hand swung over the arm,
    and feathers flipped."""
    from mathutils import Quaternion
    n = Vector(face)
    a = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(n), q.w)
    a = (a + math.pi) % (2 * math.pi) - math.pi
    if way and a * way < 0 and abs(a) > math.pi / 2:
        a += 2 * math.pi * way
    return q @ Quaternion(n, a).inverted(), a


def _part_fold(rig, bones, full, st):
    """A partial fold in the wing's own plane (measured: wing_faces). The arm's joints hinge about
    the wing's face, each by its stage. The feathers are a linkage: whatever the arm is doing,
    each one's direction in the wing's plane goes from its spread one to its folded one, so the
    secondaries point back all the way. (Turned by their own share of the fold, they swung out
    past the wrist whenever the elbow was ahead of the shoulder.) The hand dips FOLD_DIP on the
    way, to pass under the arm's feathers."""
    from mathutils import Quaternion
    pb = rig.pose.bones
    f_of = lambda g: max(0.0, min(1.0, st[g]))
    arm = dict(zip(bones[:3], ('arm', 'forearm', 'hand')))
    for s, m in (('L', 1), ('R', -1)):
        now = end = 0.0
        at = {}  # each arm bone's turn in the plane so far, and folded
        for b, g in arm.items():
            n = f'{b}.{s}'
            face = rig.data.bones[n]['face']
            rest, a = _hinge(full[n], face, m * HINGE_WAY.get(b, 0))
            f = f_of(g)
            now, end = now + a * f, end + a
            at[g] = (now, end)
            hinge = Quaternion(Vector(face), a * f)
            if g == 'arm':  # flat, held up and level, then in ONE turn down against the flank: eased as
                # two (the lift let go while the roll came on) the tips swung down between them
                up = _ramp((f_of('arm') + f_of('forearm') + f_of('hand')) / 3, 0.0, 0.35)
                # the wing's face (the forearm's, its middle) turned to look up, a little raised
                # (FOLD_LIFT), on top of the arm's own turn
                fb = rig.data.bones[f'{bones[1]}.{s}']
                now_up = fb.matrix_local.to_3x3() @ Vector(fb['face'])
                want = Vector((-m * math.sin(math.radians(FOLD_LIFT)), 0, math.cos(math.radians(FOLD_LIFT))))
                own = rig.data.bones[n].matrix_local.to_quaternion()
                flat = own.inverted() @ Quaternion().slerp(now_up.rotation_difference(want), up) @ own @ hinge
                pb[n].rotation_quaternion = flat.slerp(rest @ hinge, f_of('roll'))
                continue
            r = Quaternion().slerp(rest, f) @ hinge
            if g == 'hand':
                r = r @ Quaternion(Vector(face).cross(Vector((0, 1, 0))), math.radians(FOLD_DIP) * math.sin(math.pi * f))
            pb[n].rotation_quaternion = r
        for n, q in full.items():
            base = _base(n, bones)
            if not n.endswith(f'.{s}') or base in arm:
                continue
            g = FAN_STAGE.get(base, 'hand')
            face = rig.data.bones[n]['face']
            rest, a = _hinge(q, face, 0)
            f, (p_now, p_end) = f_of(g), at[g]
            a += 2 * math.pi * round(-(p_end + a) / (2 * math.pi))  # its whole turn, body and all: the short way
            pb[n].rotation_quaternion = Quaternion().slerp(rest, f) @ Quaternion(Vector(face), (p_end + a) * f - p_now)


def _laid_fold(rig, bones, full, st):
    """A partial fold laid out FLAT and then rolled down, for a wing whose parts do not lie in one
    plane at rest (rig['fold_lay']): a dragon's upper arm slopes down from its shoulder and its
    forearm up from the elbow, their faces 40 degrees and more apart, and hinged about them
    (_part_fold) the forearm tipped over as the elbow bent and swept the wingtips through the
    ground. Here every bone's face is turned up (FOLD_LIFT) and its HEADING, seen from above, goes
    the short way from its spread one to its folded one by its stage: the arm back, the forearm
    forward, the hand back, the feathers or fingers back all along. The spread pose eases into that,
    and that into the folded one as it rolls down."""
    from mathutils import Matrix, Quaternion
    pb = rig.pose.bones
    f_of = lambda g: max(0.0, min(1.0, st[g]))
    group = dict(zip(bones, ('arm', 'forearm', 'hand', 'hand')))
    level = _ramp((f_of('arm') + f_of('forearm') + f_of('hand')) / 3, 0.0, 0.35)
    bpy.context.view_layer.update()
    to = {n: pb[n].matrix.to_3x3().col[1].copy() for n in full}  # as it is posed now: folded
    lift = math.radians(FOLD_LIFT)
    # held up at the back while it swings in, on a body whose haunches stand as high as its shoulders
    # (rig['fold_rise'], degrees): laid level, the dragon's wing cut through its haunch half way
    rise = Quaternion((1, 0, 0), math.radians(rig['fold_rise'])) if rig.get('fold_rise') else None
    done = {}
    order = sorted(full, key=lambda n: len(rig.data.bones[n].parent_recursive))
    for n in order:
        b = rig.data.bones[n]
        m = 1 if n.endswith('.L') else -1
        g = group.get(_base(n, bones)) or FAN_STAGE.get(_base(n, bones), 'hand')
        f = f_of(g)
        at = lambda d: math.atan2(d.y, m * d.x)
        h0, h1 = at(b.matrix_local.to_3x3().col[1]), at(to[n])
        h = h0 + ((h1 - h0 + math.pi) % (2 * math.pi) - math.pi) * f
        out, up = Vector((m * math.cos(lift), 0, math.sin(lift))), Vector((-m * math.sin(lift), 0, math.cos(lift)))
        y = out * math.cos(h) + Vector((0, 1, 0)) * math.sin(h)
        if g == 'hand':  # under the arm's on the way
            q = Quaternion(y.cross(up), -math.radians(FOLD_DIP) * math.sin(math.pi * f))
            y, up = q @ y, q @ up
        if rise:
            y, up = rise @ y, rise @ up
        fa, e = Vector(b['face']), Vector((0, 1, 0))
        R = Matrix((y.cross(up), y, up)).transposed() @ Matrix((e.cross(fa), e, fa))
        done[n] = R
        rest = b.matrix_local.to_3x3()
        if b.parent is not None:
            p = b.parent
            rest = done.get(p.name, p.matrix_local.to_3x3()) @ p.matrix_local.to_3x3().inverted() @ rest
        flat = (rest.inverted() @ R).to_quaternion()
        pb[n].rotation_quaternion = Quaternion().slerp(flat, level).slerp(full[n], f_of('roll'))


def fold_wings(rig, amount=1.0, droop=65, bones=WING_BONES, tilt=0.3, stages=None):
    """Fold both wings against the body (amount 0 spread .. 1 folded). Each bone is AIMED,
    leading edge up, so the wing lies against the flank. With rig['fold_tip'] (fold_targets),
    the perched fold: the hand and every feather aimed at a point over the tail's middle, the
    stack closed into one blade. Without, the old fold (FOLD_DIRS): every feather fan bone
    (ter, sec, pri) points back along the body, stacked a little lower each. A partial fold
    eases each bone from rest; `stages` gives a group its own amount ('arm', 'forearm', 'hand',
    'fan'), for folding in order. `droop` is unused (kept for callers)."""
    from mathutils import Quaternion
    pb = rig.pose.bones
    groups = ('arm', 'forearm', 'hand', 'hand')
    full, group = {}, {}
    for s in 'LR':
        m = 1 if s == 'L' else -1
        names = [f'{b}.{s}' for b in bones]
        fans = [b.name for b in rig.data.bones if b.name.endswith(f'.{s}') and b.name.split('.')[0] in FAN_GROUPS]
        for n in names + fans:
            pb[n].rotation_mode = 'QUATERNION'
            pb[n].rotation_quaternion = (1, 0, 0, 0)
        bpy.context.view_layer.update()
        if rig.get('fold_tip') is not None and len(names) >= 4:
            _fold_new(rig, pb, s, m, names, fans, tilt, full, group)
            continue
        dirs = FOLD_DIRS[:3] + (BAT_FINGER,) if rig.get('fold_z') else FOLD_DIRS
        for n, d, g in zip(names, dirs, groups):
            _aim(pb, n, d, m, tilt)
            full[n], group[n] = pb[n].rotation_quaternion.copy(), g
        # stacked from the tip inward, each a little lower than the one outside it: the
        # outermost primary just under the finger, the tertial lowest. (Stacked in name order,
        # the primaries pointed 6 to 9 degrees under the finger and the tip fanned open.)
        order = {'pri': 0, 'sec': 1, 'ter': 2}
        # each aimed with its z the folded wing's outward face (normal): aimed leading edge up, as
        # the perched fold first had them, every membrane stood out from the flank like a shelf
        for k, n in enumerate(sorted(fans, key=lambda n: (order[n.split('.')[0]], -int(n.split('.')[1]))), 1):
            _aim(pb, n, (-0.04, 0.99, -0.02 - FAN_STEP * k), m, tilt, normal=True)
            full[n], group[n] = pb[n].rotation_quaternion.copy(), 'fan'
    st = stages or {}
    if _measured(rig, bones):
        # a clip's own stages (a landing's) say when; how far each part has gone is the linkage's
        if st and 'roll' not in st:
            amount, st = sum(st[g] for g in ('arm', 'forearm', 'hand')) / 3, None
        return (_laid_fold if rig.get('fold_lay') else _part_fold)(rig, bones, full, st or fold_stages(amount))
    for n, q in full.items():
        f = st.get(group[n], amount)
        if f < 1.0:
            pb[n].rotation_quaternion = Quaternion((1, 0, 0, 0)).slerp(q, max(0.0, f))


def stretch_wings(rig, amount=1.0, bones=WING_BONES):
    """Beyond the mesh's spread pose (Tonio: in flight the wings stretch a bit past it): the
    elbow and wrist opened, the primaries reaching out and fanned apart, the secondaries
    spread. The rig's reference pose is the mesh's, a little folded, so there is room."""
    pb = rig.pose.bones
    for s, m in (('L', 1), ('R', -1)):
        ua, fa, ha, fi = (f'{b}.{s}' for b in bones)
        rk.world_rotation(pb[ua], (0, 0, 1), -m * 5 * amount, add=True)
        rk.world_rotation(pb[fa], (0, 0, 1), m * 9 * amount, add=True)
        rk.world_rotation(pb[ha], (0, 0, 1), -m * 12 * amount, add=True)
        rk.world_rotation(pb[fi], (0, 0, 1), -m * 6 * amount, add=True)
        for n, k in _pris(pb, s):
            rk.world_rotation(pb[n], (0, 0, 1), -m * 4 * k * amount, add=True)
        for k in (1, 2, 3):
            n = f'sec.{k}.{s}'
            if n in pb:
                rk.world_rotation(pb[n], (0, 0, 1), -m * 2 * (k - 2) * amount, add=True)


def close_fans(rig, amount):
    """The feathers' fans partly closed (an upstroke): each primary swung toward the hand, each
    secondary toward the forearm's root."""
    pb = rig.pose.bones
    for s, m in (('L', 1), ('R', -1)):
        for n, k in _pris(pb, s):
            rk.world_rotation(pb[n], (0, 0, 1), -m * 10 * k * amount, add=True)
        for k in (1, 2, 3):
            n = f'sec.{k}.{s}'
            if n in pb:
                rk.world_rotation(pb[n], (0, 0, 1), m * 8 * amount, add=True)


def _ramp(t, a, b):
    return rk.smooth(min(1.0, max(0.0, (t - a) / (b - a))))


def pose_fold(rig, controls, t, timing=None, bones=WING_BONES):
    """Folding, once: flat first, the hand leading and its feathers pointing back all the way, then
    down against the flank (fold_stages); the body settles a little. An unmeasured wing (no
    wing_faces) closes its fans first, then the hand, the elbow and the arm."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    fold_wings(rig, bones=bones, stages=fold_stages(t) if _measured(rig, bones) else
               {'fan': _ramp(t, 0.0, 0.55), 'hand': _ramp(t, 0.1, 0.65), 'forearm': _ramp(t, 0.2, 0.75), 'arm': _ramp(t, 0.3, 1.0)})
    pb = rig.pose.bones
    rk.world_offset(pb['pelvis'], (0, 0, -0.01 * rig.dimensions.z * math.sin(math.pi * t)))


def pose_unfold(rig, controls, t, timing=None, bones=WING_BONES):
    """Unfolding, once: the fold run back, so the wing lifts off the flank and opens flat (an
    unmeasured one swings the arm out, then the elbow and the hand, the fans last); the wings
    stretch past the spread pose and settle into it."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    fold_wings(rig, bones=bones, stages=fold_stages(1 - _ramp(t, 0.0, 0.8)) if _measured(rig, bones) else {'arm': 1 - _ramp(t, 0.0, 0.5), 'forearm': 1 - _ramp(t, 0.1, 0.6),
                                         'hand': 1 - _ramp(t, 0.2, 0.7), 'fan': 1 - _ramp(t, 0.3, 0.75)})
    stretch_wings(rig, math.sin(math.pi * min(1.0, max(0.0, (t - 0.55) / 0.45))), bones=bones)


def pose_take_off(rig, controls, t, timing=None):
    """Taking off, once: a crouch with the wings opening, a spring off both feet into a big
    downstroke with the wings stretched, the legs tucking up; ends in the flap's first pose."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    h = rig.dimensions.z
    crouch = _ramp(t, 0.0, 0.25) * (1 - _ramp(t, 0.3, 0.42))
    spring = _ramp(t, 0.3, 0.55)
    for c in controls.values():
        Lg = c['length']
        for k in ('joint', 'paw', 'toe'):
            c[k].location = c['rest'][k] + Vector((0, 0, 0))
    tuck_legs(controls, _ramp(t, 0.5, 0.9))
    rk.world_offset(pb['pelvis'], (0, 0, h * (-0.08 * crouch + 0.25 * spring)))
    rk.world_rotation(pb['spine.1'], (1, 0, 0), -10 * crouch + 6 * spring, add=True)
    fold_wings(rig, stages={'arm': 1 - _ramp(t, 0.0, 0.3), 'forearm': 1 - _ramp(t, 0.05, 0.35),
                            'hand': 1 - _ramp(t, 0.1, 0.4), 'fan': 1 - _ramp(t, 0.15, 0.45)})
    beat = _ramp(t, 0.3, 0.6)
    up = (1 - _ramp(t, 0.6, 1.0))
    for s, m in (('L', 1), ('R', -1)):
        n = f'upper_arm.{s}'
        rk.world_rotation(pb[n], (0, 1, 0), m * (-50 * (1 - beat) * _ramp(t, 0.15, 0.3) + 40 * beat * up - 45 * _ramp(t, 0.75, 1.0)), add=True)
    stretch_wings(rig, _ramp(t, 0.3, 0.5))


def pose_land(rig, controls, t, timing=None):
    """Landing, once: wings high and stretched to brake, the body pitched up, the legs
    reaching down and forward, a touch-down with the knees giving, then the wings fold."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    h = rig.dimensions.z
    air = 1 - _ramp(t, 0.35, 0.5)
    tuck_legs(controls, 0.4 * (1 - _ramp(t, 0.0, 0.3)))
    give = math.sin(math.pi * min(1.0, max(0.0, (t - 0.45) / 0.25)))
    rk.world_offset(pb['pelvis'], (0, 0, h * (0.2 * air - 0.06 * give)))
    rk.world_rotation(pb['spine.1'], (1, 0, 0), -14 * air, add=True)
    for s, m in (('L', 1), ('R', -1)):
        rk.world_rotation(pb[f'upper_arm.{s}'], (0, 1, 0), m * (-35 * air), add=True)
        rk.world_rotation(pb[f'upper_arm.{s}'], (0, 0, 1), m * (-10 * air), add=True)
    stretch_wings(rig, air)
    if t > 0.55:
        fold_wings(rig, stages={'fan': _ramp(t, 0.55, 0.85), 'hand': _ramp(t, 0.6, 0.9),
                                'forearm': _ramp(t, 0.65, 0.95), 'arm': _ramp(t, 0.7, 1.0)})


# ---------------------------------------------------------------- hanging (a bat)
#
# A bat rests hanging head down from its feet (Tonio: "the idle pose should likely be hanging
# upside-down"). Each clip poses the body in its own frame first (folded wings, legs), then
# _hang_place turns the whole of it about the grip, the point between its feet, and lifts it:
# the pelvis turned and moved, every leg target carried with it. Anything added on the child
# bones afterwards (breathing, the head) stays in the body's frame, since rk.world_rotation
# turns about the rest axes.

HANG_HEAD = (14, 10, 10, 10, 16)  # degrees the neck bones and the head bend toward the belly while hanging, so the face looks out
HANG_FEET = 0.45  # the hanging feet's distance from the middle, a share of the standing feet's


def _hang_turn(u, sway=0.0):
    """The body's turn from its own frame (u 0) to hanging head down (u 1): half a turn about the
    axis between the tail and up, so the tail ends up, the nose down and the belly forward (-y):
    it faces the way it flew. Partway it is a cartwheel, as bats land on a ceiling. `sway` (deg)
    swings the hanging body about the grip, side to side."""
    from mathutils import Quaternion
    q = Quaternion(Vector((0, 1, 1)).normalized(), math.pi * u)
    if sway:
        q = Quaternion(Vector((0, 1, 0)), math.radians(sway)) @ q
    return q


def hang_grip(rig, controls, body=None):
    """Where a hanging bat's feet grip, in the body's frame at rest: between the feet, as far back
    as the toes and level with the body's centre of mass (from `body`'s vertices, else the
    pelvis), so it hangs plumb. Kept on the rig as rig['hang_grip']; returns it."""
    toes = [c['rest']['toe'] for c in controls.values()]
    y = max(t.y for t in toes)
    if body is not None:
        mw = body.matrix_world
        zs = [(mw @ v.co).z for v in body.data.vertices]
        z = sum(zs) / len(zs)
    else:
        z = rig.data.bones['pelvis'].head_local.z
    rig['hang_grip'] = (0.0, y, z)
    return Vector(rig['hang_grip'])


def _hang_legs(rig, controls, amount=1.0):
    """The legs of a hanging bat, in the body's frame: drawn in toward the middle and up level
    with the grip, so they run straight out of the rump along the body's length, the ball of each
    foot at the grip and the toes hooked over toward the belly. Eased from where the targets are
    by `amount`."""
    G = Vector(rig['hang_grip'])
    b = rig.data.bones
    for c in controls.values():
        up, mid, low, dig = c['bones']
        hip = b[up].head_local
        foot = b[low].length
        rest_x = c['rest']['paw'].x
        paw = Vector((HANG_FEET * rest_x, G.y, G.z))
        d = (paw - hip).normalized()
        joint = paw - d * foot
        toe = paw + (0.4 * d + Vector((0, 0, -0.9))).normalized() * b[dig].length
        knee = hip.lerp(joint, 0.5)
        bend = c['rest']['pole'] - c['rest']['knee']
        pole = knee + bend
        for k, p in (('joint', joint), ('paw', paw), ('toe', toe), ('pole', pole)):
            c[k].location = c[k].location.lerp(p, amount)


def _hang_place(rig, controls, q, lift):
    """Carry the posed body from its own frame by the turn q about the grip, raising the grip to
    `lift` metres: the pelvis turned (on top of any turn it has) and moved so the grip stays put,
    and every leg target carried the same way."""
    from mathutils import Quaternion
    pb = rig.pose.bones
    G = Vector(rig['hang_grip'])
    Gp = Vector((G.x, G.y, G.z + lift))
    R = q.to_matrix()
    pp = pb['pelvis']
    B = pp.bone.matrix_local.to_3x3()
    h = pp.bone.head_local
    off0 = B @ Vector(pp.location)
    axis, ang = q.to_axis_angle()
    pp.rotation_mode = 'QUATERNION'
    pp.rotation_quaternion = Quaternion((B.inverted() @ axis).normalized(), ang) @ pp.rotation_quaternion
    off = (Gp - h) - R @ (G - h) + R @ off0
    pp.location = B.inverted() @ off
    for c in controls.values():
        for k in ('joint', 'paw', 'toe', 'pole'):
            c[k].location = Gp + R @ (c[k].location - G)


def _hang_head(rig, amount=1.0):
    """The neck and head bent toward the belly (HANG_HEAD), shared evenly over the neck bones."""
    pb = rig.pose.bones
    neck = sum(HANG_HEAD[:-1])
    for i in range(1, NECK_BONES + 1):
        rk.world_rotation(pb[f'neck.{i}'], (1, 0, 0), amount * neck / NECK_BONES, add=True)
    rk.world_rotation(pb['head'], (1, 0, 0), amount * HANG_HEAD[-1], add=True)


def _bat_look(rig, t, size=1.0):
    """A hanging bat's look: slow turns of the head, not a bird's snaps."""
    pb = rig.pose.bones
    yaw = size * rk.keys(t, [(0, 0), (0.15, 0), (0.3, 25), (0.45, 25), (0.6, -20), (0.78, -20), (0.92, 0), (1, 0)])
    nod = size * rk.keys(t, [(0, 0), (0.3, 6), (0.45, 6), (0.6, -4), (0.78, -4), (1, 0)])
    rk.world_rotation(pb['head'], (0, 0, 1), 0.7 * yaw, add=True)
    rk.world_rotation(pb[f'neck.{NECK_BONES}'], (0, 0, 1), 0.3 * yaw, add=True)
    rk.world_rotation(pb['head'], (1, 0, 0), nod, add=True)


def _breathe(rig, t, n=3):
    pb = rig.pose.bones
    b = math.sin(2 * math.pi * n * t)
    rk.world_rotation(pb['spine.2'], (1, 0, 0), 1.2 * b, add=True)
    pb['chest'].scale = (1 + 0.015 * (b + 1) / 2,) * 3
    return b


def pose_hang_idle(rig, controls, t, timing=None):
    """Hanging head down from its feet, the wings folded along its sides: breathing, a slow sway
    about the grip, and the head turning to look about."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    fold_wings(rig)
    _hang_legs(rig, controls)
    sway = 2.5 * math.sin(2 * math.pi * t)
    _hang_place(rig, controls, _hang_turn(1.0, sway), rig['hang_lift'])
    _breathe(rig, t)
    _hang_head(rig)
    _bat_look(rig, t)


def pose_hang_unfold(rig, controls, t, timing=None, bones=WING_BONES):
    """Hanging, the wings unfold: the arm swings out, then the forearm and the hand open, the
    fingers spread last; they stretch past the spread pose and settle into it."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    fold_wings(rig, bones=bones, stages={'arm': 1 - _ramp(t, 0.0, 0.5), 'forearm': 1 - _ramp(t, 0.1, 0.6),
                                         'hand': 1 - _ramp(t, 0.2, 0.7), 'fan': 1 - _ramp(t, 0.3, 0.75)})
    stretch_wings(rig, math.sin(math.pi * min(1.0, max(0.0, (t - 0.55) / 0.45))), bones=bones)
    _hang_legs(rig, controls)
    _hang_place(rig, controls, _hang_turn(1.0), rig['hang_lift'])
    _breathe(rig, t, 1)
    _hang_head(rig)


def pose_hang_fold(rig, controls, t, timing=None, bones=WING_BONES):
    """Hanging, the wings fold: the fingers close first, then the hand comes back, the forearm
    folds forward along the side and the arm draws in last; a little swing as they settle."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    fold_wings(rig, bones=bones, stages=fold_stages(t))
    _hang_legs(rig, controls)
    _hang_place(rig, controls, _hang_turn(1.0, 3 * math.sin(math.pi * t) * (1 - t)), rig['hang_lift'])
    _breathe(rig, t, 1)
    _hang_head(rig)


def _drop(t, t0=0.42, t1=0.66, tau=0.06):
    """A drop with weight, as a share of the height it starts from: held until t0, then falling
    (a parabola: it speeds up as a falling body does) to flight height at t1, where the wings catch
    it. It sinks on below for a moment (going on at the speed it arrived with) and comes back up.
    The take-off's drop had been a smooth ramp, and Tonio found it weightless."""
    if t <= t0:
        return 1.0
    if t <= t1:
        return 1.0 - ((t - t0) / (t1 - t0)) ** 2
    u = t - t1
    return -2.0 / (t1 - t0) * u * math.exp(-u / tau)


def pose_hang_take_off(rig, controls, t, timing=None):
    """From hanging folded into flight, once: it lets go and falls, gathering speed, the wings
    opening as it falls, the body turning back out of the hang (the landing's cartwheel undone)
    and the wings up; a big downstroke catches it at the bottom, it sinks a little past flight
    height and recovers, and it ends in the flap's first pose."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    pb = rig.pose.bones
    # the wings open late, mostly as it falls (Tonio: unfold a little later), and are open by the
    # downstroke that catches it
    fold_wings(rig, stages={'arm': 1 - _ramp(t, 0.25, 0.5), 'forearm': 1 - _ramp(t, 0.3, 0.55),
                            'hand': 1 - _ramp(t, 0.35, 0.58), 'fan': 1 - _ramp(t, 0.4, 0.62)})
    stretch_wings(rig, _ramp(t, 0.5, 0.65) * (1 - _ramp(t, 0.8, 1.0)))
    hang = 1 - _ramp(t, 0.42, 0.75)
    _hang_legs(rig, controls, hang)
    # the wings up as it falls, a big downstroke where it is caught, then up into the flap's first
    # pose (its top)
    arm = rk.keys(t, [(0.0, 0), (0.42, 0), (0.56, -35), (0.68, 45), (1.0, -45)])
    for s, m in (('L', 1), ('R', -1)):
        rk.world_rotation(pb[f'upper_arm.{s}'], (0, 1, 0), m * arm, add=True)
    _hang_place(rig, controls, _hang_turn(hang), rig['hang_lift'] * _drop(t))
    _hang_head(rig, hang)


def _swoop(t, dive=0.2, low=0.15, top=0.55):
    """The landing's height, as a share of the perch's: it dives a little first (gathering speed,
    `dive` of the perch's height, lowest at `low`), then swoops up, fast at first and slowing as
    it climbs, to arrive at the grip with almost no speed left at `top`. Raised on a smooth ramp it
    had seemed weightless (Tonio: build up speed before landing)."""
    if t <= low:
        return -dive * rk.smooth(t / low)
    if t >= top:
        return 1.0
    sv = (t - low) / (top - low)
    return -dive + (1 + dive) * rk.smooth(rk.warp(sv, 0.3))


def pose_hang_land(rig, controls, t, timing=None):
    """From flight up onto the perch, once: a downstroke into a short dive, then a swoop up with
    the wings stretched high to brake, the cartwheel head down (the turn about the tail-and-up
    axis) at the top of the climb with the legs reaching back to the grip; it hangs and folds."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    pb = rig.pose.bones
    if t > 0.6:
        fold_wings(rig, stages={'fan': _ramp(t, 0.6, 0.85), 'hand': _ramp(t, 0.65, 0.9),
                                'forearm': _ramp(t, 0.7, 0.95), 'arm': _ramp(t, 0.75, 1.0)})
    air = 1 - _ramp(t, 0.45, 0.65)
    # from the flap's top, a downstroke into the dive, then the wings held up high to brake
    arm = rk.keys(t, [(0.0, -45), (0.08, 40), (0.2, -35), (0.45, -35), (0.65, 0)])
    for s, m in (('L', 1), ('R', -1)):
        rk.world_rotation(pb[f'upper_arm.{s}'], (0, 1, 0), m * arm, add=True)
    stretch_wings(rig, air)
    turn = _ramp(t, 0.25, 0.6)
    _hang_legs(rig, controls, _ramp(t, 0.2, 0.5))
    swing = 6 * math.sin(math.pi * min(1.0, max(0.0, (t - 0.6) / 0.4))) * (1 - t)
    _hang_place(rig, controls, _hang_turn(turn, swing), rig['hang_lift'] * _swoop(t))
    _hang_head(rig, turn)


def hang_measure(rig, controls, body, clearance=0.03):
    """How high the grip goes: high enough that the hanging body's lowest point is `clearance`
    of its length above the ground at the model's origin. Posed once (the idle's first frame),
    the mesh evaluated, the lift corrected; kept as rig['hang_lift'] and returned."""
    L = rig.dimensions.y
    rig['hang_lift'] = 0.0
    pose_hang_idle(rig, controls, 0.0)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    m = ev.to_mesh()
    low = min((ev.matrix_world @ v.co).z for v in m.vertices)
    ev.to_mesh_clear()
    rig['hang_lift'] = clearance * L - low
    rk.reset_pose(rig)
    rk.stand_still(controls)
    return rig['hang_lift']


# ---------------------------------------------------------------- crawling (a bat on the ground)
# A bat on the ground crawls on its wrists (the thumbs) and its feet. The wings stay folded: each
# wrist is planted ahead of its shoulder and out to the side, the elbow raised high over the back,
# the folded hand running back up the forearm and the finger lying back along the flank. The hind
# feet splay out behind, knees up, toes back (a bat's legs are turned round). The limbs go in a
# lateral sequence, as a lizard's: a foot, then the wrist on its side, then the other foot and
# wrist. The body is low, swings away from the lifted limbs, bends side to side and surges
# forward with each wrist's pull.

CRAWL_DUTY = 0.7     # the share of the cycle each limb is planted: three on the ground, mostly
CRAWL_DOWN = {'FL': 0.25, 'HL': 0.0, 'FR': 0.75, 'HR': 0.5}  # each limb's touchdown in the cycle
CRAWL_WRIST = (0.12, -0.12)  # the planted wrist's middle: beside the chest just ahead of the shoulder, shares of the arm's reach (out wide, at 0.35, the arm stuck out and the membrane hung under it like a cape)
CRAWL_FOOT = (0.45, 0.2)     # the planted ankle's middle: out and behind the hip, shares of the leg's length
CRAWL_TOES = 1       # which way the toes point: 1 back, a bat's (it hangs by them); -1 forward, a pterosaur's
CRAWL_ELBOW = (0.3, 1.0, 0.5)  # the way the elbow bends (the left's; x mirrored): back along the flank, a little out and up
CRAWL_KNEE = (0.6, 0.3, 1.0)     # the way the knee bends: up and out
CRAWL_CLEAR = 0.04   # the belly's height off the ground, a share of the body's length
CRAWL_UP = (0.12, 0.7, 0.7)  # which way a pterosaur's folded wing finger points from its planted wrist (rig['crawl_up'])
# a pterosaur's stance (rig_bird REST=crawl puts these in place of the bat's above)
PTEROSAUR = {'CRAWL_TOES': -1, 'CRAWL_FOOT': (0.2, 0.25), 'CRAWL_KNEE': (0.3, -0.6, 0.6), 'CRAWL_WRIST': (0.32, -0.12), 'CRAWL_UP': (0.45, 0.55, 0.8)}
CRAWL_FLANK = 0.8  # where the folded finger lies: the rump's side, a share of the shoulder's distance from the middle
CRAWL_LOW = 0.3    # how far below the shoulder the folded finger and membrane lie along the flank, a share of the arm's reach
                   # (at 0.1, the top of the back: with the planted hand low, the finger climbed to it and the
                   # membrane between them stood up behind the elbow like a fin)


def _left(d, m):
    """A direction as the left wing's (x mirrored for the right), as _aim takes it."""
    return Vector((m * d.x, d.y, d.z))


def crawl_timing(controls, fps=30, frames=16):
    """A small bat's crawl: strides of 0.7 of a hind leg (their short legs set the stride), quick."""
    leg = sum(c['length'] for c in controls.values()) / len(controls)
    stride = 0.7 * leg
    cycle = frames / fps
    return {'stride': stride, 'frames': frames, 'cycle': cycle, 'speed': stride / cycle}


def _crawl_step(u, stride, lift):
    """A limb's place along its stride (+ back, as the ground goes by) and its height, u the phase
    since touchdown: planted for CRAWL_DUTY, sliding back; then lifted and carried forward."""
    if u < CRAWL_DUTY:
        return (-0.5 + u / CRAWL_DUTY) * stride, 0.0, 0.0
    s = (u - CRAWL_DUTY) / (1 - CRAWL_DUTY)
    return (0.5 - rk.smooth(s)) * stride, math.sin(math.pi * s) * lift, math.sin(math.pi * s)


def _point(pb, n, target):
    """Turn bone n by the least rotation that points it at `target` (armature space): the folded
    wing's bones below it come along as they are."""
    bpy.context.view_layer.update()
    p = pb[n]
    q = (p.tail - p.head).normalized().rotation_difference((target - p.head).normalized())
    M = (q.to_matrix() @ p.matrix.to_3x3()).to_4x4()
    M.translation = p.head
    p.matrix = M
    bpy.context.view_layer.update()


def _two_bone(S, W, a, b, pole):
    """Where the middle joint goes for a two-bone limb from S reaching W, bent toward `pole`; W
    brought in along the line if out of reach."""
    d = W - S
    n = d.normalized()
    D = min(d.length, 0.98 * (a + b))
    x = (a * a - b * b + D * D) / (2 * D)
    h = math.sqrt(max(0.0, a * a - x * x))
    p = pole - n * pole.dot(n)
    return S + n * x + p.normalized() * h, S + n * D


def crawl_measure(rig, body):
    """The belly's height at rest (the lowest of the trunk between the shoulders and the hips),
    kept as rig['crawl_belly']: how far the crawling body comes down."""
    b = rig.data.bones
    y0, y1 = b['upper_arm.L'].head_local.y, b['thigh.L'].head_local.y
    half = 0.8 * b['upper_arm.L'].head_local.x
    mw = body.matrix_world
    zs = [(mw @ v.co).z for v in body.data.vertices if abs((mw @ v.co).x) < half and y0 <= (mw @ v.co).y <= y1]
    rig['crawl_belly'] = min(zs)
    rig['crawl_wrist_z'] = rig['crawl_foot_z'] = 0.0
    return rig['crawl_belly']


def pose_crawl(rig, controls, t, timing):
    """Crawling on the wrists and feet with the wings folded (see CRAWL_DUTY). Made in place: each
    planted wrist and foot slides back at the clip's speed."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    pb = rig.pose.bones
    b = rig.data.bones
    T = timing
    stride = T['stride']
    L = b['head'].tail_local.y - b['tail.2'].tail_local.y
    fold_wings(rig)
    # the body: down near the ground, swinging away from the lifted limbs (the right ones are up
    # about t 0.2 to 0.75), surging forward as each wrist pulls, bending side to side in a wave
    # that runs from the hips to the shoulders
    drop = rig['crawl_belly'] - rig.get('crawl_clear', CRAWL_CLEAR) * abs(L)
    go = 0 if T.get('still') else 1  # still: standing on all four (pose_crawl_rest)
    sway = go * math.sin(2 * math.pi * (t - 0.225))
    surge = go * math.sin(4 * math.pi * (t - 0.35))
    rk.world_offset(pb['pelvis'], (0.15 * stride * sway, -0.08 * stride * surge, -drop + 0.03 * stride * (1 - surge)))
    hips = -7 * go * math.sin(2 * math.pi * (t - 0.6))
    chest = -9 * go * math.sin(2 * math.pi * (t + 0.15))
    rk.world_rotation(pb['pelvis'], (0, 0, 1), hips, add=True)
    rk.world_rotation(pb['pelvis'], (0, 1, 0), -3 * sway, add=True)
    rk.world_rotation(pb['spine.1'], (0, 0, 1), 0.5 * (chest - hips), add=True)
    rk.world_rotation(pb['spine.2'], (0, 0, 1), 0.5 * (chest - hips), add=True)
    # the head up to look ahead, steadied against the body's swing
    rk.world_rotation(pb['head'], (1, 0, 0), -12, add=True)
    rk.world_rotation(pb['head'], (0, 0, 1), -0.7 * chest, add=True)
    # the tail lifted clear of the ground
    rk.world_rotation(pb['tail.1'], (1, 0, 0), -10, add=True)
    rk.world_rotation(pb['tail.2'], (1, 0, 0), -10, add=True)
    # the feet: planted out behind the hips, the foot flat and pointing back and out
    for leg in ('HL', 'HR'):
        c = controls[leg]
        m = 1 if leg[1] == 'L' else -1
        up, mid, low, dig = c['bones']
        hip = b[up].head_local
        Lg = c['length']
        dy, lift, curl = _crawl_step((t - CRAWL_DOWN[leg]) % 1.0, stride, 0.3 * Lg) if go else (0.0, 0.0, 0.0)
        joint = Vector((hip.x + m * CRAWL_FOOT[0] * Lg, hip.y + CRAWL_FOOT[1] * Lg + dy, rig['crawl_foot_z'] + lift))
        fd = Vector((m * 0.35, CRAWL_TOES * 0.94, -0.05 - 0.4 * curl)).normalized()
        paw = joint + fd * b[low].length
        toe = paw + Vector((m * 0.3, CRAWL_TOES * 0.95, -0.15 - 0.6 * curl)).normalized() * b[dig].length
        knee = hip.lerp(joint, 0.5)
        size = b[mid].length
        c['joint'].location, c['paw'].location, c['toe'].location = joint, paw, toe
        c['pole'].location = knee + Vector((m * CRAWL_KNEE[0], CRAWL_KNEE[1], CRAWL_KNEE[2])).normalized() * 2.5 * size
    bpy.context.view_layer.update()
    # the wrists: the arm's two bones reach each planted wrist by IK, the elbow up over the back;
    # the folded hand comes along the forearm as it is
    for s, m in (('L', 1), ('R', -1)):
        ua, fa, ha, fi = (f'{x}.{s}' for x in WING_BONES)
        a_, b_ = b[ua].length, b[fa].length
        R = a_ + b_
        S0 = b[ua].head_local
        dy, lift, curl = _crawl_step((t - CRAWL_DOWN['F' + s]) % 1.0, stride, 0.25 * R) if go else (0.0, 0.0, 0.0)
        W = Vector((S0.x + m * (CRAWL_WRIST[0] * R + 0.1 * R * curl), S0.y + CRAWL_WRIST[1] * R + dy, rig['crawl_wrist_z'] + lift))
        S = pb[ua].head.copy()
        E, W = _two_bone(S, W, a_, b_, Vector((m * CRAWL_ELBOW[0], CRAWL_ELBOW[1], CRAWL_ELBOW[2])))
        _point(pb, ua, E)
        _point(pb, fa, W)
        if rig.get('crawl_up'):
            # a pterosaur's one long wing finger folds UP and back from the planted wrist, past the
            # elbow, its membrane closed against it (laid along the flank as a bat's, the pteranodon's
            # folded in under its belly and hung below the ground)
            d = Vector(CRAWL_UP).normalized()
            for n in (ha, fi):
                _aim(pb, n, d, m, 0.0, upper=True)
            pris = [n for n, _ in reversed(_pris(pb, s))]
            secs = sorted(x.name for x in b if x.name.endswith(f'.{s}') and x.name.split('.')[0] == 'sec')[::-1]
            for k, n in enumerate(pris + secs, 1):
                _aim(pb, n, d + Vector((FOLD_DEPTH * k, 0, 0)), m, 0.0, normal=True)
            _aim(pb, f'ter.1.{s}', (0.0, 0.9, 0.3), m, 0.0, normal=True)
            continue
        # the finger laid back onto the flank, toward the side of the rump; the hand's membrane
        # (its fan bones) closed onto it in a stack, each a little further out
        hip = b[f'thigh.{s}'].head_local
        rump = pb['pelvis'].matrix @ (pb['pelvis'].bone.matrix_local.inverted() @ Vector((CRAWL_FLANK * S0.x, hip.y, S0.z - CRAWL_LOW * R)))
        _aim(pb, fi, _left(rump - pb[fi].head, m), m, 0.3)
        fd = _left(pb[fi].tail - pb[fi].head, m).normalized()
        for k, (n, _) in enumerate(reversed(_pris(pb, s))):
            _aim(pb, n, fd + Vector((FOLD_DEPTH * (k + 1), 0, -FAN_STEP * (k + 1))), m, 0.3, normal=True)
        # the arm's membrane folded into the angle of the elbow: each fan bone on the forearm aimed
        # at the body's side just behind the shoulder, the one on the upper arm back along the flank
        side = pb['chest'].matrix @ (pb['chest'].bone.matrix_local.inverted() @ Vector((S0.x, S0.y + 0.15 * R, S0.z - CRAWL_LOW * R)))
        for n in [x.name for x in b if x.name.endswith(f'.{s}') and x.name.split('.')[0] == 'sec']:
            _aim(pb, n, _left(side - pb[n].head, m), m, 0.3, normal=True)
        for n in [x.name for x in b if x.name.endswith(f'.{s}') and x.name.split('.')[0] == 'ter']:
            _aim(pb, n, _left(rump - pb[n].head, m), m, 0.3, normal=True)


def pose_crawl_rest(rig, controls, t, timing=None):
    """Standing on the wrists and feet with the wings folded, as a pterosaur did: breathing, and the
    head looking about. (Idling as a bird does, a pteranodon whose mesh is in flight hung in the air
    with its wings folded.)"""
    pose_crawl(rig, controls, 0.0, {'stride': 0.0, 'still': True})
    _breathe(rig, t)
    _bat_look(rig, t)


def crawl_ground(rig, controls, body):
    """Stand it on the ground: the resting pose's planted feet and hands measured, each raised (or
    lowered) by what it was off (the pteranodon's toes were 7 cm under). Returns the two."""
    names = {g.index: g.name.split('.')[0] for g in body.vertex_groups}
    own = [names[max((g.weight, g.group) for g in v.groups)[1]] if v.groups else '' for v in body.data.vertices]
    wrist = rig.data.bones['hand.L'].head_local
    grip = {v.index for v in body.data.vertices if own[v.index] in ('hand', 'forearm') and (body.matrix_world @ v.co - wrist).length < 0.35 * rig.data.bones['forearm.L'].length}
    for _ in range(3):
        pose_crawl_rest(rig, controls, 0.0)
        bpy.context.view_layer.update()
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        z = [(body.matrix_world @ v.co).z for v in me.vertices]
        ev.to_mesh_clear()
        rig['crawl_foot_z'] -= min(q for q, o in zip(z, own) if o in ('foot', 'toe'))
        rig['crawl_wrist_z'] -= min(z[i] for i in grip)
    return rig['crawl_foot_z'], rig['crawl_wrist_z']


def _snap(rig, controls):
    return ({pb.name: (pb.location.copy(), pb.rotation_quaternion.copy(), pb.scale.copy()) for pb in rig.pose.bones},
            {(l, k): c[k].location.copy() for l, c in controls.items() for k in ('joint', 'paw', 'toe', 'pole')})


CRAWL_REAR = 24  # degrees the body rears up on its feet to spread its wings


def _reared(rig, controls, fold):
    """Standing on its hind feet, planted where pose_crawl_rest has them, the body reared up and the
    wings off the ground, `fold` folded (0 spread to 1): how a pterosaur opens and shuts its wings."""
    pose_crawl_rest(rig, controls, 0.0)
    pb = rig.pose.bones
    rk.world_rotation(pb['pelvis'], (1, 0, 0), -CRAWL_REAR, add=True)
    # (the hips stay at standing height: raised even a little, the legs locked straight and the feet
    # came off the ground) the knees point forward and out from where the hips are now
    bpy.context.view_layer.update()
    for name, c in controls.items():
        up, mid = c['bones'][:2]
        knee = pb[up].head.lerp(c['joint'].location, 0.5)
        out = Vector(((1 if name[1] == 'L' else -1) * 0.6, -0.8, 0.2)).normalized()
        c['pole'].location = knee + out * 2.5 * rig.data.bones[mid].length
    # the neck and head give most of it back, to look ahead rather than up
    necks = [b.name for b in rig.data.bones if b.name.startswith('neck.')]
    for n in necks:
        rk.world_rotation(pb[n], (1, 0, 0), 0.8 * CRAWL_REAR / len(necks), add=True)
    for b in rig.data.bones:  # the arms and their feathers from rest again, folded as asked
        if b.name[-2:] in ('.L', '.R') and (_base(b.name) in WING_BONES or _base(b.name) in FAN_GROUPS):
            pb[b.name].rotation_mode = 'QUATERNION'
            pb[b.name].rotation_quaternion = (1, 0, 0, 0)
    fold_wings(rig, stages=fold_stages(fold))


def pose_crawl_fold(rig, controls, t, timing=None):
    """From standing on its hind feet, wings spread, down onto its wrists, once: the wings fold in flat,
    then the body comes down and the arms reach for the ground. The feet stay where they are. (Folded
    out of the flying pose, with the legs trailing, the legs swung down through the wings.) Ends in
    pose_crawl_rest's first pose."""
    pose_crawl_rest(rig, controls, 0.0)
    B = _snap(rig, controls)
    _reared(rig, controls, min(1.0, t / 0.7))
    A = _snap(rig, controls)
    w = _ramp(t, 0.4, 1.0)
    for n, (l, q, sc) in A[0].items():
        pb, (l1, q1, s1) = rig.pose.bones[n], B[0][n]
        pb.location, pb.scale = l.lerp(l1, w), sc.lerp(s1, w)
        pb.rotation_quaternion = q.slerp(q1, w)
    for (leg, k), p in B[1].items():
        controls[leg][k].location = A[1][leg, k].lerp(p, w) if k == 'pole' else p


def pose_crawl_unfold(rig, controls, t, timing=None):
    """The fold run back: up off the wrists onto the hind feet, and spread."""
    pose_crawl_fold(rig, controls, 1.0 - t)


def wing_weights(obj, rig, half, zmin, chain=WING_BONES, extra=(), thin=None):
    """Every vertex out beyond the body's half width and above `zmin` belongs to its side's
    wing alone: its weights on any other bone are dropped (renormalised over the wing's), and
    a vertex with none goes to the nearest wing bone. Bone heat handed a membrane's inner part
    to the chest and shoulders, and it stayed behind when the wing folded (Tonio: 'vertices
    being left behind'; the manticore). With `thin` (sheet_thickness's per-vertex flags), only
    vertices where the mesh is a thin sheet count: a fat bird's belly bulges past its shoulders
    and went to the wings with it. Returns how many vertices changed."""
    from mathutils.geometry import intersect_point_line
    mw = rig.matrix_world
    allowed = {}
    for s in 'LR':
        names = [f'{b}.{s}' for b in tuple(chain) + tuple(extra)]
        names += [b.name for b in rig.data.bones if b.name.endswith(f'.{s}') and b.name.split('.')[0] in FAN_GROUPS]
        allowed[s] = [n for n in names if n in rig.data.bones]
    segs = {n: (mw @ rig.data.bones[n].head_local, mw @ rig.data.bones[n].tail_local) for s in 'LR' for n in allowed[s]}
    others = [(b.name, mw @ b.head_local, mw @ b.tail_local) for b in rig.data.bones
              if b.use_deform and b.name not in segs]

    def seg_d(p, h, t):
        q, f = intersect_point_line(p, h, t)
        f = max(0.0, min(1.0, f))
        return (p - h.lerp(t, f)).length
    vg = obj.vertex_groups
    idx = {g.index: g.name for g in vg}
    changed = 0
    for v in obj.data.vertices:
        p = obj.matrix_world @ v.co
        if abs(p.x) < half or p.z < zmin or (thin is not None and not thin[v.index]):
            continue
        side = 'L' if p.x > 0 else 'R'
        ok = set(allowed[side])
        # only what is nearer a wing bone than any other: a tail curling out sideways or a horn
        # past the body's width is not wing (the dragon's flew off as spikes)
        dw = min(seg_d(p, *segs[n]) for n in ok)
        if any(seg_d(p, h, t) < dw for _, h, t in others):
            continue
        ws = {idx[g.group]: g.weight for g in v.groups if g.weight > 0}
        keep = {n: w for n, w in ws.items() if n in ok}
        if keep and len(keep) == len(ws):
            continue
        if not keep:
            keep = {min(ok, key=lambda n: seg_d(p, *segs[n])): 1.0}
        tot = sum(keep.values())
        for n in ws:
            if n not in keep:
                vg[n].remove([v.index])
        for n, w in keep.items():
            vg[n].add([v.index], w / tot, 'REPLACE')
        changed += 1
    return changed


def sheet_thickness(obj, share=0.35, cells=60):
    """Which vertices lie where the mesh is a thin sheet: the vertical extent of the vertices
    in each vertex's column (a grid over x and y, `cells` across the larger side) under `share`
    of the thickest column's. A wing spread at rest is thin; the body, and the flank under a
    wing's root, are not. Returns a list of flags parallel to the vertices."""
    co = [obj.matrix_world @ v.co for v in obj.data.vertices]
    x0, x1 = min(p.x for p in co), max(p.x for p in co)
    y0, y1 = min(p.y for p in co), max(p.y for p in co)
    c = max(x1 - x0, y1 - y0) / cells
    key = lambda p: (int((p.x - x0) / c), int((p.y - y0) / c))
    span = {}
    for p in co:
        k = key(p)
        lo, hi = span.get(k, (p.z, p.z))
        span[k] = (min(lo, p.z), max(hi, p.z))
    top = max(hi - lo for lo, hi in span.values())
    return [(span[key(p)][1] - span[key(p)][0]) < share * top for p in co]


def body_weights(obj, rig, half, zmin, thin, reach=1.0, chain=WING_BONES):
    """The body keeps its own skin: a vertex the wing does not own (inside the body's half width,
    below `zmin`, or where the mesh is not a thin sheet) keeps its wing bones' weight only near
    the wing's own skin, fading to none `reach` of the half width from it; the rest goes to its
    body bones (the nearest one, if it had none). Bone heat gave a bird's whole breast and belly
    to its upper arms (the snowy owl's, the raven's: they run near the surface, the spine deep
    inside), and folding the wing swung the chest back with it (Tonio: the chest is completely
    collapsed). Returns how many vertices changed."""
    from mathutils.geometry import intersect_point_line
    mw = rig.matrix_world
    wing = {b.name for b in rig.data.bones if (b.name.endswith('.L') or b.name.endswith('.R'))
            and (b.name.split('.')[0] in chain or b.name.split('.')[0] in FAN_GROUPS)}
    body = [(b.name, mw @ b.head_local, mw @ b.tail_local) for b in rig.data.bones
            if b.use_deform and b.name not in wing and not b.name.split('.')[0] in ('thigh', 'shin', 'foot', 'toe')]
    from mathutils import kdtree
    co = [obj.matrix_world @ v.co for v in obj.data.vertices]
    own = [i for i, p in enumerate(co) if abs(p.x) >= half and p.z >= zmin and thin[i]]
    if not own:
        return 0
    kd = kdtree.KDTree(len(own))
    for i in own:
        kd.insert(co[i], i)
    kd.balance()
    r = reach * half
    vg = obj.vertex_groups
    idx = {g.index: g.name for g in vg}
    changed = 0
    owned = set(own)
    for v in obj.data.vertices:
        if v.index in owned:
            continue  # the wing's own (wing_weights)
        p = co[v.index]
        ws = {idx[g.group]: g.weight for g in v.groups if g.weight > 0}
        ww = {n: w for n, w in ws.items() if n in wing}
        if not ww:
            continue
        # measured from the wing's own skin, all along its root (the front of the shoulder to the
        # back of the arm, and down a membrane's flank), not from the shoulder joint: from the
        # joint, the root's far end let go and tore as the wing moved (the wyvern's stretch 1.1%
        # to 6.3% of its skin over all clips)
        d = kd.find(p)[2]
        t = max(0.0, 1.0 - d / r)
        keep = t * t * (3 - 2 * t)
        lost = sum(ww.values()) * (1 - keep)
        if lost <= 1e-6:
            continue
        for n, w in ww.items():
            vg[n].add([v.index], w * keep, 'REPLACE')
        own = {n: w for n, w in ws.items() if n not in wing and any(n == b[0] for b in body)}
        if own:
            tot = sum(own.values())
            for n, w in own.items():
                vg[n].add([v.index], w + lost * w / tot, 'REPLACE')
        else:
            def sd(h, t2):
                q, f = intersect_point_line(p, h, t2)
                return (p - h.lerp(t2, max(0.0, min(1.0, f)))).length
            n = min(body, key=lambda b: sd(b[1], b[2]))[0]
            vg[n].add([v.index], ws.get(n, 0.0) + lost, 'REPLACE')
        changed += 1
    return changed


def fold_corrective(obj, rig, ref, iters=10, factor=0.5, damp=0.15, wing=WING_BONES):
    """A corrective shape per wing, `fold.L` and `fold.R`: the skin in the folded pose `ref`
    (an action, its first frame), smoothed (Blender's Smooth, `iters` passes at `factor`,
    weighted by each vertex's wing share so the body stays put), carried back into rest space
    through each vertex's own skinning, so the shape played at full weight on the folded
    skeleton gives the smoothed fold. Linear skinning crumples a spread wing folded shut: the
    feather fans crush (40% of a gull's tertials) and crease, the leading edge stands up in a
    flap behind the shoulder (Tonio: the crumpled back, worst on the gull). Smoothing the
    folded skin closes it into one blade; key_fold turns each shape up with its wing's fold.
    Returns {side: vertices moved}."""
    from mathutils import Matrix, Vector
    names = {g.index: g.name for g in obj.vertex_groups}
    bases = set(wing) | set(FAN_GROUPS)
    me = obj.data
    share = []
    for v in me.vertices:
        tot = sum(g.weight for g in v.groups) or 1.0
        share.append(sum(g.weight for g in v.groups if _base(names[g.group], wing) in bases) / tot)
    if rig.animation_data is None:
        rig.animation_data_create()
    for tr in rig.animation_data.nla_tracks:
        tr.mute = True
    rig.animation_data.action = ref
    bpy.context.scene.frame_set(int(ref.frame_range[0]))
    vg = obj.vertex_groups.new(name='_fold_smooth')
    for v in me.vertices:
        vg.add([v.index], min(1.0, share[v.index] * 1.5), 'REPLACE')
    sm = obj.modifiers.new('_fold_smooth', 'SMOOTH')
    sm.iterations, sm.factor, sm.vertex_group = iters, factor, vg.name
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    m2 = ev.to_mesh()
    smoothed = [v.co.copy() for v in m2.vertices]
    ev.to_mesh_clear()
    obj.modifiers.remove(sm)
    obj.vertex_groups.remove(vg)
    # each vertex's skinning matrix, in the mesh's space (Blender's armature divides by the total weight)
    to_rig = rig.matrix_world.inverted() @ obj.matrix_world
    M = {pb.name: to_rig.inverted() @ pb.matrix @ pb.bone.matrix_local.inverted() @ to_rig for pb in rig.pose.bones}
    if not me.shape_keys:
        obj.shape_key_add(name='Basis', from_mix=False)
    out = {}
    for side, sign in (('L', 1), ('R', -1)):
        key = me.shape_keys.key_blocks.get(f'fold.{side}') or obj.shape_key_add(name=f'fold.{side}', from_mix=False)
        n = 0
        for v in me.vertices:
            co = v.co
            if share[v.index] <= 0 or co.x * sign < -1e-6:
                key.data[v.index].co = co
                continue
            A = Matrix(((0.0,) * 4,) * 4)
            tot = 0.0
            for g in v.groups:
                nm = names[g.group]
                if nm in M and g.weight > 0:
                    A += M[nm] * g.weight
                    tot += g.weight
            if tot <= 0:
                key.data[v.index].co = co
                continue
            A = A * (1.0 / tot)
            # the move the smoothing made, in posed space, carried back through the skinning's
            # linear part by a damped inverse: exact where the skinning is a fair rotation,
            # bounded where blending bones turned far apart has nearly collapsed it (a plain
            # inverse there made a rest-space move that, half folded, stretched an edge 686x)
            d = smoothed[v.index] - A @ co
            L = A.to_3x3()
            Lt = L.transposed()
            N = Lt @ L
            for k in range(3):
                N[k][k] += damp * damp
            r = co + N.inverted_safe() @ (Lt @ d)
            # on the middle line both sides share a vertex: each takes half its move
            if abs(co.x) < 1e-6:
                r = co.lerp(r, 0.5)
            key.data[v.index].co = r
            if (r - co).length > 1e-6:
                n += 1
        key.value = 0.0
        out[side] = n
    rig.animation_data.action = None
    return out


def key_fold(obj, rig, ref, actions, bones=WING_BONES[:3], start=0.5):
    """How much of `fold.L`/`fold.R` (fold_corrective) each action plays, per frame: its wing's
    fold there (0 spread to 1 as folded as `ref`'s first frame: each wing bone's turn toward
    its folded turn, weighted by how far the bone turns to fold), eased in from `start`, since
    the corrective is made for the folded pose and half folded it pulled the skin askew (the
    fold clip's stretched skin 4% to 12%). Kept as a shape-key action per clip (`<clip>__fold`,
    unassigned, for looking at in Blender) and returned as {clip: [[left, right] per frame]}
    for rk.glb_add_weights: Blender's exporter kept only the last value of a shape-key track."""
    from mathutils import Quaternion
    sc = bpy.context.scene
    rig.animation_data.action = ref
    sc.frame_set(int(ref.frame_range[0]))
    folded = {pb.name: pb.rotation_quaternion.copy() for pb in rig.pose.bones}
    ident = Quaternion()
    keys = obj.data.shape_keys
    if keys.animation_data is None:
        keys.animation_data_create()
    def ang(a, b):
        return a.rotation_difference(b).angle
    made = {}
    for act in actions:
        rig.animation_data.action = act
        f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
        vals = {s: [] for s in ('L', 'R')}
        for f in range(f0, f1 + 1):
            sc.frame_set(f)
            for s in vals:
                num = den = 0.0
                for b in bones:
                    pb = rig.pose.bones.get(f'{b}.{s}')
                    if pb is None:
                        continue
                    full = ang(ident, folded[pb.name])
                    if full < 1e-3:
                        continue
                    a = max(0.0, min(1.0, 1 - ang(pb.rotation_quaternion, folded[pb.name]) / full))
                    num += a * full
                    den += full
                x = num / den if den else 0.0
                x = max(0.0, min(1.0, (x - start) / (1 - start))) if start < 1 else float(x >= 1)
                vals[s].append(x * x * (3 - 2 * x))
        ka = bpy.data.actions.new(f'{act.name}__fold')
        ka.use_fake_user = True
        keys.animation_data.action = ka
        for s, vs in vals.items():
            kb = keys.key_blocks.get(f'fold.{s}')
            if kb is None:
                continue
            for f, x in zip(range(f0, f1 + 1), vs):
                kb.value = x
                kb.keyframe_insert('value', frame=f)
        keys.animation_data.action = None
        made[act.name] = [[l, r] for l, r in zip(vals['L'], vals['R'])]
    rig.animation_data.action = None
    for kb in keys.key_blocks[1:]:
        kb.value = 0.0
    return made


def root_blend(obj, half, zmin, band=0.5, repeat=4, factor=0.5, wing=WING_BONES):
    """Blend the weights across the wing's root: vertices within `band` of the body's half
    width either side of it, above `zmin` and along the root's own span of the body (where
    the wing's bones, `wing` and the feather fans, lead just outside the half width), are
    blurred over their neighbours, the rest held. wing_weights gives everything past the half
    width to the wing alone and leaves the body's skin just inside it on the body, and
    folding the wing tore that step into sheets down the flank (the hawk's folded wing).
    Returns how many vertices were blended."""
    import rigkit as rk
    S = rk.Surface(obj)
    lo, hi = half * (1 - band), half * (1 + band)
    names = {g.index: g.name for g in obj.vertex_groups}
    W = [{names[g.group]: g.weight for g in v.groups if g.weight > 0} for v in obj.data.vertices]
    bases = set(wing) | set(FAN_GROUPS)
    root = [p.y for p, w in zip(S.co, W) if half < abs(p.x) < hi and p.z > zmin and w
            and max(w, key=w.get).split('.')[0] in bases]
    if not root:
        return 0
    m = 0.1 * (max(root) - min(root))
    y0, y1 = min(root) - m, max(root) + m
    zone = [i for i, p in enumerate(S.co) if lo < abs(p.x) < hi and p.z > zmin and y0 < p.y < y1]
    if not zone:
        return 0
    for _ in range(repeat):
        new = {}
        for i in zone:
            nb = S.nbr[i]
            if not nb:
                continue
            avg = {}
            for j, _d in nb:
                for k, x in W[j].items():
                    avg[k] = avg.get(k, 0.0) + x / len(nb)
            w = W[i]
            new[i] = {k: (1 - factor) * w.get(k, 0.0) + factor * avg.get(k, 0.0) for k in set(w) | set(avg)}
        for i, w in new.items():
            W[i] = w
    vg = obj.vertex_groups
    for i in zone:
        for k in [names[g.group] for g in obj.data.vertices[i].groups]:
            vg[k].remove([i])
        # keep the four heaviest, renormalised
        top = sorted(((x, k) for k, x in W[i].items() if x > 1e-4), reverse=True)[:4]
        tot = sum(x for x, k in top) or 1.0
        for x, k in top:
            vg[k].add([i], x / tot, 'REPLACE')
    return len(zone)


def fan_blend(obj, rig, bases=('finger', 'pri'), power=2):
    """Feathers between two of the hand's fan bones (the finger and the primaries) take a share
    of each, by inverse distance to the two nearest, out of the weight the fan bones had: each
    fan bone turns by a different amount to lie back along the body, and a feather that
    followed only its nearest kept its spread angle to it (the slotted tips fanned open).
    Returns how many vertices were blended."""
    from mathutils.geometry import intersect_point_line

    def seg_d(p, h, t):
        q, f = intersect_point_line(p, h, t)
        return (p - h.lerp(t, max(0.0, min(1.0, f)))).length
    mw = rig.matrix_world
    vg = obj.vertex_groups
    idx = {g.index: g.name for g in vg}
    changed = 0
    for s in 'LR':
        fan = [b.name for b in rig.data.bones if b.name.endswith(f'.{s}') and b.name.split('.')[0] in bases]
        if len(fan) < 2:
            continue
        segs = {n: (mw @ rig.data.bones[n].head_local, mw @ rig.data.bones[n].tail_local) for n in fan}
        for v in obj.data.vertices:
            ws = {idx[g.group]: g.weight for g in v.groups if g.weight > 0}
            if not ws or max(ws, key=ws.get) not in segs:
                continue
            share = sum(w for n, w in ws.items() if n in segs)
            p = obj.matrix_world @ v.co
            near = sorted((seg_d(p, *segs[n]), n) for n in fan)[:2]
            inv = [(1 / max(d, 1e-6) ** power, n) for d, n in near]
            tot = sum(x for x, _ in inv)
            for n in ws:
                if n in segs:
                    vg[n].remove([v.index])
            for x, n in inv:
                vg[n].add([v.index], share * x / tot, 'REPLACE')
            changed += 1
    return changed


FEATHER_ROOT = (0.1, 0.4)  # behind an arm bone, in shares of the chord there: up to the first the skin is
                           # the arm's, past the second it is all the feathers'


def feather_weights(obj, rig, arms=(('forearm', 'sec'), ('hand', 'pri'))):
    """The feathers behind an arm bone follow the FEATHER bones, not the arm: past FEATHER_ROOT of
    the chord (the length of the nearest fan bone) the arm bone's weight goes to the two nearest
    fan bones of the whole wing, by inverse distance. Bone heat gave the gull's forearm twice as
    much of the wing as its three secondaries together, and folding, the forearm turns forward
    while its feathers must stay pointing back: they swung out in front of the wrist with it.
    Returns how many vertices changed."""
    from mathutils.geometry import intersect_point_line
    mw = rig.matrix_world
    vg = obj.vertex_groups
    idx = {g.index: g.name for g in vg}
    f0, f1 = FEATHER_ROOT
    changed = 0
    for s in 'LR':
        fans = [b for b in rig.data.bones if b.name.endswith(f'.{s}') and b.name.split('.')[0] in FAN_GROUPS]
        segs = {b.name: (mw @ b.head_local, mw @ b.tail_local) for b in fans}
        names = {f'{a}.{s}' for a, _ in arms} & {b.name for b in rig.data.bones}
        if not segs or not names:
            continue
        bone = {n: (mw @ rig.data.bones[n].head_local, mw @ rig.data.bones[n].tail_local) for n in names}

        def near(p, h, t):
            q, f = intersect_point_line(p, h, t)
            return h.lerp(t, max(0.0, min(1.0, f)))
        for v in obj.data.vertices:
            ws = {idx[g.group]: g.weight for g in v.groups if g.weight > 0}
            on = [n for n in ws if n in names]
            if not on:
                continue
            p = obj.matrix_world @ v.co
            two = sorted(((p - near(p, *segs[n])).length, n) for n in segs)[:2]
            moved = 0.0
            for n in on:
                q = near(p, *bone[n])
                h, t = segs[two[0][1]]
                chord = (t - q).length  # from the bone here to the feathers' ends
                behind = (p - q).dot((t - h).normalized())
                x = (behind / max(chord, 1e-6) - f0) / (f1 - f0)
                x = max(0.0, min(1.0, x))
                x = x * x * (3 - 2 * x)
                if x <= 0:
                    continue
                moved += ws[n] * x
                left = ws[n] * (1 - x)
                if left > 1e-4:
                    vg[n].add([v.index], left, 'REPLACE')
                else:
                    vg[n].remove([v.index])
            if moved <= 0:
                continue
            inv = [(1 / max(d, 1e-6) ** 2, n) for d, n in two]
            tot = sum(x for x, _ in inv)
            for x, n in inv:
                vg[n].add([v.index], ws.get(n, 0.0) + moved * x / tot, 'REPLACE')
            changed += 1
            # four influences, renormalised, as the export keeps
            gs = sorted(((g.weight, g.group) for g in v.groups if g.weight > 0), reverse=True)
            tot = sum(w for w, _ in gs[:4])
            for w, k in gs[4:]:
                obj.vertex_groups[k].remove([v.index])
            for w, k in gs[:4]:
                obj.vertex_groups[k].add([v.index], w / tot, 'REPLACE')
    return changed


def rigid_head(obj, rig, P):
    """The head is rigid in a bird: every vertex near the head bone and ahead of the skull's
    joint goes to the head alone (the jaw keeps its own)."""
    from mathutils.geometry import intersect_point_line
    mw = rig.matrix_world
    hb = rig.data.bones['head']
    h, t = mw @ hb.head_local, mw @ hb.tail_local
    r = 1.3 * P.get('_head_r', 0.05)
    cut = head_side(obj, Vector((0, *HEAD_CUT[:2])), Vector((0, *HEAD_CUT[2:]))) if HEAD_CUT else None
    vg = obj.vertex_groups
    head = vg['head']
    jaw = vg.get('jaw')
    jaw_i = jaw.index if jaw else -1
    rigid = []
    for v in obj.data.vertices:
        if cut is not None:
            if v.index in cut and not any(g.group == jaw_i and g.weight > 0.5 for g in v.groups):
                rigid.append(v.index)
            continue
        p = obj.matrix_world @ v.co
        if p.y > h.y:
            continue
        q, f = intersect_point_line(p, h, t)
        f = max(0.0, min(1.0, f))
        if (p - h.lerp(t, f)).length < r and not any(g.group == jaw_i and g.weight > 0.5 for g in v.groups):
            rigid.append(v.index)
    for g in vg:
        if g.name not in ('head', 'jaw'):
            g.remove(rigid)
    head.add(rigid, 1.0, 'REPLACE')
    return len(rigid)


# ---------------------------------------------------------------- wings on another plan

QUAD_WING = ('wing.1', 'wing.2', 'wing.3', 'wing.4')  # on a four-legged body, whose front legs have the bird's names


def trunk_half(S, front_y, hind_y, brisket_z, withers_z):
    """A four-legged body's half width between its legs: rays from the midline out to the skin,
    at a few heights up the lower half and along the trunk, the 80th percentile."""
    from mathutils.bvhtree import BVHTree
    me = S.obj.data
    T = BVHTree.FromPolygons([S.obj.matrix_world @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    xs = []
    for i in range(9):
        y = front_y + (0.3 + 0.06 * i) * (hind_y - front_y)
        for f in (0.2, 0.3, 0.4, 0.5):
            for sx in (1, -1):
                h = T.ray_cast(Vector((0, y, brisket_z + f * (withers_z - brisket_z))), Vector((sx, 0, 0)))
                if h[0] is not None and h[1].x * sx > 0:  # out through the skin, from inside
                    xs.append(abs(h[0].x))
    xs.sort()
    return xs[int(0.8 * (len(xs) - 1))] if xs else 0.0


def quad_wing_points(S, P, front_y, withers_z, brisket_z, L_body, half=None):
    """Wing points on a four-legged body with wings (a pegasus, a dragon, a manticore):
    where each wing leaves the body, the elbow, the wrist (the leading edge's forward-most
    point), the hand's end and the tip, along the front third of the chord. `half` gives the body's
    half width there, when it is known."""
    co = S.co
    given = half
    # the body's half width from the elbows: a slice near the shoulders takes in the wing roots
    # and came out as wide as the wings, which crammed the whole wing chain into the outer
    # part of the wing and left the inner membrane on one long bone (the manticore)
    half = 1.25 * abs(P['elbow.L'].x) if 'elbow.L' in P else 0.15 * L_body
    if 'stifle.L' in P:
        # but no narrower than the trunk itself between the legs, measured from inside it out to its
        # skin (a slice across takes in a drooping wing): a horse's elbows stand close together, and
        # half the pegasus's belly counted as its wings and folded up with them
        half = max(half, trunk_half(S, front_y, (P['stifle.L'].y + P['stifle.R'].y) / 2, brisket_z, withers_z))
    if given:
        half = given
    out = {}
    for side, sx in (('L', 1), ('R', -1)):
        tip = co[S.extreme(0, sx)]
        semi = abs(tip.x)
        edge = wing_edge(S, sx, 1.05 * half, semi, n=28)
        span = semi - 1.05 * half
        def at(f):
            return min(edge, key=lambda e: abs(abs(e[0]) - (1.05 * half + f * span)))
        outer = [e for e in edge if 0.3 * span < abs(e[0]) - 1.05 * half < 0.7 * span]
        w = min(outer, key=lambda e: e[1]) if outer else at(0.5)
        fw = (abs(w[0]) - 1.05 * half) / span
        def onbone(e, back):
            return Vector((e[0], e[1] + back * (e[2] - e[1]), e[3]))
        out[side] = [onbone(at(0.02), 0.25), onbone(at(fw / 2), 0.22), onbone(w, 0.10),
                     onbone(at((fw + 1) / 2), 0.08), tip.copy()]
        # the feathers' (or the membrane's fingers') fans, as birdkit's: from the arm bone they
        # grow on back to the trailing edge
        def trail(e):
            return Vector((e[0], e[2], e[3]))
        fe = fw / 2
        fans = [('ter.1', onbone(at(0.1), 0.2), trail(at(0.1)), 'wing.1')]
        for k, f in enumerate((fe + (fw - fe) * q for q in (0.15, 0.5, 0.85)), 1):
            fans.append((f'sec.{k}', onbone(at(f), 0.2), trail(at(f)), 'wing.2'))
        fans += primary_fans(at, trail, out[side][2], out[side][3], fw, 'wing.3')
        out[f'fans.{side}'] = fans
    # symmetry: mirror the average of the two sides
    L, R = out['L'], out['R']
    avg = [Vector(((abs(a.x) + abs(b.x)) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)) for a, b in zip(L, R)]
    mir = lambda v: Vector((-v.x, v.y, v.z))
    return {'half': half, 'L': avg, 'R': [mir(p) for p in avg], 'fans.L': out['fans.L'],
            'fans.R': [(n, mir(b), mir(t), par) for n, b, t, par in out['fans.L']]}


def add_wing_bones(rig, W, P, parent='chest'):
    """wing.<side>.0 from the shoulder blade's top to where the wing leaves the body, then
    wing.1 … wing.4 out to the tip (QUAD_WING), rolled as limbs."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    made = []
    for s in 'LR':
        pts = W[s]
        sc = P[f'scapula.{s}']
        b = eb.new(f'wing.0.{s}'); b.head, b.tail = sc, pts[0]; b.parent = eb[parent]; made.append(b.name)
        prev = b.name
        for i in range(4):
            b = eb.new(f'wing.{i + 1}.{s}'); b.head, b.tail = pts[i], pts[i + 1]
            b.parent = eb[prev]; b.use_connect = True; made.append(b.name); prev = b.name
        for n, base, tip, par in W.get(f'fans.{s}', []):
            b = eb.new(f'{n}.{s}'); b.head, b.tail = base, tip
            b.parent = eb[f'{par}.{s}']; made.append(b.name)
    for b in eb:
        b.select = b.name in made
    bpy.ops.armature.calculate_roll(type='GLOBAL_NEG_Y')
    for b in eb:
        b.select = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return made


# ---- four legs and two wings in the air
#
# Written as DIRECTIONS, not as moves away from the standing pose. The first version pushed the
# standing feet's targets back and up and hinged the wings from where the mesh holds them: the dragon
# flew with its hind feet balled up against its shins (which way depended on where the trace had put
# the hock, so mending its feet broke its flight), its neck still in a standing S, its tail curled to
# one side, and its wings on edge, since a standing dragon's membrane hangs 60 degrees from level.
FLIGHT = {
    # each leg bone from the hip (shoulder) out, degrees from straight down toward the tail:
    # the forelegs folded against the chest with the hands tucked back under it; the hind legs
    # trailing, the feet pointing back
    'front': (68, -80, 14, 66),
    'hind': (22, 70, 60, 74),
    'gather': 0.35,      # how much of a foot's splay (its x past the knee's) is kept
    'neck': 0.6,         # how far the neck comes down from its standing slope toward level
    'tail': 0.7,         # the same for the tail, which streams straight out behind
    'beat': (-44, 38),   # the shoulder at the top and the bottom of a beat, degrees down from level
    'sweep': 10,         # degrees the wingtips lie behind the shoulders
    'attack': 5,         # degrees the wing's leading edge is up
}


def flight_of(rig):
    """FLIGHT with a creature's own numbers (rig['flight'], a dictionary) over it."""
    own = rig.get('flight')
    return {**FLIGHT, **({k: (list(v) if hasattr(v, '__len__') else v) for k, v in own.items()} if own else {})}


def _turn(pb, q, inner=False):
    """Turn a pose bone by the quaternion `q`, given in the rig's own axes as if its parent were at
    rest, after whatever it already has (`inner`: before it)."""
    r = pb.bone.matrix_local.to_quaternion()
    q = r.inverted() @ q @ r
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = pb.rotation_quaternion @ q if inner else q @ pb.rotation_quaternion


def _axis(axis, deg):
    return Quaternion(Vector(axis), math.radians(deg))


def lay_chain(rig, names, dirs):
    """Point each bone of a chain along its direction by the least turn, whatever the bone before it
    did; the whole chain still rides on its parent."""
    pb, before = rig.pose.bones, Quaternion()
    for n, d in zip(names, dirs):
        b = rig.data.bones[n]
        turn = (b.tail_local - b.head_local).normalized().rotation_difference(Vector(d).normalized())
        _turn(pb[n], before.inverted() @ turn)
        before = turn


def _tail_names(rig):
    return sorted((b.name for b in rig.data.bones if b.name.startswith('tail.')), key=lambda n: int(n.split('.')[1]))


def _slope(d):
    return math.degrees(math.atan2(d.z, abs(d.y)))


def wing_level(rig, side, F):
    """The turn that lays a wing as the mesh holds it out level: its upper face (wing_faces, from the
    forearm out) looking up, its tip out to the side and a little back. A standing creature's wings
    are held up and pitched back, 5 degrees on the pegasus, 40 on the manticore, 60 on the dragon."""
    from mathutils import Matrix
    b, m = rig.data.bones, 1 if side == 'L' else -1
    faces = [b[f'{n}.{side}'] for n in QUAD_WING[1:]]
    n = sum((x.matrix_local.to_3x3() @ Vector(x['face']) for x in faces if x.get('face') is not None), Vector())
    if n.length < 1e-6:
        return Quaternion()
    n.normalize()
    s = b[f'{QUAD_WING[3]}.{side}'].tail_local - b[f'{QUAD_WING[0]}.{side}'].head_local
    s = (s - n * s.dot(n)).normalized()
    a, w = math.radians(F['attack']), math.radians(F['sweep'])
    N = Vector((0, math.sin(a), math.cos(a)))
    T = Vector((m * math.cos(w), math.sin(w), 0))
    T = (T - N * T.dot(N)).normalized()
    rest = Matrix((s, n.cross(s), n)).transposed()
    want = Matrix((T, N.cross(T), N)).transposed()
    return (want @ rest.transposed()).to_quaternion()


def fly_legs(rig, controls, F, front=0.0, hind=0.0):
    """The legs in the air, from each bone's direction (FLIGHT), riding on the hips and the chest.
    `front` and `hind` swing the pair from the root, in degrees back; the lower bones swing further,
    as a loose limb does. The knees' guides go with them."""
    bpy.context.view_layer.update()
    pb, b = rig.pose.bones, rig.data.bones
    for leg, c in controls.items():
        fore = leg[0] == 'F'
        up, mid, low, dig = c['bones']
        swing = front if fore else hind
        rest = [b[up].head_local.copy(), c['rest']['knee'], c['rest']['joint'], c['rest']['paw'], c['rest']['toe']]
        pts = [rest[0]]
        for k, deg in enumerate(F['front' if fore else 'hind']):
            size = b[(up, mid, low, dig)[k]].length
            x = rest[1].x + (F['gather'] * (rest[k + 1].x - rest[1].x) if k else 0.0)
            dx = max(-0.7 * size, min(0.7 * size, x - pts[-1].x))
            r, a = math.sqrt(size * size - dx * dx), math.radians(deg + swing * (1 + 0.5 * k))
            pts.append(pts[-1] + Vector((dx, r * math.sin(a), -r * math.cos(a))))
        hip, knee, joint = pts[:3]
        along = (joint - hip).normalized()
        out = (knee - hip) - along * (knee - hip).dot(along)
        if out.length < 0.02 * c['length']:
            out = Vector((0, 1 if fore else -1, 0))
        size = (rest[2] - rest[1]).length
        ride = pb[up].parent.matrix @ pb[up].parent.bone.matrix_local.inverted()
        for k, p in (('joint', joint), ('paw', pts[3]), ('toe', pts[4]), ('pole', knee + out.normalized() * 2.5 * size)):
            c[k].location = ride @ p


def fly_wings(rig, F, beat, lag=lambda k: 0.0, sweep=0.0, twist=0.0, up=0.0, stretch=0.0):
    """Both wings: laid level (wing_level), then the shoulder `beat` degrees down, `sweep` back,
    `twist` leading edge down; `lag(k)` how far (degrees) the forearm, hand and finger (k 0..2)
    trail the shoulder; `up` 0..1 the upstroke's half fold; `stretch` past the mesh's spread.

    The fans go with the finger, each primary by its own gap from it: closed by set angles, as a
    bird's are, the pegasus's outermost swung past the wingtip and turned its last feathers inside
    out. They take their share of the finger's bend too, the outer ones most."""
    pb, b = rig.pose.bones, rig.data.bones
    for s, m in (('L', 1), ('R', -1)):
        ua, fa, ha, fi = (f'{n}.{s}' for n in QUAD_WING)
        L = wing_level(rig, s, F)
        # the axes a level wing folds and flaps about, as its bones know them (from their rest)
        fold, flap = L.inverted() @ Vector((0, 0, 1)), L.inverted() @ Vector((0, 1, 0))

        def back(n):  # how far behind straight out a bone points once the wing is level, in degrees
            d = L @ (b[n].tail_local - b[n].head_local)
            return math.degrees(math.atan2(d.y, m * d.x))
        _turn(pb[ua], _axis((0, 1, 0), m * beat(m)) @ _axis((0, 0, 1), m * (sweep + 12 * up - 5 * stretch)) @ _axis((1, 0, 0), twist) @ L)
        tip = 14 * up - 6 * stretch
        turns = [(fa, lag(0), 9 * stretch - 28 * up), (ha, lag(1), 52 * up - 12 * stretch), (fi, lag(2), tip)]
        for n, k in _pris(pb, s):
            gap = max(0.0, back(n) - back(fi))
            turns.append((n, lag(2) * 0.8 * (k / 3) ** 2, tip + gap * (0.08 * stretch - 0.35 * up)))
        turns += [(n, 0.0, 8 * up - 2 * (k - 2) * stretch) for k in (1, 2, 3) for n in (f'sec.{k}.{s}',) if n in pb]
        for n, bend, turn in turns:
            rk.world_rotation(pb[n], flap, m * bend, add=True)
            rk.world_rotation(pb[n], fold, m * turn, add=True)


def fly_body(rig, F, heave=0.0, pitch=0.0, bank=0.0, wave=lambda k: 0.0, steer=0.0):
    """The body in the air: up by `heave` metres, nose up by `pitch`, banked; the neck reaching
    forward with the head held level, the tail streaming behind it with `wave(k)` degrees up at its
    k-th bone and `steer` degrees to the side by its tip."""
    pb, b = rig.pose.bones, rig.data.bones
    rk.world_offset(pb['pelvis'], (0, 0, heave))
    _turn(pb['pelvis'], _axis((1, 0, 0), -pitch) @ _axis((0, 1, 0), bank))
    names = rk.neck_bones(rig)
    dirs = []
    for n in names:
        a = math.radians((1 - F['neck']) * _slope(b[n].tail_local - b[n].head_local) - pitch)
        dirs.append(Vector((0, -math.cos(a), math.sin(a))))
    head = b['head'].tail_local - b['head'].head_local
    lay_chain(rig, names + ['head'], dirs + [_axis((1, 0, 0), pitch) @ head])
    names = _tail_names(rig)
    dirs = []
    for k, n in enumerate(names):
        a = math.radians((1 - F['tail']) * _slope(b[n].tail_local - b[n].head_local) + wave(k))
        y = math.radians(steer * (k + 1) / len(names))
        dirs.append(Vector((math.sin(y) * math.cos(a), math.cos(y) * math.cos(a), math.sin(a))))
    lay_chain(rig, names, dirs)


def _beats_a_second(rig):
    """flap_hz for the span between the wing bones' tips."""
    return flap_hz(2 * abs(rig.data.bones[f'{QUAD_WING[3]}.L'].tail_local.x))


def pose_quad_flap(rig, controls, t, timing=None):
    """A winged four-legged creature beating its wings (pose_flap's beat, on a body with legs to
    trail). The shoulder drives, the forearm, hand and finger trail it, the wing half folds on the
    way up and comes down stretched with its leading edge low. The body falls through the upstroke
    and is thrown up by the downstroke, as far as gravity moves it in a beat, so a big slow flyer
    heaves and a small quick one hardly does; the legs swing after it and a wave runs down the tail."""
    rk.reset_pose(rig)
    F = flight_of(rig)
    top, low = F['beat']
    shoulder = lambda t: (top + low) / 2 + (top - low) / 2 * math.cos(_stroke_phase(t))
    phi = _stroke_phase(t)
    up = max(0.0, -math.sin(phi)) ** 1.5
    turn = 2 * math.pi * t
    w = 2 * math.pi * _beats_a_second(rig)
    fly_body(rig, F, heave=-0.6 * 9.81 / (w * w) * math.cos(turn - 0.7), pitch=2.5 * math.sin(turn - 0.3),
             wave=lambda k: (2.0 + 1.3 * k) * math.cos(turn - 1.6 - 0.55 * k))
    g = (0.3, 0.45, 0.6)
    fly_wings(rig, F, lambda m: shoulder(t), lag=lambda k: g[k] * (shoulder(t - (0.05, 0.1, 0.16)[k]) - shoulder(t)),
              sweep=-6 * math.sin(phi), twist=9 * math.sin(phi), up=up, stretch=0.8 * max(0.0, math.sin(phi)))
    fly_legs(rig, controls, F, front=2.5 * math.cos(turn - 1.4), hind=4 * math.cos(turn - 1.8))


def pose_quad_glide(rig, controls, t, timing=None):
    """Soaring: the wings stretched and level with a little dihedral, banking gently one way and the
    other, each wing answering the bank, the tail steering, the head looking down to the side."""
    rk.reset_pose(rig)
    F = flight_of(rig)
    turn = 2 * math.pi * t
    s1, s2 = math.sin(turn), math.sin(2 * turn + 1.0)
    fly_body(rig, F, heave=0.02 * rig.dimensions.z * s2, pitch=1.5 * s2, bank=5 * s1,
             wave=lambda k: (1 + 0.8 * k) * math.sin(2 * turn - 0.6 * k), steer=14 * math.sin(turn - 0.5))
    fly_wings(rig, F, lambda m: -7 + 1.5 * s2 * m + 2.5 * math.sin(turn + 0.6) * m,
              lag=lambda k: (-1.0, -1.5, -2.5)[k] + (0.5, 1.0, 2.0)[k] * math.sin(3 * turn + 0.5 * k),
              sweep=1.5 * s2, stretch=1.0)
    fly_legs(rig, controls, F, front=1.5 * s2, hind=2.5 * math.sin(2 * turn))
    look = rk.keys(t, [(0, 0), (0.2, 0), (0.35, 1), (0.55, 1), (0.7, -0.6), (0.85, -0.6), (1, 0)])
    pb = rig.pose.bones
    n = rk.neck_bones(rig)[-1]
    _turn(pb[n], _axis((0, 0, 1), 7 * look) @ _axis((1, 0, 0), 3 * abs(look)))
    _turn(pb['head'], _axis((0, 0, 1), 12 * look) @ _axis((1, 0, 0), 6 * abs(look)))


def head_saccades(rig, t, size=1.0):
    """A bird's look: the head snaps to a new direction and holds, then snaps again
    (its eyes barely move, so the head does the looking)."""
    pb = rig.pose.bones
    # quick moves between held directions (a snap takes about 4% of the loop)
    yaw_keys = [(0.0, 0), (0.12, 0), (0.15, 35), (0.33, 35), (0.36, -20), (0.52, -20), (0.55, 50), (0.7, 50), (0.73, 5), (0.9, 5), (0.93, 0), (1, 0)]
    tilt_keys = [(0.0, 0), (0.12, 0), (0.15, 15), (0.33, 15), (0.36, 0), (0.52, 0), (0.55, -18), (0.7, -18), (0.73, 0), (1, 0)]
    yaw = size * rk.keys(t, yaw_keys)
    tilt = size * rk.keys(t, tilt_keys)
    rk.world_rotation(pb['head'], (0, 0, 1), 0.7 * yaw, add=True)
    rk.world_rotation(pb[f'neck.{NECK_BONES}'], (0, 0, 1), 0.3 * yaw, add=True)
    rk.world_rotation(pb['head'], (0, 1, 0), tilt, add=True)


def pose_idle_bird(rig, controls, t, timing=None):
    """Standing with the wings folded: breathing, a little shuffle of the tail, and the
    head's look in snaps and holds."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    pb = rig.pose.bones
    if rig.get('fold_arms', 1):
        fold_wings(rig)
    b = math.sin(2 * math.pi * 3 * t)
    rk.world_rotation(pb['spine.2'], (1, 0, 0), 1.2 * b, add=True)
    pb['chest'].scale = (1 + 0.015 * (b + 1) / 2,) * 3
    rk.world_rotation(pb['tail.1'], (0, 0, 1), 3 * math.sin(2 * math.pi * 2 * t), add=True)
    head_saccades(rig, t)


def walk_timing(leg_length, fps=30, fr=0.04, stride_k=0.8):
    """A bird's walk: about 1.6 steps a second for a raven-sized leg (0.15 m), slower for
    longer legs (Froude scaling, as rigkit.GAITS)."""
    g = 9.81
    # fr 0.04 is a raven: 0.3 m/s, about three steps a second
    speed = math.sqrt(fr * g * leg_length)
    stride = stride_k * leg_length  # per foot per cycle: a bird's short steps 0.8 (1.6 was a lunge)
    cycle = stride / speed
    frames = max(12, round(cycle * fps))
    return {'speed': speed, 'stride': stride, 'frames': frames, 'cycle': frames / fps}


def pose_walk_bird(rig, controls, t, timing):
    """Walking with the wings folded. Each foot is planted 60% of the cycle and slides back
    under the body (the clip is made in place); in swing it lifts, the toes curl, and it
    reaches forward. The head holds still in space while the body walks under it, then
    thrusts forward: two bobs a cycle, one per step."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    if rig.get('fold_arms', 1):
        fold_wings(rig)
    T = timing
    stride = T['stride']
    duty = 0.6
    lift_h = 0.18
    for leg, ph in (('HL', 0.0), ('HR', 0.5)):
        c = controls[leg]
        u = (t - ph) % 1.0
        Lg = c['length']
        if u < duty:
            s = u / duty
            dy = (-0.5 + s) * stride       # forward (-y) to back (+y)
            up = 0.0
            curl = 0.0
        else:
            s = (u - duty) / (1 - duty)
            e = rk.smooth(s)
            dy = (0.5 - e) * stride
            up = math.sin(math.pi * s) * lift_h * Lg
            curl = math.sin(math.pi * s)
        off = Vector((0, dy, 0))
        c['paw'].location = c['rest']['paw'] + off + Vector((0, 0, up))
        c['joint'].location = c['rest']['joint'] + off + Vector((0, 0.15 * curl * Lg, up * 1.1))
        c['toe'].location = c['rest']['toe'] + off + Vector((0, 0.25 * curl * Lg, up + 0.12 * curl * Lg))
    # the body rides over each planted foot and sways toward it
    bob = math.cos(4 * math.pi * t)
    sway = math.sin(2 * math.pi * t)
    h = rig.dimensions.z
    rk.world_offset(pb['pelvis'], (0.015 * sway * rig.dimensions.x * 0.2, 0, 0.006 * bob * h))
    rk.world_rotation(pb['pelvis'], (0, 1, 0), 3 * sway, add=True)
    rk.world_rotation(pb['tail.1'], (0, 0, 1), -4 * sway, add=True)
    if not rig.get('head_bob', 1):
        # a dinosaur carries its head steady over a swinging tail instead
        rk.world_rotation(pb['tail.1'], (0, 0, 1), -3 * sway, add=True)
        return
    # the head bob: per step, held (moving back in the body's frame) then thrust forward
    # the folded wings shift a little with each step, for balance (Tonio)
    for sd, mm in (('L', 1), ('R', -1)):
        n = f'upper_arm.{sd}'
        if n in pb:
            rk.world_rotation(pb[n], (0, 1, 0), mm * 3 * math.cos(4 * math.pi * t + (0 if sd == 'L' else math.pi)), add=True)
    v = 0.1 * T['speed'] * T['cycle'] / 2  # how far the head holds back per step (a tenth: a
    # third still read as a pigeon's or a chicken's, Tonio; crows and hawks barely bob)
    step_u = (2 * t) % 1.0
    hold = 0.72
    if step_u < hold:
        back = v * (step_u / hold - 0.5)
    else:
        back = v * (0.5 - rk.smooth((step_u - hold) / (1 - hold)))
    # back (+y) is the neck folding: pitch the lower neck down and the upper neck up so the
    # head moves back and stays level
    neck_len = sum(rig.data.bones[f'neck.{i}'].length for i in range(1, NECK_BONES + 1))
    ang = math.degrees(math.asin(max(-0.9, min(0.9, back / max(neck_len, 1e-6)))))
    rk.world_rotation(pb['neck.1'], (1, 0, 0), ang, add=True)
    rk.world_rotation(pb[f'neck.{NECK_BONES}'], (1, 0, 0), -ang, add=True)


def pose_bite(rig, controls, t, timing=None):
    """A lunge and bite: the body leans forward over planted feet, the neck reaches, the
    jaw opens wide and snaps shut, and it recovers."""
    rk.reset_pose(rig)
    rk.stand_still(controls)
    pb = rig.pose.bones
    if rig.get('fold_arms', 1):
        fold_wings(rig)
    reach = rk.keys(t, [(0, 0), (0.25, -0.3), (0.45, 1), (0.65, 0.8), (1, 0)])
    jaw = rk.keys(t, [(0, 0), (0.3, 0.6), (0.45, 1), (0.52, 0), (1, 0)])
    rk.world_rotation(pb['pelvis'], (1, 0, 0), 6 * reach, add=True)
    rk.world_rotation(pb['neck.1'], (1, 0, 0), 12 * reach, add=True)
    rk.world_rotation(pb[f'neck.{NECK_BONES}'], (1, 0, 0), -8 * reach, add=True)
    rk.world_rotation(pb['jaw'], (1, 0, 0), 32 * jaw, add=True)
    rk.world_rotation(pb['head'], (1, 0, 0), -6 * jaw, add=True)
    for i in range(1, 7):
        n = f'tail.{i}'
        if n in pb:
            rk.world_rotation(pb[n], (1, 0, 0), -2 * reach, add=True)


def pose_fall_die(rig, controls, t, timing=None):
    """Staggers and falls onto its side: the body rolls about its length and drops, the legs
    going with it (their targets turned about the hips), then the head and tail settle."""
    from mathutils import Matrix
    rk.reset_pose(rig)
    pb = rig.pose.bones
    u = rk.smooth(min(1.0, t / 0.65))
    pivot = rig.matrix_world @ rig.data.bones['pelvis'].head_local
    drop = pivot.z * 0.7
    R = Matrix.Rotation(math.radians(-80 * u), 3, 'Y')
    for c in controls.values():
        for k in ('joint', 'paw', 'toe'):
            c[k].location = pivot + R @ (c['rest'][k] - pivot) - Vector((0, 0, drop * u))
        if c.get('pole') is not None:
            c['pole'].location = pivot + R @ (c['rest']['pole'] - pivot) - Vector((0, 0, drop * u))
    rk.world_rotation(pb['pelvis'], (0, 1, 0), -80 * u, add=True)
    rk.world_offset(pb['pelvis'], (0, 0, -drop * u))
    late = rk.smooth(max(0.0, (t - 0.5) / 0.5))
    rk.world_rotation(pb['neck.1'], (1, 0, 0), 15 * late, add=True)
    if rig.get('fold_arms', 1):
        fold_wings(rig, 0.6)
