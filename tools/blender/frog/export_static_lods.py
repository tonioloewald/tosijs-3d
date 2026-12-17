# Frog step 5: the unrigged 10k and 3k GLBs (the library's static levels).
# usage: Blender -b -P export_static_lods.py -- work_dir
# From Antigravity's tree frog rebuild (Dec 2026), paths made arguments.
import sys, os
import bpy

out_dir = sys.argv[sys.argv.index('--') + 1]   # the work folder the frog steps share
bpy.ops.wm.open_mainfile(filepath=os.path.join(out_dir, 'frog_baked_lods.blend'))

for name, fname in (('Frog10k', 'static-tree-frog-10k.glb'), ('Frog3k', 'static-tree-frog-3k.glb')):
    obj = bpy.data.objects[name]
    for o in bpy.data.objects:
        o.hide_set(o != obj)
        o.hide_viewport = (o != obj)
        o.select_set(o == obj)
    bpy.context.view_layer.objects.active = obj
    if any(len(p.vertices) > 3 for p in obj.data.polygons):
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.quads_convert_to_tris(quad_method='FIXED', ngon_method='BEAUTY')
        bpy.ops.object.mode_set(mode='OBJECT')
    path = os.path.join(out_dir, fname)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True,
        export_tangents=True, export_image_format='JPEG', export_jpeg_quality=88,
    )
    print('WROTE', fname, round(os.path.getsize(path) / 1e6, 2), 'MB')
