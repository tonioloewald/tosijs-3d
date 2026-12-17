# Our own levels of detail from the dense mesh, with no Meshy remesh: a ~10k watertight
# voxel remesh shrink-wrapped and relaxed onto the dense surface (`Dog`, the rigkit name
# whatever the creature), and smaller symmetric collapse-decimates of it (`Body3k`, or the
# TRIS_LEVELS given) with any
# faces between the feet cut (rigkit.unfuse_midline); each is UV-unwrapped and gets its own
# colour and tangent-normal maps baked straight from the dense mesh (1024 and 512 pixels).
# usage: Blender -b -P remesh_bake.py -- dense.blend out.blend
# The dense file comes from dense_import.py (mesh `Dense`). Environment:
#   TRIS_LEVELS (3000: the smaller levels' triangles, comma-separated, each decimated from the
#   10k and named Body<n>k, e.g. 5000,1500 gives Body5k and Body1.5k; a coarser VOXEL at those
#   counts cut a frog's toes and left the toe pads floating, decimation keeps them),
#   QUADS (5200; the frog used 5000), FINE (200: the shrink-wrap target's voxel is the
#   longest side / FINE; the frog used 220), CAGE / RAY (0.006 / 0.022 of the longest side;
#   tighter, 0.005 / 0.018, keeps narrow gaps such as a frog's inner thighs from baking
#   the surface opposite), ROUGH (0.8; the frog 0.55), TEX (1024), TEX3 (512).
# Thin membranes and feather tips need care: a coarse voxel closes them (see
# references/creature-audit-2026-12.md).
# From Antigravity's cat and frog rebuilds (Dec 2026: run_cat_ab.py, remesh_and_bake_frog.py),
# paths made arguments and the frog's settings made options.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
import rigkit as rk

a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
env = lambda k, d: float(os.environ.get(k, d))
QUADS, FINE, CAGE, RAY, ROUGH = env('QUADS', 5200), env('FINE', 200), env('CAGE', 0.006), env('RAY', 0.022), env('ROUGH', 0.8)
TEX, TEX3 = int(env('TEX', 1024)), int(env('TEX3', 512))

bpy.ops.wm.open_mainfile(filepath=src)
high = bpy.data.objects['Dense']
lo, hi = rk.bounds(high)
L = max(hi - lo)
print('DENSE:', len(high.data.vertices), 'verts,', len(high.data.polygons), 'polys, L =', round(L, 4))


def select_only(o):
    for x in bpy.data.objects:
        x.select_set(x == o)
    bpy.context.view_layer.objects.active = o


def voxel_copy(src, size, name):
    o = bpy.data.objects.new(name, src.data.copy())
    bpy.context.collection.objects.link(o)
    o.data.materials.clear()
    select_only(o)
    o.data.remesh_voxel_size = size
    bpy.ops.object.voxel_remesh()
    return o


def bake_maps(obj, size, name, island):
    """UV-unwrap `obj`, give it a material, bake colour and tangent normals from the dense mesh."""
    select_only(obj)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=island)
    bpy.ops.object.mode_set(mode='OBJECT')
    col = bpy.data.images.new(f'{name}_color', size, size, alpha=False)
    nrm = bpy.data.images.new(f'{name}_normal', size, size, alpha=False)
    nrm.colorspace_settings.name = 'Non-Color'
    mat = bpy.data.materials.new(f'{name}Mat'); mat.use_nodes = True
    nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = ROUGH; bsdf.inputs['Metallic'].default_value = 0.0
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


# 1. ~10k: a voxel size found by one probe, shrink-wrapped onto a fine voxel copy and relaxed
fine = voxel_copy(high, L / FINE, 'Fine')
low = high.copy(); low.data = high.data.copy(); low.name = 'Dog'
bpy.context.collection.objects.link(low)
low.data.materials.clear()
select_only(low)
probe = L / 260.0
me0 = low.data.copy()
low.data.remesh_voxel_size = probe
bpy.ops.object.voxel_remesh()
n0 = len(low.data.polygons)
low.data = me0
low.data.remesh_voxel_size = probe * math.sqrt(n0 / QUADS)
bpy.ops.object.voxel_remesh()
for step in range(3):
    sw = low.modifiers.new('sw', 'SHRINKWRAP'); sw.target = fine; sw.wrap_method = 'NEAREST_SURFACEPOINT'
    bpy.ops.object.modifier_apply(modifier='sw')
    if step < 2:
        sm = low.modifiers.new('sm', 'SMOOTH'); sm.factor = 0.45; sm.iterations = 3
        bpy.ops.object.modifier_apply(modifier='sm')
bm = bmesh.new(); bm.from_mesh(low.data)
elens = sorted(e.calc_length() for e in bm.edges)
bmesh.ops.dissolve_degenerate(bm, dist=elens[len(elens) // 2] * 0.12, edges=bm.edges)
bm.to_mesh(low.data); bm.free(); low.data.update()
bpy.ops.object.shade_smooth()
tris10 = sum(len(p.vertices) - 2 for p in low.data.polygons)
print(f'10K: {len(low.data.polygons)} polys ({tris10} tris), topology {rk.topology(low)}')
bake_maps(low, TEX, 'body', 0.005)
print('BAKED 10k')

# 2. the smaller levels: symmetric collapse-decimates of the 10k, feet unfused, each its own bake
def label(n):
    return f'{n / 1000:g}k'


for n in [int(x) for x in os.environ.get('TRIS_LEVELS', '3000').split(',') if x.strip()]:
    low3 = low.copy(); low3.data = low.data.copy(); low3.name = f'Body{label(n)}'
    bpy.context.collection.objects.link(low3)
    select_only(low3)
    dec = low3.modifiers.new('sym_dec', 'DECIMATE')
    dec.decimate_type = 'COLLAPSE'; dec.ratio = n / tris10
    dec.use_symmetry = True; dec.symmetry_axis = 'X'; dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='sym_dec')
    bpy.ops.object.shade_smooth()
    fused = rk.unfuse_midline(low3)
    print(f'{label(n).upper()}: {sum(len(p.vertices) - 2 for p in low3.data.polygons)} tris, {rk.topology(low3)["pieces"].__len__()} pieces, faces cut between the feet {fused}')
    bake_maps(low3, TEX3, f'body{label(n)}', 0.008)
    print(f'BAKED {label(n)}')

bpy.data.objects.remove(fine, do_unlink=True)
bpy.data.objects.remove(high, do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=out)
print('SAVED', out)
