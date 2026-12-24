# The meshes of a rigged .blend, unrigged, as remesh_bake's lods.blend (Dog and Body<n>k): what
# rig_quadruped_lods starts from, when that file is gone. Not from a rig whose bind was squared
# (SQUARE_BIND): its meshes stand with their legs turned.
# usage: Blender -b -P unrig.py -- rigged.blend out.blend
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=a[0])
keep = [o for o in bpy.data.objects if o.type == 'MESH' and (o.name == 'Dog' or o.name.startswith('Body'))]
print('OBJECTS', [(o.name, o.type, len(o.data.polygons) if o.type == 'MESH' else '') for o in bpy.data.objects])
for o in keep:
    o.hide_viewport = False; o.hide_set(False)
    m = o.matrix_world.copy(); o.parent = None; o.matrix_world = m
    for x in list(o.modifiers): o.modifiers.remove(x)
    o.vertex_groups.clear(); o.animation_data_clear()
    if o.data.shape_keys: o.shape_key_clear()
    print('KEPT', o.name, len(o.data.polygons), [round(v, 3) for v in o.dimensions], 'world', [round(v, 3) for v in o.matrix_world.to_scale()])
for o in list(bpy.data.objects):
    if o not in keep: bpy.data.objects.remove(o)
for x in list(bpy.data.actions): bpy.data.actions.remove(x)
bpy.ops.wm.save_as_mainfile(filepath=a[1])
