# Rig, skin, animate and export a snake (serpentkit's plan) lying straight.
# usage: Blender -b -P rig_serpent.py -- mesh.glb out_dir name length value
# writes <out_dir>/<name>-rig-<view>.png, <name>-baked.blend and <name>-rigged.glb
# env CLIPS (default idle,slither,strike,rattle,die)
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(HERE, '..'))
import bpy
import rigkit as rk
import serpentkit as sk

a = sys.argv[sys.argv.index('--') + 1:]
src, out_dir, name, measure, value = a[0], a[1], a[2], a[3], float(a[4])
os.makedirs(out_dir, exist_ok=True)
CLIPS = os.environ.get('CLIPS', 'idle,slither,strike,rattle,die').split(',')
bpy.ops.wm.read_homefile(use_empty=True)
body = rk.prepare(src, **{measure: value})
body.name = 'Dog'
print('ISLANDS dropped', rk.drop_islands(body))
S = rk.Surface(body)
P = sk.serpent_landmarks(S)
rig = sk.build_serpent(P)
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'{name}-rig-{view}.png'), view, size=640, xray=True, armature=rig)
bpy.context.scene.display.shading.show_xray = False
rep = rk.skin(body, rig)
print('SKIN unweighted', rep['unweighted'], 'max influences', rep['max_influences'])
if rep['unweighted']:
    import arthrokit as ak
    rep = ak.rigid_weights(body, rig, blur=3)
    print('SKIN nearest-bone (bone heat failed): unweighted', rep['unweighted'])
L = P['_L']
POSES = {
    'idle': (sk.pose_idle, 120, True, {}),
    'slither': (sk.pose_slither, 45, True, {'speed': round(0.35 * L / 1.5, 3)}),
    'strike': (sk.pose_strike, 30, False, {}),
    'rattle': (sk.pose_rattle, 60, True, {}),
    'die': (sk.pose_die, 50, False, {}),
}
actions = [rk.bake_clip(rig, {}, c, POSES[c][1], POSES[c][0], loop=POSES[c][2], **POSES[c][3]) for c in CLIPS]
print('BAKED', [x.name for x in actions])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}-baked.blend'))
path = rk.export_glb(os.path.join(out_dir, f'{name}-rigged.glb'), rig, [body], actions, jpeg=True)
print('EXPORTED', rk.glb_summary(path))
print('MOTION', {k: round(v, 3) for k, v in rk.glb_motion(path).items()})
