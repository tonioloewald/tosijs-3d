# Fix the skin weights of a rigged GLB in place: its rig, clips, springs and pictures kept
# exactly, only the weights changed. For a rig made before a weighting fix, when re-rigging
# would throw away clips tuned by hand (the German Shepherd's, the cat's).
# usage: Blender -b -P reweight_glb.py -- in.glb out.glb
#
# The fixes, each off unless asked for:
#   PARTS  1: a vertex takes weights only from its own limb's bones and the body's (rk.part_weights)
#   GROIN  the skin between a pair of legs, near the middle, hangs from the body (rk.groin_skin;
#          0.7 is the rig's default)
# Neither helped the cat (2026-12-20): its forelegs are one fused web, and keeping each leg's
# weights to itself put the whole stretch into the row of edges down the middle (13 times their
# length); cutting the web left black walls between the legs, since a fused mesh has no inner leg
# surface to show. Its blended weights looked cleanest. Check a fix with experiments/rig_audit.py
# (the `joins` row) and with textured renders before publishing it.
#
# The round trip itself changes nothing (checked on the cat: the same nodes, extras, pictures to
# the byte, 30 fps keys within 6e-8): the importer reads at the scene's rate (FPS, default 30),
# vertices are not merged, pictures go out as their original bytes, and each clip's extras
# (speed, once) are copied from the input.
import sys, os, json, struct
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
import rigkit as rk

src, dst = sys.argv[sys.argv.index('--') + 1:][:2]


def glb_json(path):
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + n])


SRC = glb_json(src)
bpy.ops.wm.read_homefile(use_empty=True)
# the importer turns times into frames at the scene's rate and the exporter samples at it: at
# Blender's default 24 a 30 fps clip was resampled (16 keys of the cat's walk became 13)
bpy.context.scene.render.fps = int(os.environ.get('FPS', 30))
bpy.ops.import_scene.gltf(filepath=src)
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
# the clips in the input's order (the catalogue lists them so; the importer sorts them by name)
order = [a['name'] for a in SRC.get('animations', [])]
actions = sorted(bpy.data.actions, key=lambda a: order.index(a.name) if a.name in order else len(order))
print('READ', os.path.basename(src), 'meshes', [(m.name, len(m.data.vertices)) for m in meshes], 'clips', [a.name for a in actions])

PARTS, GROIN = os.environ.get('PARTS') == '1', float(os.environ.get('GROIN', '0'))
if PARTS or GROIN > 0:
    for m in meshes:
        if PARTS:
            print('PARTS weights', m.name, rk.part_weights(m, rig), 'vertices kept to their own part')
        if GROIN > 0:
            print('GROIN', m.name, rk.groin_skin(m, rig, share=GROIN), 'vertices between the legs eased onto the body')
        bpy.ops.object.select_all(action='DESELECT')
        m.select_set(True)
        bpy.context.view_layer.objects.active = m
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)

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
for o in [rig, *meshes]:
    o.hide_set(False)
    o.hide_viewport = False
    o.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=dst, export_format='GLB', use_selection=True,
    export_animations=True, export_animation_mode='NLA_TRACKS',
    export_def_bones=True, export_skins=True, export_extras=True,
    export_force_sampling=True, export_optimize_animation_size=False,
    export_tangents=True, export_image_format='AUTO',
)
extras = {a['name']: a['extras'] for a in SRC.get('animations', []) if a.get('extras')}
rk.glb_set_extras(dst, extras)
print('WROTE', dst, f'{os.path.getsize(src) / 1e6:.2f} MB -> {os.path.getsize(dst) / 1e6:.2f} MB', rk.glb_summary(dst))
print('MOTION', {k: round(v, 3) for k, v in rk.glb_motion(dst).items()})
