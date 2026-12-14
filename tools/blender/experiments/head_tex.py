# Textured close views of a rigged GLB's head at rest (Workbench, texture colour).
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
arm.data.pose_position = 'REST'
W = arm.matrix_world; hb = arm.data.bones['head']
c = W @ hb.head_local.lerp(hb.tail_local, 0.3) + Vector((0, 0, 0.02))
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = sc.render.resolution_y = 500
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 0.16
for i, d in enumerate([(0, -1, 0.15), (0.8, -1, 0.55), (1, 0.2, 0.1), (0.3, 0.8, 0.6)]):
    d = Vector(d).normalized()
    cam = bpy.data.objects.new('c%d' % i, cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = c + d; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{a[1]}-{i}.png'; bpy.ops.render.render(write_still=True)
