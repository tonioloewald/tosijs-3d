# A moment of a clip with the skin's edges drawn, close on a point, from given directions.
# usage: Blender -b -P posed_wire.py -- file.glb clip seconds out x,y,z size dir1;dir2
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, clip, secs, out = a[0], a[1], float(a[2]), a[3]
c = Vector([float(x) for x in a[4].split(',')]); size = float(a[5])
dirs = [Vector([float(x) for x in d.split(',')]).normalized() for d in a[6].split(';')]
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
act = next(x for x in bpy.data.actions if x.name == clip or x.name.startswith(clip + '|') or x.name.split('_')[0] == clip)
arm.animation_data_create(); arm.animation_data.action = act
if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
sc.render.fps = 30; sc.frame_set(int(round(act.frame_range[0] + secs * 30)))
body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
wire = body.copy(); wire.data = body.data; sc.collection.objects.link(wire)
m = wire.modifiers.new('w', 'WIREFRAME'); m.thickness = 0.0005; m.use_replace = True
body.color = (0.78, 0.74, 0.7, 1); wire.color = (0.05, 0.05, 0.08, 1)
for o in bpy.data.objects:
    if o.type == 'MESH' and o not in (body, wire): o.hide_render = True
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'OBJECT'
sc.render.resolution_x = sc.render.resolution_y = 600
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = size
for i, d in enumerate(dirs):
    cam = bpy.data.objects.new('c%d' % i, cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = c + d * 2; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}-{i}.png'; bpy.ops.render.render(write_still=True)
