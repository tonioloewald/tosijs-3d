# Views of a mesh object with its edges drawn: front, side, below, diagonal, back diagonal.
# usage: Blender -b -P cage_look.py -- file.blend object outprefix [focus: whole|front|hind|head]
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=a[0])
ob = bpy.data.objects[a[1]]; out = a[2]; focus = a[3] if len(a) > 3 else 'whole'
for o in bpy.data.objects:
    o.hide_render = o is not ob
wire = bpy.data.objects.new('Wire', ob.data.copy()); bpy.context.collection.objects.link(wire)
wire.matrix_world = ob.matrix_world.copy()
m = wire.modifiers.new('w', 'WIREFRAME'); m.thickness = 0.0009; m.use_replace = True
ob.color = (0.75, 0.72, 0.68, 1); wire.color = (0.08, 0.08, 0.1, 1)
pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
c = (lo + hi) / 2; size = max(hi - lo)
if focus == 'front': c = Vector((0, lo.y + 0.3 * (hi.y - lo.y), (lo.z + hi.z) / 2)); size *= 0.45
if focus == 'hind': c = Vector((0, lo.y + 0.62 * (hi.y - lo.y), (lo.z + hi.z) / 2)); size *= 0.45
if focus == 'head': c = Vector((0, lo.y + 0.08 * (hi.y - lo.y), lo.z + 0.75 * (hi.z - lo.z))); size *= 0.3
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'OBJECT'
sc.render.resolution_x = sc.render.resolution_y = 640
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = size * 1.05
for name, d in (('front', (0, -1, 0.0001)), ('side', (1, 0, 0.0001)), ('below', (0.0001, 0.3, -1)), ('diag', (0.8, -1, 0.55)), ('backdiag', (0.8, 1, 0.45))):
    d = Vector(d).normalized()
    cam = bpy.data.objects.new(name, cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = c + d * size * 3; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}-{name}.png'; bpy.ops.render.render(write_still=True)
