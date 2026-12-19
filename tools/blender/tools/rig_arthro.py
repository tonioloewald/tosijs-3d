# Rig, skin, animate and export a creature with legs round its body (arthrokit's plan):
# a spider, beetle, scorpion or crab, standing on its legs.
# usage: Blender -b -P rig_arthro.py -- mesh.glb out_dir name height|length value
# writes <out_dir>/<name>-rig-<view>.png, <name>-baked.blend and <name>-rigged.glb
#
# Environment:
#   LEGS      legs a side (default 4; an insect 3)
#   PALPS     1: the palps are rigged as leg 0 (a tarantula's), found on the ground or, short of
#             it, as the front-most limb no leg runs through
#   CLAWS     1: pincers out front (a crab's, a scorpion's)
#   STING     1: a tail raised over the back, traced from the sting (a scorpion's)
#   SIDEWAYS  1: it walks sideways (a crab)
#   GROUND    how high a leg tip may be and still touch the ground, a share of the height
#             (default 0.05; a beetle's raised mandibles make its height large)
#   PARTS     1: the rig guides the mesh: faces joining two limbs (the palps fused to the front
#             legs) are cut and each side closed, and each vertex weighted only by its own
#             limb's bones and the body's (rk.unfuse_parts, rk.part_weights)
#   STOP      skeleton: stop after the skeleton renders
#   CLIPS     default idle,walk,attack,die
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(HERE, '..'))
import bpy
from mathutils import Vector
import rigkit as rk
import arthrokit as ak

a = sys.argv[sys.argv.index('--') + 1:]
src, out_dir, name, measure, value = a[0], a[1], a[2], a[3], float(a[4])
os.makedirs(out_dir, exist_ok=True)
env = lambda k: os.environ.get(k) == '1'
CLIPS = os.environ.get('CLIPS', 'idle,walk,attack,die').split(',')

bpy.ops.wm.read_homefile(use_empty=True)
body = rk.prepare(src, **{measure: value})
body.name = 'Dog'
print('ISLANDS dropped', rk.drop_islands(body))
lo, hi = rk.bounds(body)
print('SIZE', tuple(round(v, 3) for v in (hi - lo)), 'TOPOLOGY', rk.topology(body))
S = rk.Surface(body)
P = ak.arthro_landmarks(S, n=int(os.environ.get('LEGS', '4')), palps=env('PALPS'), claws=env('CLAWS'), sting=env('STING'), ground=float(os.environ.get('GROUND', '0.05')))
rig = ak.build_arthro(P)
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'{name}-rig-{view}.png'), view, size=640, xray=True, armature=rig)
bpy.context.scene.display.shading.show_xray = False
print('BONES', len(rig.data.bones))
if os.environ.get('STOP') == 'skeleton':
    sys.exit(0)

if env('PARTS'):
    print('PARTS cut', rk.unfuse_parts(body, rig), 'faces joining two limbs')
rep = rk.skin(body, rig)
print('SKIN unweighted', rep['unweighted'], 'max influences', rep['max_influences'])
if rep['unweighted']:
    rep = ak.rigid_weights(body, rig)
    print('SKIN rigid (bone heat failed): unweighted', rep['unweighted'], 'max influences', rep['max_influences'])
if env('PARTS'):
    print('PARTS weights', rk.part_weights(body, rig), 'vertices kept to their own limb')
C = ak.leg_controls(rig, P)
print('POLE errors (mm)', {n: round(1000 * c['pole_err'], 1) for n, c in C.items()})
T = ak.walk_timing(P, C, sideways=env('SIDEWAYS'))
print(f'WALK stride {T["stride"]:.3f} m  {T["speed"]:.3f} m/s  {T["frames"]} frames  sideways {T["sideways"]}')
POSES = {
    'idle': (ak.pose_idle, 120, True, {}),
    'walk': (lambda r, c, t: ak.pose_walk(r, c, t, T), T['frames'], True, {'speed': round(T['speed'], 3), **({'sideways': 1} if T['sideways'] else {})}),
    'attack': (ak.pose_attack, 36, False, {}),
    'die': (ak.pose_die, 45, False, {}),
}
actions = [rk.bake_clip(rig, C, c, POSES[c][1], POSES[c][0], loop=POSES[c][2], **POSES[c][3]) for c in CLIPS]
print('BAKED', [x.name for x in actions])
ak.strip_controls(rig, C)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}-baked.blend'))
path = rk.export_glb(os.path.join(out_dir, f'{name}-rigged.glb'), rig, [body], actions, jpeg=True)
print('EXPORTED', rk.glb_summary(path))
print('MOTION', {k: round(v, 3) for k, v in rk.glb_motion(path).items()})
