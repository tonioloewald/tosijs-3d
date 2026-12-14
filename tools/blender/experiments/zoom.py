# Close views of one region of a mesh object (edges drawn), around a point, from given directions.
# usage: Blender -b -P zoom.py -- file.blend object out x,y,z size dir1;dir2;...
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=a[0])
obs = [bpy.data.objects[n] for n in a[1].split(',')]; ob = obs[0]; out = a[2]
if len(obs) > 1:
    for x in bpy.data.objects: x.select_set(x in obs)
    bpy.context.view_layer.objects.active = ob
    keep = ob.data.copy(); ob2 = bpy.data.objects.new('Shown', keep); bpy.context.collection.objects.link(ob2)
    import bmesh
    bm = bmesh.new()
    for x in obs: bm.from_mesh(x.data)
    bm.to_mesh(keep); bm.free(); ob = ob2
c = Vector([float(x) for x in a[3].split(',')]); size = float(a[4])
dirs = [Vector([float(x) for x in d.split(',')]).normalized() for d in a[5].split(';')]
for o in list(bpy.data.objects): o.hide_render = o is not ob
wire = bpy.data.objects.new('Wire', ob.data.copy()); bpy.context.collection.objects.link(wire)
m = wire.modifiers.new('w', 'WIREFRAME'); m.thickness = float(__import__('os').environ.get('WT', 0.0006)); m.use_replace = True
ob.color = (0.75, 0.72, 0.68, 1); wire.color = (0.08, 0.08, 0.1, 1)
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'OBJECT'
sc.display.shading.show_backface_culling = False
sc.render.resolution_x = sc.render.resolution_y = 600
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = size
for i, d in enumerate(dirs):
    cam = bpy.data.objects.new('c%d' % i, cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = c + d * 2; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}-{i}.png'; bpy.ops.render.render(write_still=True)
