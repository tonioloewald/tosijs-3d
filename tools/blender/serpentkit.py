"""The serpent: a snake lying straight, nose to -Y. A chain down the body's centre line,
the head at the front with a jaw, and the clips: slither (a sideways wave travelling back
along the body, the head held near the line), strike (the neck drawn back into an S, then
a lunge with the jaw open), rattle (the tail raised and buzzing), idle and die.

Bones: root (no deform) → head (skull to nose) with jaw, and spine.1 … spine.N from the
skull back to the tail tip (spine.1 at the neck).
"""
import math
import bpy
from mathutils import Vector
import rigkit as rk

SPINE = 16


def serpent_landmarks(S):
    co = S.co
    lo = Vector((min(p.x for p in co), min(p.y for p in co), min(p.z for p in co)))
    hi = Vector((max(p.x for p in co), max(p.y for p in co), max(p.z for p in co)))
    L = hi.y - lo.y
    nose = co[S.extreme(1, -1)]
    tip = co[S.extreme(1, 1)]
    pts = []
    for i in range(1, 80):
        y = lo.y + L * i / 80
        tb = rk.midline_profile(S, y)
        if tb:
            pts.append(Vector((0, y, (tb[0] + tb[1]) / 2)))
    skull = min(pts, key=lambda p: abs(p.y - (lo.y + 0.055 * L)))
    P = {'nose': Vector((0, nose.y, nose.z)), 'skull': skull, 'tail_tip': Vector((0, tip.y, tip.z)), '_L': L}
    P['_body'] = [skull] + [p for p in pts if p.y > skull.y + 0.01 * L] + [P['tail_tip']]
    head_h = rk.midline_profile(S, lo.y + 0.03 * L)
    low = head_h[0] if head_h else nose.z - 0.01 * L
    P['jaw_hinge'] = Vector((0, skull.y - 0.005 * L, low + 0.3 * (skull.z - low)))
    P['chin'] = Vector((0, nose.y + 0.006 * L, low + 0.15 * (nose.z - low)))
    return P


def build_serpent(P, name='Rig'):
    arm = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones

    def bone(n, h, t, parent=None, connect=False):
        b = eb.new(n)
        b.head, b.tail = h, t
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect and (eb[parent].tail - b.head).length < 1e-6
        return b
    L = P['_L']
    sk = P['skull']
    r = bone('root', Vector((0, sk.y, 0)), Vector((0, sk.y - 0.05 * L, 0)))
    r.use_deform = False
    bone('head', sk, P['nose'], 'root')
    bone('jaw', P['jaw_hinge'], P['chin'], 'head')
    pts = rk.resample(P['_body'], SPINE)
    prev = 'root'
    for i in range(SPINE):
        bone(f'spine.{i + 1}', pts[i], pts[i + 1], prev, connect=i > 0)
        prev = f'spine.{i + 1}'
    for b in eb:
        b.select = True
    bpy.ops.armature.calculate_roll(type='GLOBAL_POS_Z')
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def _bend(rig, k, axis, deg):
    rk.world_rotation(rig.pose.bones[f'spine.{k}'], axis, deg, add=True)


def _whole(rig, rot=None, offset=None):
    """head and spine.1 both hang from the root (which is not exported) and meet at the
    skull: turn or move them together to move the whole snake."""
    pb = rig.pose.bones
    for n in ('head', 'spine.1'):
        if rot:
            rk.world_rotation(pb[n], rot[0], rot[1], add=True)
        if offset:
            rk.world_offset(pb[n], offset)


def pose_slither(rig, controls, t, timing=None):
    """Two waves along the body travelling back once a cycle; each bone turns by the
    change of the wave's slope across it, so the body lies on the curve; the head counters
    the first bones' turn so it stays near the line of travel."""
    rk.reset_pose(rig)
    waves, amp = 2.0, 28.0
    prev = 0.0
    for k in range(1, SPINE + 1):
        u = k / SPINE
        grow = min(1.0, 0.35 + 1.3 * u)  # the neck swings less than the body
        slope = amp * grow * math.cos(2 * math.pi * (waves * u - t))
        _bend(rig, k, (0, 0, 1), slope - prev)
        prev = slope
    first = amp * min(1.0, 0.35 + 1.3 / SPINE) * math.cos(2 * math.pi * (waves / SPINE - t))
    rk.world_rotation(rig.pose.bones['head'], (0, 0, 1), -0.7 * first, add=True)


def pose_idle(rig, controls, t, timing=None):
    rk.reset_pose(rig)
    pb = rig.pose.bones
    rk.world_rotation(pb['head'], (0, 0, 1), 12 * rk.keys(t, [(0, 0), (0.2, 0), (0.3, 1), (0.55, 1), (0.65, -0.6), (0.85, -0.6), (1, 0)]), add=True)
    rk.world_rotation(pb['head'], (1, 0, 0), -6 * rk.keys(t, [(0, 0), (0.3, 1), (0.6, 0.5), (1, 0)]), add=True)
    for k in range(1, SPINE + 1):
        _bend(rig, k, (0, 0, 1), 1.5 * math.sin(2 * math.pi * (t - k / SPINE)))
    for k in range(1, SPINE + 1):
        pb[f'spine.{k}'].scale = (1 + 0.01 * math.sin(2 * math.pi * 2 * t),) * 3 if k in (3, 4, 5) else (1, 1, 1)


def pose_rattle(rig, controls, t, timing=None):
    """The tail raised and buzzing, the head up and watching."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    # a bone pointing back (+y) lifts its tail for a positive turn about +x
    for k in range(SPINE - 3, SPINE + 1):
        _bend(rig, k, (1, 0, 0), 14)
        _bend(rig, k, (0, 0, 1), 7 * math.sin(2 * math.pi * 12 * t + k))
    # the head hangs from the root, not the spine: bending the front of the spine tips the
    # whole body behind it, so the head is raised on its own
    rk.world_rotation(pb['head'], (1, 0, 0), -18, add=True)


def pose_strike(rig, controls, t, timing=None):
    """Draws the neck back into an S, then strikes: the front of the body straightens and
    the head lunges with the jaw open wide, then recovers."""
    rk.reset_pose(rig)
    pb = rig.pose.bones
    coil = rk.keys(t, [(0, 0), (0.35, 1), (0.45, 1), (0.55, -0.2), (0.75, 0.4), (1, 0)])
    lunge = rk.keys(t, [(0, 0), (0.4, 0), (0.52, 1), (0.7, 0.6), (1, 0)])
    jaw = rk.keys(t, [(0, 0), (0.4, 0.3), (0.5, 1), (0.6, 0), (1, 0)])
    for k, s in ((1, 1), (2, 1), (3, -1), (4, -1), (5, 1)):
        _bend(rig, k, (0, 0, 1), 32 * coil * s)
        _bend(rig, k, (1, 0, 0), -12 * coil if k < 3 else 0)
    _whole(rig, offset=(0, -0.08 * rig.dimensions.y * lunge, 0))
    rk.world_rotation(pb['jaw'], (1, 0, 0), 45 * jaw, add=True)
    rk.world_rotation(pb['head'], (1, 0, 0), -10 * jaw, add=True)


def pose_die(rig, controls, t, timing=None):
    rk.reset_pose(rig)
    u = rk.smooth(min(1.0, t / 0.8))
    for k in range(1, SPINE + 1):
        _bend(rig, k, (0, 0, 1), 6 * (1 - u) * math.sin(2 * math.pi * (1.5 * t - k / SPINE)))
    _whole(rig, rot=((0, 1, 0), 170 * u))
