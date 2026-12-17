# Frog step 2: the frog skeleton (24 joints) placed on the proxy, with joint positions measured for THIS mesh (see fit_frog_rig); saves frog_rigged_proxy.blend.
# usage: Blender -b -P build_frog_rig.py -- work_dir
# From Antigravity's tree frog rebuild (Dec 2026), paths made arguments.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from mathutils import Vector
import rigkit as rk

out_dir = sys.argv[sys.argv.index('--') + 1]   # the work folder the frog steps share
bpy.ops.wm.open_mainfile(filepath=os.path.join(out_dir, 'frog_stage1.blend'))

proxy = bpy.data.objects['FrogProxy']
dense = bpy.data.objects['FrogDense']
dense.hide_viewport = True
dense.hide_render = True

vs = [v.co.copy() for v in proxy.data.vertices]
def avg(pts): return sum(pts, Vector()) / len(pts)

# Symmetrized query helper: averages +X and mirrored -X for rock-solid symmetry
def sym_pts(pred):
    pts = []
    for p in vs:
        if p.x >= 0 and pred(p):
            pts.append(p.copy())
        elif p.x < 0:
            q = Vector((-p.x, p.y, p.z))
            if pred(q):
                pts.append(q)
    return pts

# Refined joint positions verified against 3-view x-ray renders of FrogProxy
scapula_L  = Vector((0.042, -0.055, 0.172))
shoulder_L = Vector((0.074, -0.052, 0.154))
elbow_L    = Vector((0.122, -0.045, 0.145))
wrist_L    = Vector((0.160, -0.102, 0.112))
hand_L     = Vector((0.178, -0.122, 0.101))
ftip_L     = Vector((0.200, -0.156, 0.086))

hip_L      = Vector((0.048,  0.115, 0.136))
knee_L     = Vector((0.124,  0.070, 0.106))
heel_L     = Vector((0.078,  0.183, 0.072))
hpaw_L     = Vector((0.140,  0.136, 0.026))
htip_L     = Vector((0.184,  0.116, 0.018))

# 3. Axial spine & head (x = 0):
mid = [p for p in vs if abs(p.x) < 0.025]
nose_y = min(p.y for p in mid)
rump_y = max(p.y for p in mid)
def mid_z(yv):
    zs = [p.z for p in mid if abs(p.y - yv) < 0.015]
    return (min(zs) + max(zs)) / 2

pelvis_h = Vector((0, 0.125, mid_z(0.125)))
pelvis_t = Vector((0, 0.156, mid_z(0.145)))  # urostyle tip
s1_t = Vector((0, 0.055, mid_z(0.055)))
s2_t = Vector((0, -0.015, mid_z(-0.015)))
chest_t = Vector((0, -0.085, mid_z(-0.085)))
head_t = Vector((0, nose_y + 0.012, mid_z(nose_y + 0.015)))
# Throat / vocal sac bone cleanly inside the throat pouch
throat_h = Vector((0, -0.095, 0.164))
throat_t = Vector((0, -0.142, 0.174))

for name, pt in [
    ('pelvis_h', pelvis_h), ('chest_t', chest_t), ('head_t', head_t),
    ('shoulder_L', shoulder_L), ('elbow_L', elbow_L), ('wrist_L', wrist_L), ('hand_L', hand_L), ('ftip_L', ftip_L),
    ('hip_L', hip_L), ('knee_L', knee_L), ('heel_L', heel_L), ('hpaw_L', hpaw_L), ('htip_L', htip_L),
]:
    print(f'  {name:12s}: ({pt.x:.4f}, {pt.y:.4f}, {pt.z:.4f})')

# Build armature
arm = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('Rig', arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.edit_bones

def bone(n, head, tail, parent=None, connect=False, deform=True):
    b = eb.new(n)
    b.head, b.tail = head, tail
    if parent:
        b.parent = eb[parent]
        b.use_connect = connect and (eb[parent].tail - b.head).length < 1e-5
    b.use_deform = deform
    return b

bone('root', Vector((0, 0.0, 0.0)), Vector((0, -0.07, 0.0)), deform=False)
bone('pelvis', pelvis_h, pelvis_t, 'root')
bone('spine.1', pelvis_h, s1_t, 'pelvis')
bone('spine.2', s1_t, s2_t, 'spine.1', connect=True)
bone('chest', s2_t, chest_t, 'spine.2', connect=True)
bone('head', chest_t, head_t, 'chest', connect=True)
bone('throat', throat_h, throat_t, 'head')

def mir(v, s): return Vector((v.x if s == 'L' else -v.x, v.y, v.z))

for s in 'LR':
    bone(f'shoulder.{s}', mir(scapula_L, s), mir(shoulder_L, s), 'chest')
    bone(f'upper_arm.{s}', mir(shoulder_L, s), mir(elbow_L, s), f'shoulder.{s}', connect=True)
    bone(f'forearm.{s}', mir(elbow_L, s), mir(wrist_L, s), f'upper_arm.{s}', connect=True)
    bone(f'hand.{s}', mir(wrist_L, s), mir(hand_L, s), f'forearm.{s}', connect=True)
    bone(f'finger.{s}', mir(hand_L, s), mir(ftip_L, s), f'hand.{s}', connect=True)

    bone(f'thigh.{s}', mir(hip_L, s), mir(knee_L, s), 'pelvis')
    bone(f'shin.{s}', mir(knee_L, s), mir(heel_L, s), f'thigh.{s}', connect=True)
    bone(f'foot.{s}', mir(heel_L, s), mir(hpaw_L, s), f'shin.{s}', connect=True)
    bone(f'toe.{s}', mir(hpaw_L, s), mir(htip_L, s), f'foot.{s}', connect=True)

# Consistent rolls: GLOBAL_POS_Z for all bones (frog limbs lie largely horizontal in XY so local Z up mirrors cleanly!)
for b in eb:
    b.select = True
bpy.ops.armature.calculate_roll(type='GLOBAL_POS_Z')
for b in eb:
    b.select = False
bpy.ops.object.mode_set(mode='OBJECT')

print(f'Built frog Rig with {len(rig.data.bones)} bones ({sum(1 for b in rig.data.bones if b.use_deform)} deforming)')

# Save fitted rig blend
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'frog_rigged_proxy.blend'))

# Render 3-view x-ray armature checks
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'rig-{view}.png'), view=view, size=720, xray=True, armature=rig)
print('Rendered rig-front, rig-side, rig-top')
