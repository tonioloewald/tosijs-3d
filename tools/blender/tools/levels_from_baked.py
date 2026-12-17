# More levels of detail for a creature that is already rigged and baked: each a symmetric
# collapse-decimate of its 10k (the baked file's `Dog`, at rest), the feet unfused, its colour
# and normals baked fresh from the dense mesh (placed as lods_any places levels), the 10k's
# weights copied at rest, exported with the same clips. The 10k, the rig and the clips are left
# exactly as they are (the German Shepherd was rigged before remesh_bake existed).
# usage: Blender -b -P levels_from_baked.py -- baked.blend dense.glb folder stem height|length value out_dir levels
#   folder/stem-10k.glb is what the levels are placed by (as lods_any); levels e.g. 5000,1500;
#   writes <out_dir>/<stem>-rigged-5k.glb, -1.5k.glb ...  Environment: TEX3 (512), CAGE / RAY.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
import rigkit as rk

a = sys.argv[sys.argv.index('--') + 1:]
baked, dense_path, folder, stem, measure, value, out_dir, levels = a[:8]
TEX3 = int(os.environ.get('TEX3', 512))
CAGE, RAY = float(os.environ.get('CAGE', 0.006)), float(os.environ.get('RAY', 0.022))
os.makedirs(out_dir, exist_ok=True)
scale, centre = rk.placement(os.path.join(folder, f'{stem}-10k.glb'), **{measure: float(value)})


def label(n):
    return f'{n / 1000:g}k'


def select_only(o):
    for x in bpy.data.objects:
        x.select_set(x == o)
    bpy.context.view_layer.objects.active = o


def bake_maps(obj, high, size, name):
    """UV-unwrap `obj` and bake its colour and tangent normals from `high` (as remesh_bake)."""
    lo, hi = rk.bounds(high)
    L = max(hi - lo)
    select_only(obj)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.008)
    bpy.ops.object.mode_set(mode='OBJECT')
    col = bpy.data.images.new(f'{name}_color', size, size, alpha=False)
    nrm = bpy.data.images.new(f'{name}_normal', size, size, alpha=False)
    nrm.colorspace_settings.name = 'Non-Color'
    mat = bpy.data.materials.new(f'{name}Mat'); mat.use_nodes = True
    nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.8; bsdf.inputs['Metallic'].default_value = 0.0
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = col
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm
    nm = nt.nodes.new('ShaderNodeNormalMap')
    obj.data.materials.clear(); obj.data.materials.append(mat)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4
    bk = sc.render.bake; bk.use_selected_to_active = True
    bk.cage_extrusion = L * CAGE; bk.max_ray_distance = L * RAY; bk.margin = 8
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.hide_render = o not in (high, obj)
    for o in bpy.data.objects:
        o.select_set(o in (high, obj))
    bpy.context.view_layer.objects.active = obj
    nt.nodes.active = tc; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
    nt.nodes.active = tn; bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
    nt.nodes.active = tc
    nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    col.pack(); nrm.pack()


for n in [int(x) for x in levels.split(',') if x.strip()]:
    bpy.ops.wm.open_mainfile(filepath=baked)
    rig, src = bpy.data.objects['Rig'], bpy.data.objects['Dog']
    actions = [t.strips[0].action for t in rig.animation_data.nla_tracks] if rig.animation_data else []
    high = rk.import_mesh(dense_path, 'Dense')
    rk.weld(high)
    rk.place(high, scale, centre)
    lvl = bpy.data.objects.new(f'Body{label(n)}', src.data.copy())
    bpy.context.collection.objects.link(lvl)
    lvl.matrix_world = src.matrix_world.copy()
    lvl.vertex_groups.clear(); lvl.data.materials.clear()
    select_only(lvl)
    tris = sum(len(p.vertices) - 2 for p in lvl.data.polygons)
    dec = lvl.modifiers.new('sym_dec', 'DECIMATE')
    dec.decimate_type = 'COLLAPSE'; dec.ratio = n / tris
    dec.use_symmetry = True; dec.symmetry_axis = 'X'; dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='sym_dec')
    bpy.ops.object.shade_smooth()
    fused = rk.unfuse_midline(lvl)
    bake_maps(lvl, high, TEX3, f'body{label(n)}')
    bpy.data.objects.remove(high, do_unlink=True)
    rep = rk.transfer_skin(src, lvl, rig)
    bpy.data.objects.remove(src, do_unlink=True)
    for tr in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(tr)
    path = rk.export_glb(os.path.join(out_dir, f'{stem}-rigged-{label(n)}.glb'), rig, [lvl], actions, jpeg=True)
    print('LEVEL', label(n), sum(len(p.vertices) - 2 for p in lvl.data.polygons), 'tris, pieces', len(rk.topology(lvl)['pieces']),
          'cut between the feet', fused, 'unweighted', rep['unweighted'], 'MB', round(os.path.getsize(path) / 1e6, 2),
          'clips', [x[0] for x in rk.glb_summary(path)['animations']])
