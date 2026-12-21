"""Floaters (a jellyfish, a beholder, a ghost): a body that drifts and bobs, with
appendages (tentacles, eye stalks, arms, tatters) as chains that trail in a travelling
wave. Built on rigkit's tools; procedural clips baked like any other.

The appendages are found from their tips and traced back to the body by rings
(rigkit.Surface.limb), then resampled into a chain:

- `hanging`: tips are the lowest points, clustered by angle round the vertical axis (a
  jellyfish's tentacles, a ghost's tatters);
- `radial`: tips are the points farthest from the body's centre, clustered by direction
  (an octopus's arms);
- `peaks`: tips are the most PROMINENT points (`peaks`): each is the farthest point of
  its own appendage, ranked by how far it stands out from where it joins the rest
  (a beholder's eye stalks, which curl and crowd together, so a direction finds
  several on one stalk and none on others);
- `arms`: the two outermost points either side (a ghost's arms).

Bones: root (no deform) → body (centre to top) [→ head], jaw (optional), and
`<kind>.<n>.<k>` chains (n from 1, k from 1 at the body). A jellyfish's bell pulses by
scaling the body bone across; its tentacles hang from it.
"""
import math
import bpy
from mathutils import Vector
import rigkit as rk


def _clusters(items, n, key):
    """Split `items` (sorted by `key`, a circular angle in degrees) into n clusters at the
    n biggest gaps, the wrap-around gap included."""
    items = sorted(items, key=key)
    if len(items) <= n:
        return [[x] for x in items]
    angs = [key(x) for x in items]
    gaps = [(angs[(i + 1) % len(items)] - angs[i]) % 360 for i in range(len(items))]
    cuts = sorted(sorted(range(len(items)), key=lambda i: -gaps[i])[:n])
    out = []
    for j, c in enumerate(cuts):
        nxt = cuts[(j + 1) % len(cuts)]
        if nxt > c:
            out.append(items[c + 1:nxt + 1])
        else:
            out.append(items[c + 1:] + items[:nxt + 1])
    return [cl for cl in out if cl]


def body_centre(S):
    co = S.co
    z = sorted(p.z for p in co)
    zc = z[int(0.7 * len(z))]  # the body sits high on a hanging floater; well inside on a ball
    return Vector((0, sum(p.y for p in co) / len(co), zc))


def chain_from_tip(S, tip, max_len, stop=2.0):
    line, _ = S.limb(tip, stop_growth=stop, max_len=max_len)
    return [c for c, r in line]


def peaks(S, C, n, where=lambda p: True):
    """The n most prominent maxima of distance from C over the surface: an appendage's tip
    each. Vertices are taken farthest first, joining their neighbours' groups; a group
    starts at a maximum, and when two meet the one with the lower top ends there, its
    PROMINENCE the drop from its top to the meeting point (topological persistence).
    A curled stalk is still one maximum, and a bump on the body stands out by only its
    height. `where` keeps tips by position (a beholder's stalks are on top). Fewer than n
    when the rest stand out less than half as much as the last one kept."""
    co = S.co
    d = [(p - C).length for p in co]
    parent = [-1] * len(co)
    top = {}

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    found = []
    for i in sorted(range(len(co)), key=lambda i: -d[i]):
        roots = {find(j) for j, _ in S.nbr[i] if parent[j] >= 0}
        parent[i] = i
        if not roots:
            top[i] = i
            continue
        roots = sorted(roots, key=lambda r: -d[top[r]])
        for r in roots[1:]:
            found.append((d[top[r]] - d[i], top[r]))
            parent[r] = roots[0]
        parent[i] = roots[0]
    for r in {find(i) for i in range(len(co)) if parent[i] >= 0}:
        found.append((float('inf'), top[r]))
    found = sorted((f for f in found if where(co[f[1]])), key=lambda f: -f[0])
    print('PEAKS', [round(p, 3) if p != float('inf') else 'inf' for p, _ in found[:n + 3]])
    # at most n, and none past a drop to under half the one before: the beholder's nine
    # stalks stand out 0.11 to 0.44 m, then its big eye's bulge 0.05 m (asked for ten,
    # the tenth grew from the eye)
    out = []
    for p, t in found[:n]:
        if out and out[-1][0] != float('inf') and p < 0.5 * out[-1][0]:
            print(f'PEAKS stop at {len(out)}: the next stands out {p:.3f}, under half of {out[-1][0]:.3f}')
            break
        out.append((p, t))
    return [t for _, t in out]


def floater_landmarks(S, mode, n, chain_bones=5, centre=None, where=lambda p: True):
    """Chains from their tips: a list of point lists, body end first."""
    co = S.co
    C = centre or body_centre(S)
    lo_z, hi_z = min(p.z for p in co), max(p.z for p in co)
    H = hi_z - lo_z
    chains = []
    if mode == 'hanging':
        low = [i for i, p in enumerate(co) if p.z < lo_z + 0.08 * H]
        cl = _clusters(low, n, key=lambda i: math.degrees(math.atan2(co[i].y - C.y, co[i].x)) % 360)
        tips = [min(c, key=lambda i: co[i].z) for c in cl]
        for t in tips:
            pts = chain_from_tip(S, t, max_len=1.2 * (C.z - co[t].z) + 1e-6, stop=2.4)
            if len(pts) >= 3:
                chains.append(list(reversed(pts)))
    elif mode == 'radial':
        R = sorted((p - C).length for p in co)
        r_body = R[len(R) // 2]
        far = [i for i, p in enumerate(co) if (p - C).length > 1.35 * r_body]
        # cluster by direction: angle round the vertical, then split clusters by elevation
        cl = _clusters(far, n, key=lambda i: math.degrees(math.atan2(co[i].y - C.y, co[i].x - C.x)) % 360)
        for c in cl:
            t = max(c, key=lambda i: (co[i] - C).length)
            pts = chain_from_tip(S, t, max_len=2.0 * (co[t] - C).length, stop=1.8)
            if len(pts) >= 3:
                chains.append(list(reversed(pts)))
    elif mode == 'peaks':
        for t in peaks(S, C, n, where):
            pts = chain_from_tip(S, t, max_len=2.0 * (co[t] - C).length, stop=1.8)
            if len(pts) >= 3:
                chains.append(list(reversed(pts)))
    elif mode == 'arms':
        for sx in (1, -1):
            t = S.extreme(0, sx)
            pts = chain_from_tip(S, t, max_len=1.5 * abs(co[t].x), stop=2.2)
            if len(pts) >= 3:
                chains.append(list(reversed(pts)))
    return [rk.resample(pts, chain_bones) for pts in chains]


def build_floater(C, top, chains, name='Rig', head=None, jaw=None):
    """chains: {kind: [point lists]}."""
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
    size = (top - C).length or 0.1
    bone('root', Vector((C.x, C.y, C.z - size)), Vector((C.x, C.y - 0.3 * size, C.z - size)), deform=False)
    bone('body', C, top, 'root')
    if head is not None:
        bone('head', top, head, 'body', connect=True)
    if jaw is not None:
        bone('jaw', jaw[0], jaw[1], 'body')
    for kind, lists in chains.items():
        for n, pts in enumerate(lists, 1):
            prev = 'body'
            for k in range(len(pts) - 1):
                nm = f'{kind}.{n}.{k + 1}'
                bone(nm, pts[k], pts[k + 1], prev, connect=k > 0)
                prev = nm
    for b in eb:
        b.select = True
    bpy.ops.armature.calculate_roll(type='GLOBAL_POS_Z')
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def chains_of(rig, kind):
    out = {}
    for b in rig.data.bones:
        p = b.name.split('.')
        if len(p) == 3 and p[0] == kind:
            out.setdefault(int(p[1]), []).append(b.name)
    return [sorted(v, key=lambda s: int(s.split('.')[2])) for _, v in sorted(out.items())]


def wave(rig, kind, t, amp, lag=0.12, cycles=1, axis=None):
    """A travelling wave down every chain of `kind`: each bone turns about a horizontal
    axis across its chain, later and more toward the tip."""
    pb = rig.pose.bones
    for j, ch in enumerate(chains_of(rig, kind)):
        for k, n in enumerate(ch):
            b = rig.data.bones[n]
            d = (b.tail_local - b.head_local).normalized()
            ax = axis or d.cross(Vector((0, 0, 1)))
            if ax.length < 1e-4:
                ax = Vector((1, 0, 0))
            ph = 2 * math.pi * (cycles * t - lag * k - 0.13 * j)
            rk.world_rotation(pb[n], tuple(ax.normalized()), amp * (0.4 + 0.6 * k / max(1, len(ch) - 1)) * math.sin(ph), add=True)


def pose_drift(rig, controls, t, timing=None):
    """Idle: bob and sway; every chain trails a slow wave."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    h = rig.dimensions.z
    rk.world_offset(pb['body'], (0, 0, 0.03 * h * math.sin(2 * math.pi * t)))
    rk.world_rotation(pb['body'], (0, 1, 0), 3 * math.sin(2 * math.pi * t + 1), add=True)
    for kind in {b.name.split('.')[0] for b in rig.data.bones if b.name.count('.') == 2}:
        wave(rig, kind, t, 10, cycles=1)
    if 'jaw' in pb:
        rk.world_rotation(pb['jaw'], (1, 0, 0), 4 + 4 * math.sin(2 * math.pi * 2 * t), add=True)


def pose_pulse(rig, controls, t, timing=None):
    """A jellyfish swimming: the bell squeezes (narrower, taller) fast and relaxes slowly,
    rising on each squeeze; the tentacles trail behind in a wave."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    h = rig.dimensions.z
    squeeze = rk.keys(t, [(0, 0), (0.25, 1), (1, 0)])
    pb['body'].scale = (1 - 0.18 * squeeze, 1 + 0.12 * squeeze, 1 - 0.18 * squeeze)
    rk.world_offset(pb['body'], (0, 0, 0.04 * h * math.sin(2 * math.pi * (t - 0.1))))
    for kind in {b.name.split('.')[0] for b in rig.data.bones if b.name.count('.') == 2}:
        wave(rig, kind, t, 14, lag=0.15)


def pose_attack(rig, controls, t, timing=None):
    """Lunges forward and back: the chains reach forward with it, the jaw opens wide."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    h = rig.dimensions.z
    u = rk.keys(t, [(0, 0), (0.3, -0.3), (0.5, 1), (0.7, 1), (1, 0)])
    rk.world_offset(pb['body'], (0, -0.25 * h * u, 0))
    rk.world_rotation(pb['body'], (1, 0, 0), -8 * u, add=True)
    if 'jaw' in pb:
        rk.world_rotation(pb['jaw'], (1, 0, 0), 30 * max(0.0, u), add=True)
    for kind in {b.name.split('.')[0] for b in rig.data.bones if b.name.count('.') == 2}:
        wave(rig, kind, t, 8 + 10 * abs(u), cycles=2)


def pose_die(rig, controls, t, timing=None):
    """Sinks and tilts over; the chains go limp and droop."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    h = rig.dimensions.z
    u = rk.smooth(min(1.0, t / 0.8))
    rk.world_offset(pb['body'], (0, 0, -0.5 * h * u))
    rk.world_rotation(pb['body'], (0, 1, 0), 35 * u, add=True)
    for kind in {b.name.split('.')[0] for b in rig.data.bones if b.name.count('.') == 2}:
        wave(rig, kind, t, 6 * (1 - u), cycles=1)


def pose_crawl(rig, controls, t, timing=None):
    """An octopus crawling: the arms ripple in waves round the body (neighbours out of step)
    and the body glides and rocks over them."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    h = rig.dimensions.z
    rk.world_offset(pb['body'], (0.02 * h * math.sin(2 * math.pi * t), 0, 0.03 * h * math.sin(4 * math.pi * t)))
    rk.world_rotation(pb['body'], (1, 0, 0), 4 * math.sin(2 * math.pi * t), add=True)
    for j, ch in enumerate(chains_of(rig, 'arm')):
        for k, n in enumerate(ch):
            b = rig.data.bones[n]
            d = (b.tail_local - b.head_local).normalized()
            side = d.cross(Vector((0, 0, 1)))
            if side.length < 1e-4:
                side = Vector((1, 0, 0))
            ph = 2 * math.pi * (t - 0.1 * k + 0.5 * (j % 2))
            # lift and curl (about the arm's side axis), and sweep (about the vertical)
            rk.world_rotation(pb[n], tuple(side.normalized()), 10 * (0.3 + k / len(ch)) * math.sin(ph), add=True)
            rk.world_rotation(pb[n], (0, 0, 1), 6 * math.sin(ph + 1.0), add=True)
