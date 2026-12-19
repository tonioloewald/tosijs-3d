# Rig, skin, animate and export a swimmer (fishkit's plan) at every level of detail:
# a shark or tuna (tail fin vertical: a sideways wave) or a dolphin or whale (flukes: an
# up-and-down wave).
# usage: Blender -b -P rig_fish.py -- lods.blend out_dir name
#   lods.blend from lods_from_10k.py (`Dog` ~10k, `Body5k`, `Body1.5k`, ...)
# writes <out_dir>/<name>-rig-<view>.png, <name>-baked.blend and <name>-rigged-<level>.glb
# env CLIPS (default idle,swim,swim_fast,attack,die), STOP=skeleton
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(HERE, '..'))
import bpy
import rigkit as rk
import fishkit as fk

a = sys.argv[sys.argv.index('--') + 1:]
src, out_dir, name = a[0], a[1], a[2]
os.makedirs(out_dir, exist_ok=True)
CLIPS = os.environ.get('CLIPS', 'idle,swim,swim_fast,attack,die').split(',')
bpy.ops.wm.open_mainfile(filepath=src)
low = bpy.data.objects['Dog']
smaller = sorted((o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Body')), key=lambda o: -len(o.data.polygons))
for o in smaller:
    o.hide_viewport = True; o.hide_render = True
S = rk.Surface(low)
P = fk.fish_landmarks(S)
print('TAIL', 'vertical (a sideways wave)' if P['_vertical'] else 'flukes (an up-and-down wave)')
rig = fk.build_fish(P)
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'{name}-rig-{view}.png'), view, size=640, xray=True, armature=rig)
bpy.context.scene.display.shading.show_xray = False
if os.environ.get('STOP') == 'skeleton':
    sys.exit(0)
rep = rk.skin(low, rig)
print('SKIN unweighted', rep['unweighted'], 'max influences', rep['max_influences'])
if rep['unweighted']:
    import arthrokit as ak
    rep = ak.rigid_weights(low, rig, blur=3)
    print('SKIN nearest-bone (bone heat failed): unweighted', rep['unweighted'])
L = P['_L']
cruise, fast = fk.swim_timing(L), fk.swim_timing(L, fast=True)
print(f'SWIM {cruise["hz"]:.2f} Hz {cruise["speed"]:.2f} m/s; fast {fast["hz"]:.2f} Hz {fast["speed"]:.2f} m/s')
POSES = {
    'idle': (fk.pose_idle, 120, True, {}),
    'swim': (fk.pose_swim, cruise['frames'], True, {'speed': round(cruise['speed'], 3)}),
    'swim_fast': (fk.pose_swim_fast, fast['frames'], True, {'speed': round(fast['speed'], 3)}),
    'attack': (fk.pose_attack, 36, False, {}),
    'die': (fk.pose_die, 60, False, {}),
}
actions = [rk.bake_clip(rig, {}, c, POSES[c][1], POSES[c][0], loop=POSES[c][2], **POSES[c][3]) for c in CLIPS]
print('BAKED', [x.name for x in actions])
for o in smaller:
    o.hide_viewport = False
    print('SKIN', o.name, 'unweighted', rk.transfer_skin(low, o, rig)['unweighted'])
    o.hide_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}-baked.blend'))


def export(mesh_obj, filename):
    path = os.path.join(out_dir, filename)
    if rig.animation_data is None:
        rig.animation_data_create()
    rig.animation_data.action = None
    for tr in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(tr)
    for x in actions:
        tr = rig.animation_data.nla_tracks.new(); tr.name = x.name
        tr.strips.new(x.name, int(x.frame_range[0]), x); tr.mute = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in [low] + smaller:
        o.hide_set(o != mesh_obj); o.hide_viewport = (o != mesh_obj)
    rig.hide_set(False); rig.hide_viewport = False
    rig.select_set(True); mesh_obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True,
        export_animations=True, export_animation_mode='NLA_TRACKS',
        export_def_bones=True, export_skins=True, export_extras=True,
        export_force_sampling=True, export_optimize_animation_size=False,
        export_tangents=True, export_image_format='JPEG', export_jpeg_quality=88)
    extras = {x.name: {k: (float(x[k]) if isinstance(x[k], (int, float)) else str(x[k])) for k in x.keys() if not k.startswith('_')} for x in actions}
    rk.glb_set_extras(path, {k: v for k, v in extras.items() if v})
    print(f'EXPORTED {filename} ({os.path.getsize(path) / 1e6:.2f} MB) frozen', [k for k, v in rk.glb_motion(path).items() if v < 1e-3])


export(low, f'{name}-rigged-10k.glb')
for o in smaller:
    export(o, f'{name}-rigged-{o.name[4:]}.glb')
