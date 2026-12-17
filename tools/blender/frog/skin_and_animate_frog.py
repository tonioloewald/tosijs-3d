# Frog step 4: skin both levels, the idle, idle_look, hop and swim clips, and the rigged GLBs; saves frog_animated.blend.
# usage: Blender -b -P skin_and_animate_frog.py -- work_dir
# From Antigravity's tree frog rebuild (Dec 2026), paths made arguments.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
from mathutils import Vector, Quaternion, Matrix
import rigkit as rk

out_dir = sys.argv[sys.argv.index('--') + 1]   # the work folder the frog steps share
bpy.ops.wm.open_mainfile(filepath=os.path.join(out_dir, 'frog_baked_lods.blend'))

rig = bpy.data.objects['Rig']
m10 = bpy.data.objects['Frog10k']
m3 = bpy.data.objects['Frog3k']

# Ensure both visible for skinning
for m in (m10, m3):
    m.hide_viewport = False
    m.hide_render = False

# 1. Skin Frog10k and Frog3k with bone heat (top 4 influences, normalized)
def clean_frog_belly(obj, rig):
    """Keep midline belly/back vertices owned by spine/pelvis/chest so big hind-leg kicks
    never drag the belly sideways or pinch the flank."""
    limb_groups = {
        vg.index for vg in obj.vertex_groups
        if any(vg.name.startswith(p) for p in ('upper_arm', 'forearm', 'hand', 'finger', 'thigh', 'shin', 'foot', 'toe'))
    }
    axial_names = ['pelvis', 'spine.1', 'spine.2', 'chest', 'head']
    W = rig.matrix_world
    axial_segs = []
    for n in axial_names:
        b = rig.data.bones[n]
        axial_segs.append((obj.vertex_groups[n].index, W @ b.head_local, W @ b.tail_local))

    def seg_dist(p, a, b):
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-12)))
        return (p - (a + ab * t)).length

    changed = 0
    for v in obj.data.vertices:
        # Inner torso core: |x| < 0.048 is purely belly/back/throat (hips are at x=0.048, shoulders at x=0.074)
        ax = abs(v.co.x)
        if ax >= 0.058:
            continue
        fade = max(0.0, min(1.0, (ax - 0.036) / 0.022))  # 0 inside |x|<=0.036, ramps to 1 at 0.058
        removed = 0.0
        for g in list(v.groups):
            if g.group in limb_groups:
                old = g.weight
                new = old * fade
                if old - new > 1e-4:
                    removed += old - new
                    obj.vertex_groups[g.group].add([v.index], new, 'REPLACE')
        if removed > 1e-4:
            # Give removed weight to nearest axial bone
            best_idx = min(axial_segs, key=lambda s: seg_dist(v.co, s[1], s[2]))[0]
            cur = next((g.weight for g in v.groups if g.group == best_idx), 0.0)
            obj.vertex_groups[best_idx].add([v.index], cur + removed, 'REPLACE')
            changed += 1
    # Re-normalize top 4 and gently smooth limb-joint weight transitions (prevents ankle pinch)
    bpy.context.view_layer.objects.active = obj
    for o in bpy.data.objects: o.select_set(o == obj)
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.35, repeat=2, expand=0.0)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    print(f'clean_frog_belly({obj.name}): adjusted {changed} torso core vertices')

for m in (m10, m3):
    rep = rk.skin(m, rig)
    clean_frog_belly(m, rig)
    empty = [b.name for b in rig.data.bones if b.use_deform and b.name not in rep['groups']]
    print(f'SKIN {m.name}: unweighted={rep["unweighted"]}, max_inf={rep["max_influences"]}, empty={empty}')

# 2. World-space pose helper (clean, intuitive, exact mirror across X!)
def wrot(rig, name, axis, deg, add=True):
    pb = rig.pose.bones[name]
    pb.rotation_mode = 'QUATERNION'
    rk.world_rotation(pb, axis, deg, add=add)

def set_pelvis(rig, loc=(0, 0, 0), pitch=0.0, yaw=0.0, roll=0.0):
    """Move pelvis in world space (loc = (dx, dy, dz)) and rotate (pitch +X = nose up, yaw +Z = turn left)."""
    pb = rig.pose.bones['pelvis']
    pb.rotation_mode = 'QUATERNION'
    # Transform world translation into pelvis bone-local space
    rest_mat = rig.data.bones['pelvis'].matrix_local.to_3x3()
    pb.location = rest_mat.inverted() @ Vector(loc)
    pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
    if abs(yaw) > 1e-5:
        rk.world_rotation(pb, (0, 0, 1), yaw, add=True)
    if abs(pitch) > 1e-5:
        rk.world_rotation(pb, (-1, 0, 0), pitch, add=True)  # -X world pitches nose (-Y) UP (+Z)!
    if abs(roll) > 1e-5:
        rk.world_rotation(pb, (0, -1, 0), roll, add=True)

def mirror_rot(rig, base, axis, deg, add=True):
    """Apply symmetric world rotation to base.L and base.R.
    Mirroring across X=0 flips Y and Z rotation signs while keeping X rotation sign identical."""
    ax = Vector(axis)
    wrot(rig, f'{base}.L', (ax.x, ax.y, ax.z), deg, add=add)
    # Mirror axis across YZ plane: (x, -y, -z)
    wrot(rig, f'{base}.R', (ax.x, -ax.y, -ax.z), deg, add=add)

def reset(rig):
    rk.reset_pose(rig)
    for pb in rig.pose.bones:
        pb.scale = (1, 1, 1)


# Ground contact, solved on every frame rather than guessed: the first version lowered the
# pelvis by a fixed 2.8 cm, so the sitting frog stood on its hind toes (sunk 1.3 cm into the
# ground) with its hands 11 cm in the air, tilted up off the ground.
def _lowest_tail(names):
    bpy.context.view_layer.update()
    W = rig.matrix_world
    return min((W @ rig.pose.bones[n].tail).z for n in names)


def _mesh_lowest():
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    e = m10.evaluated_get(dg); m = e.to_mesh()
    z = min((m10.matrix_world @ v.co).z for v in m.vertices)
    e.to_mesh_clear()
    return z


def _shift_pelvis(dz):
    pb = rig.pose.bones['pelvis']
    pb.location = pb.location + rig.data.bones['pelvis'].matrix_local.to_3x3().inverted() @ Vector((0, 0, dz))


def _world_turn(pb, q):
    """Turn a pose bone by world rotation `q` exactly, through its current posed frame."""
    bpy.context.view_layer.update()
    m = (rig.matrix_world @ pb.matrix).to_quaternion()
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = pb.rotation_quaternion @ (m.inverted() @ q @ m)


def reach_ground(upper, tip, hand, height):
    """Aim a limb so its tip lands on the ground (at `height`): the line from the upper bone's
    head to the tip turns to point at the ground in the direction it already points, at its
    full length; the hand keeps its world orientation (the palm stays as the sit set it). A
    limb that points forward is not lowered by turning it about the body's long axis (the
    first try), only by aiming it."""
    bpy.context.view_layer.update()
    W = rig.matrix_world
    pu, ph = rig.pose.bones[upper], rig.pose.bones[hand]
    sh = W @ pu.head
    v = (W @ rig.pose.bones[tip].tail) - sh
    L, h = v.length, sh.z - height
    hor = Vector((v.x, v.y, 0))
    hor = hor.normalized() if hor.length > 1e-6 else Vector((0, -1, 0))
    t = hor * math.sqrt(max(L * L - h * h, 0.0)) + Vector((0, 0, -min(h, L)))
    q = v.normalized().rotation_difference(t.normalized())
    hand_before = (W @ ph.matrix).to_quaternion()
    _world_turn(pu, q)
    bpy.context.view_layer.update()
    hand_after = (W @ ph.matrix).to_quaternion()
    _world_turn(ph, hand_before @ hand_after.inverted())


_limb_verts = {}


def _skin_below(prefix, tips):
    """How far the limb's skin hangs below its bone tips in the current pose: the tips' lowest
    point minus the lowest vertex the limb mostly holds (webbed toes hang 2 cm under the toe
    bones' tips in the sit, 1 cm in the bind pose, so no single number fits)."""
    if prefix not in _limb_verts:
        names = {g.index: g.name for g in m10.vertex_groups}
        _limb_verts[prefix] = [v.index for v in m10.data.vertices
                               if v.groups and names[max(v.groups, key=lambda g: g.weight).group].startswith(prefix)]
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    e = m10.evaluated_get(dg); m = e.to_mesh()
    low = min((m10.matrix_world @ m.vertices[i].co).z for i in _limb_verts[prefix])
    e.to_mesh_clear()
    return _lowest_tail(tips) - low


def plant(weight=1.0, hands=True):
    """Put the frog on the ground: hind toes down, then the forelegs dropped (palms kept flat)
    until the fingers reach the same level, then shifted so the mesh's lowest point is on the
    ground. `weight` fades the pelvis shift (a hop leaving the ground)."""
    toes = ['toe.L', 'toe.R']
    sole = _skin_below(('toe', 'foot'), toes)
    _shift_pelvis(weight * (sole - _lowest_tail(toes)))
    if hands:
        palm = _skin_below(('finger', 'hand'), ['finger.L', 'finger.R'])
        keep = {n: (rig.pose.bones[n].location.copy(), rig.pose.bones[n].rotation_quaternion.copy())
                for n in ('pelvis', 'upper_arm.L', 'upper_arm.R', 'hand.L', 'hand.R')}

        def reach(tip_down):
            """The forelegs aimed at the ground with the body tipped `tip_down` degrees forward
            about its hind end; how far the fingertips still float."""
            for n, (loc, rot) in keep.items():
                rig.pose.bones[n].location = loc.copy(); rig.pose.bones[n].rotation_quaternion = rot.copy()
            if tip_down:
                rk.world_rotation(rig.pose.bones['pelvis'], (-1, 0, 0), -tip_down, add=True)
                # tipping turns the feet too, which changes how far their skin hangs: measure again
                _shift_pelvis(_skin_below(('toe', 'foot'), toes) - _lowest_tail(toes))
            for side in 'LR':
                for _ in range(2):   # the hand's own turn moves the fingertip a little: settle twice
                    reach_ground(f'upper_arm.{side}', f'finger.{side}', f'hand.{side}', palm)
            return _lowest_tail(['finger.L', 'finger.R']) - palm
        # the forelegs are shorter than the shoulders are high at the sit's pitch: tip the body
        # forward just until the fingertips reach the ground
        if reach(0.0) > 0.002:
            lo, hi = 0.0, 40.0
            for _ in range(12):
                mid = (lo + hi) / 2
                if reach(mid) > 0.002:
                    lo = mid
                else:
                    hi = mid
            reach(hi)
    low = _mesh_lowest()
    _shift_pelvis(-weight * low)
    if os.environ.get('FROG_DEBUG') and hands:
        dg = bpy.context.evaluated_depsgraph_get(); e = m10.evaluated_get(dg); mm = e.to_mesh()
        zs = sorted(((m10.matrix_world @ v.co).z, v.index) for v in mm.vertices)[:30]; e.to_mesh_clear()
        from collections import Counter
        names = {g.index: g.name for g in m10.vertex_groups}
        who = Counter(names[max(m10.data.vertices[i].groups, key=lambda g: g.weight).group] for _, i in zs)
        print('PLANT mesh_low %.4f fingers %.4f toes %.4f lowest 30 by bone %s' % (low, _lowest_tail(['finger.L', 'finger.R']), _lowest_tail(['toe.L', 'toe.R']), dict(who)))

# Base resting frog sit (natural grounded frog crouch from our open splayed bind pose!)
def apply_sit_base(rig, depth=1.0):
    """Settle the floating bind pose gently onto a natural grounded frog posture."""
    # Lower pelvis gently toward ground and pitch torso slightly upward (alert frog sit)
    set_pelvis(rig, loc=(0, 0, -0.028 * depth), pitch=4.0 * depth)
    wrot(rig, 'spine.1', (-1, 0, 0), 3.0 * depth)
    wrot(rig, 'spine.2', (-1, 0, 0), 3.0 * depth)
    wrot(rig, 'chest',   (-1, 0, 0), 2.0 * depth)
    wrot(rig, 'head',    (-1, 0, 0), -5.0 * depth)  # keep head level
    # Forelegs reach DOWN (+Y rotation drops +X left arm toward -Z ground!) to plant hands neatly
    mirror_rot(rig, 'upper_arm', (0, 1, 0),  28.0 * depth)
    mirror_rot(rig, 'upper_arm', (0, 0, 1), -10.0 * depth)  # angle arms slightly forward
    mirror_rot(rig, 'forearm',   (0, 1, 0),  12.0 * depth)
    mirror_rot(rig, 'hand',      (0, 1, 0), -36.0 * depth)  # flatten hands parallel to ground
    # Hind legs stay comfortably planted
    mirror_rot(rig, 'thigh', (0, 0, 1),  6.0 * depth)
    mirror_rot(rig, 'shin',  (0, 0, 1), -8.0 * depth)

def apply_throat_breath(rig, t, freq=2.0, amp=1.0):
    """Classic amphibian throat vocal-sac pulse + gentle belly breath."""
    # Smooth rhythmic throat pulse (1 - cos) / 2
    p = 0.5 - 0.5 * math.cos(2 * math.pi * freq * t)
    b = 0.5 - 0.5 * math.cos(2 * math.pi * t)
    pb_th = rig.pose.bones['throat']
    # Drop throat pouch down slightly & puff scale smoothly
    wrot(rig, 'throat', (-1, 0, 0), -12.0 * p * amp)
    s_xy = 1.0 + 0.16 * p * amp
    s_z  = 1.0 + 0.22 * p * amp
    pb_th.scale = (s_xy, 1.0 + 0.08 * p * amp, s_z)
    # Subtle rib/flank breathing
    wrot(rig, 'spine.2', (-1, 0, 0), 2.5 * b * amp)
    wrot(rig, 'chest',   (-1, 0, 0), 2.0 * b * amp)
    wrot(rig, 'head',    (-1, 0, 0), -3.5 * b * amp)

def pose_idle(rig, controls, t):
    reset(rig)
    apply_sit_base(rig, 1.0)
    apply_throat_breath(rig, t, freq=3.0, amp=1.0)
    plant()

def pose_idle_look(rig, controls, t):
    reset(rig)
    apply_sit_base(rig, 1.0)
    apply_throat_breath(rig, t, freq=4.0, amp=0.9)
    # Crisp amphibian gaze fix: hold center -> quick turn left -> hold -> quick turn right -> hold -> center
    def smoothstep(a, b, x):
        u = max(0.0, min(1.0, (x - a) / (b - a)))
        return u * u * (3 - 2 * u)
    yaw = 0.0
    yaw += 24.0 * smoothstep(0.10, 0.18, t)
    yaw -= 48.0 * smoothstep(0.42, 0.52, t)
    yaw += 24.0 * smoothstep(0.78, 0.86, t)
    tilt = 6.0 * math.sin(2 * math.pi * t)
    wrot(rig, 'spine.2', (0, 0, 1), yaw * 0.20)
    wrot(rig, 'chest',   (0, 0, 1), yaw * 0.30)
    wrot(rig, 'head',    (0, 0, 1), yaw * 0.50)
    wrot(rig, 'head',    (-1, 0, 0), tilt * 0.5)
    plant()

def pose_hop(rig, controls, t):
    """Full frog hop cycle (in place):
      0.00 - 0.18: gather / coil down into deep launch crouch
      0.18 - 0.48: explosive launch & mid-air ascent — HIND LEGS EXTEND FULL BACK!
      0.48 - 0.78: apex & descent — forelegs reach ahead, hind legs draw back in
      0.78 - 1.00: soft touchdown cushion back to ready crouch
    All curves periodic and C1-smooth at t=0/1.
    """
    reset(rig)
    # Periodic smooth weights over t in [0, 1)
    # Launch / airborne envelope: peaks cleanly at t ~ 0.45
    air = max(0.0, math.sin(math.pi * max(0.0, min(1.0, (t - 0.16) / 0.66)))) ** 1.35
    # Gather / crouch envelope: peaks around t ~ 0.12 and soft cushion around t ~ 0.88
    gather = math.exp(-((t - 0.12) / 0.09) ** 2) + 0.7 * math.exp(-((t - 0.90) / 0.10) ** 2)
    # Hind-leg full extension peaks right after takeoff (t ~ 0.36) and tapers by t ~ 0.65
    ext = math.exp(-((t - 0.36) / 0.14) ** 2)
    # Landing reach peaks just before touchdown (t ~ 0.72)
    reach = math.exp(-((t - 0.72) / 0.12) ** 2)

    # Vertical jump arc (0.24 m leap on a 0.40 m frog!) + pitch
    dz = -0.025 + 0.24 * air - 0.032 * gather
    pitch = 4.0 + 10.0 * gather + 28.0 * ext - 30.0 * reach   # it reared almost upright on the ground (10 + 22 at the gather)
    set_pelvis(rig, loc=(0, 0, dz), pitch=pitch)

    # Spine stretches long during launch, curls slightly on gather/landing
    flex = 10.0 * gather - 14.0 * ext + 8.0 * reach
    wrot(rig, 'spine.1', (-1, 0, 0), flex * 0.45)
    wrot(rig, 'spine.2', (-1, 0, 0), flex * 0.55)
    wrot(rig, 'chest',   (-1, 0, 0), flex * 0.40)
    wrot(rig, 'head',    (-1, 0, 0), -pitch * 0.35)  # eyes stay looking ahead!

    # Forelegs: brace on gather, tuck back cleanly along chest during launch, reach forward to land!
    # +Z on left arm rotates it BACKWARD (+Y); -Z rotates it FORWARD (-Y)
    arm_back = 42.0 * ext - 28.0 * reach
    arm_drop = -20.0 * (1.0 - air) - 18.0 * reach + 15.0 * ext
    mirror_rot(rig, 'upper_arm', (0, 0, 1), arm_back)
    mirror_rot(rig, 'upper_arm', (0, 1, 0), arm_drop)
    mirror_rot(rig, 'forearm',   (0, 0, 1), 18.0 * ext - 22.0 * reach)
    mirror_rot(rig, 'forearm',   (0, 1, 0), -10.0 * (1.0 - ext))
    mirror_rot(rig, 'hand',      (0, 1, 0), 22.0 * (1.0 - ext) - 25.0 * ext)

    # Hind legs: THE BIG TEST — unfold dramatically backward during launch!
    # At rest, thigh points forward-out (+X, -Y slightly), shin points back-in (-X, +Y), foot forward-out (+X, -Y).
    # Rotating thigh around +Z (on L) swings knee BACKWARD (+Y)!
    # Rotating shin around -Z (on L) opens/straightens the knee!
    # Rotating foot around +Z (on L) points the ankle/toes straight BACK!
    mirror_rot(rig, 'thigh', (0, 0, 1),  62.0 * ext - 14.0 * gather + 10.0 * reach)
    mirror_rot(rig, 'thigh', (0, 1, 0), -18.0 * ext + 10.0 * gather)
    mirror_rot(rig, 'shin',  (0, 0, 1), -78.0 * ext + 16.0 * gather - 12.0 * reach)
    mirror_rot(rig, 'foot',  (0, 0, 1),  68.0 * ext - 12.0 * gather)
    mirror_rot(rig, 'foot',  (0, 1, 0), -25.0 * ext)
    mirror_rot(rig, 'toe',   (0, 0, 1),  22.0 * ext)
    # on the ground (start, gather, landing) it stands like the sit, hands down; the planted pose
    # is blended out as it leaves the ground, so take-off does not pop
    g = max(0.0, 1.0 - 4.0 * air)
    if g > 0:
        bones = ('pelvis', 'upper_arm.L', 'upper_arm.R', 'forearm.L', 'forearm.R', 'hand.L', 'hand.R')
        hop = {n: (rig.pose.bones[n].location.copy(), rig.pose.bones[n].rotation_quaternion.copy()) for n in bones}
        plant()
        for n in bones:
            pb = rig.pose.bones[n]
            pb.location = hop[n][0].lerp(pb.location, g)
            pb.rotation_quaternion = hop[n][1].slerp(pb.rotation_quaternion, g)

def pose_swim(rig, controls, t):
    """Classic frog breaststroke kick (horizontal streamlined body):
      0.00 - 0.35: draw hind legs wide & folded
      0.35 - 0.65: powerful outward-and-back thrust to streamlined straight legs
      0.65 - 1.00: streamlined glide
    """
    reset(rig)
    # Periodic kick wave: kick=1 is straight streamlined back, kick=0 is wide drawn-up frog stroke
    phase = 2 * math.pi * t
    # Skewed wave: fast kick thrust, longer glide
    kick = 0.5 - 0.5 * math.cos(phase + 0.45 * math.sin(phase))
    surge_y = -0.025 * math.sin(phase)
    bob_z = 0.012 * math.sin(phase)
    set_pelvis(rig, loc=(0, surge_y, bob_z), pitch=-4.0 + 6.0 * kick)

    # Forelegs stroke: reach forward while the legs draw up, sweep back with the kick (they
    # were held still against the flanks and read as dead)
    stroke = 0.5 - 0.5 * math.cos(phase + 0.45 * math.sin(phase) + 0.6)   # leads the kick a little
    mirror_rot(rig, 'upper_arm', (0, 0, 1), 18.0 + 46.0 * stroke)          # forward -> back along the flank
    mirror_rot(rig, 'upper_arm', (0, 1, 0), 14.0 * math.sin(phase + 0.6))  # down on the pull, up on the reach
    mirror_rot(rig, 'forearm',   (0, 0, 1), 34.0 * (1 - stroke))           # elbow bends on the reach
    mirror_rot(rig, 'hand',      (0, 0, 1), 10.0 + 20.0 * stroke)          # palm turns back to push

    # Hind legs: sweep from wide open frog draw (kick=0) to straight streamlined push (kick=1)
    mirror_rot(rig, 'thigh', (0, 0, 1), -10.0 + 70.0 * kick)
    mirror_rot(rig, 'thigh', (0, 1, 0),  10.0 - 18.0 * kick)
    mirror_rot(rig, 'shin',  (0, 0, 1),  12.0 - 82.0 * kick)
    mirror_rot(rig, 'foot',  (0, 0, 1),  -8.0 + 54.0 * kick)
    mirror_rot(rig, 'toe',   (0, 0, 1),  20.0 * kick)

# 3. Render key pose inspection images on Frog10k BEFORE baking!
def render_pose(name, pose_fn, t_val, view='side'):
    pose_fn(rig, None, t_val)
    bpy.context.view_layer.update()
    m3.hide_viewport = True; m3.hide_render = True
    m10.hide_viewport = False; m10.hide_render = False
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'TEXTURE'
    sc.render.resolution_x = 640
    sc.render.resolution_y = 640
    sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 0.78
    centre = Vector((0, 0.04, 0.18))
    if view == 'side':
        cam.location = centre + Vector((1.2, 0, 0))
        cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
    elif view == 'top':
        cam.location = Vector((0, 0.06, 1.4))
        rot = (Vector((0, 0.06, 0.14)) - cam.location).to_track_quat('-Z', 'Y')
        cam.rotation_euler = rot.to_euler()
        cam.rotation_euler.z += math.pi
    elif view == '3q':
        cam.location = centre + Vector((-0.75, -0.95, 0.45)).normalized() * 1.4
        cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out_dir, f'pose-{name}.png')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)

render_pose('idle-sit-side', pose_idle, 0.16, 'side')
render_pose('hop-launch-side', pose_hop, 0.36, 'side')
render_pose('hop-launch-3q', pose_hop, 0.36, '3q')
render_pose('hop-land-side', pose_hop, 0.72, 'side')
render_pose('swim-kick-top', pose_swim, 0.55, 'top')
reset(rig)

# 4. Bake all 4 clips
actions = [
    rk.bake_clip(rig, {}, 'idle',      96, pose_idle,      fps=30, loop=True),
    rk.bake_clip(rig, {}, 'idle_look', 150, pose_idle_look, fps=30, loop=True),
    rk.bake_clip(rig, {}, 'hop',       27, pose_hop,       fps=30, loop=True, speed=0.85),
    rk.bake_clip(rig, {}, 'swim',      36, pose_swim,      fps=30, loop=True, speed=0.65),
]
print('Baked actions:', [a.name for a in actions])

# Save animated master blend
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'frog_animated.blend'))

# 5. Export both rigged + animated GLBs (JPEG textures for crisp, compact web GLBs!)
def export_lod(mesh_obj, filename):
    path = os.path.join(out_dir, filename)
    # Clear existing NLA tracks cleanly before exporting
    if rig.animation_data is None:
        rig.animation_data_create()
    rig.animation_data.action = None
    for tr in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(tr)
    for a in actions:
        tr = rig.animation_data.nla_tracks.new()
        tr.name = a.name
        tr.strips.new(a.name, int(a.frame_range[0]), a)
        tr.mute = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in (m10, m3):
        o.hide_set(o != mesh_obj)
        o.hide_viewport = (o != mesh_obj)
    # Triangulate quads cleanly before export so glTF computes exact tangent vectors for normal maps
    if any(len(p.vertices) > 3 for p in mesh_obj.data.polygons):
        bpy.context.view_layer.objects.active = mesh_obj
        mesh_obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.quads_convert_to_tris(quad_method='FIXED', ngon_method='BEAUTY')
        bpy.ops.object.mode_set(mode='OBJECT')
        mesh_obj.select_set(False)
    rig.hide_set(False); rig.hide_viewport = False
    rig.select_set(True); mesh_obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True,
        export_animations=True, export_animation_mode='NLA_TRACKS',
        export_def_bones=True, export_skins=True, export_extras=True,
        export_force_sampling=True, export_optimize_animation_size=False,
        export_tangents=True, export_image_format='JPEG', export_jpeg_quality=88,
    )
    extras = {
        a.name: {k: (float(a[k]) if isinstance(a[k], (int, float)) else str(a[k]))
                 for k in a.keys() if not k.startswith('_')}
        for a in actions
    }
    rk.glb_set_extras(path, {k: v for k, v in extras.items() if v})
    sz_mb = os.path.getsize(path) / 1e6
    print(f'EXPORTED {filename} ({sz_mb:.2f} MB):', rk.glb_summary(path))
    print(f'  motion {filename}:', {k: round(v, 4) for k, v in rk.glb_motion(path).items()})
    return path

export_lod(m10, 'tree-frog-10k.glb')
export_lod(m3,  'tree-frog-3k.glb')
