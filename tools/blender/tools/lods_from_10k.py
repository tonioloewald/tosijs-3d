# Levels of detail from a mesh that is already about 10k triangles (Meshy's remesh), for
# bodies the voxel remesh would hole: thin wings, membranes, feathers. The 10k is welded and
# stood at real size as `Dog`; each smaller level is a symmetric decimate of it (`Body5k`,
# `Body1.5k`, ...), keeping its UVs and texture. The result is what rig_quadruped_lods.py
# reads (remesh_bake.py's output, minus the bake).
# usage: Blender -b -P lods_from_10k.py -- mesh-10k.glb out.blend height|length value
# env TRIS_LEVELS (default 5000,1500)
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(HERE, '..'))
import bpy
import rigkit as rk

a = sys.argv[sys.argv.index('--') + 1:]
src, out, measure, value = a[0], a[1], a[2], float(a[3])
bpy.ops.wm.read_homefile(use_empty=True)
low = rk.prepare(src, **{measure: value})
low.name = 'Dog'
print('ISLANDS dropped', rk.drop_islands(low))
tris = sum(len(p.vertices) - 2 for p in low.data.polygons)
print('10K', tris, 'tris', rk.topology(low))
for target in (int(x) for x in os.environ.get('TRIS_LEVELS', '5000,1500').split(',')):
    o = low.copy()
    o.data = low.data.copy()
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('dec', 'DECIMATE')
    m.ratio = min(1.0, target / tris)
    m.use_symmetry = True
    m.symmetry_axis = 'X'
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='dec')
    label = f'{target / 1000:g}k'
    o.name = f'Body{label}'
    print(label, sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris')
bpy.ops.wm.save_as_mainfile(filepath=out)
