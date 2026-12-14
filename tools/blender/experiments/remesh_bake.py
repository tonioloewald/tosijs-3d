# An even, quad-based mesh for rigging from a Meshy original: voxel remesh (watertight),
# QuadriFlow to `faces` quads (mirrored across X), fresh UVs, and the original's colour
# and normals baked onto it at `tex` px. Writes out.glb (JPEG pictures).
# usage: Blender -b -P remesh_bake.py -- full.glb out.glb [faces] [tex]
import bpy, sys, os, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
FACES = int(a[2]) if len(a) > 2 else 5200
TEX = int(a[3]) if len(a) > 3 else 1024
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
high = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
bpy.context.view_layer.objects.active = high
for o in bpy.data.objects: o.select_set(o == high)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
L = max(high.dimensions)
print('HIGH', len(high.data.vertices), 'verts, size', [round(d, 3) for d in high.dimensions])

# WHISKERS, FIRST: flatten them onto the skin before anything is remeshed. Their roots
# are thick bundles: left in, a voxel remesh grew a jagged lump on each cheek, and baked
# over, they smeared dark streaks. Only round the muzzle (in front of the eyes and below
# them, so the ears keep their shape): anything standing more than WHISK of the length
# off a smoothed copy goes down onto it, so the strands bake as pale streaks.
import bmesh
from mathutils.bvhtree import BVHTree
HUG = float(os.environ.get('HUG', 150))
WHISK = float(os.environ.get('WHISK', 0.004))
def voxel_copy(src, size):
    o = bpy.data.objects.new('vx', src.data.copy()); bpy.context.collection.objects.link(o)
    for x in bpy.data.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o
    o.data.remesh_voxel_size = size
    bpy.ops.object.voxel_remesh()
    return o
smooth0 = voxel_copy(high, L / float(os.environ.get('WREF', 60)))  # coarse: whisker bundles vanish
sb = bmesh.new(); sb.from_mesh(smooth0.data)
tree0 = BVHTree.FromBMesh(sb)
ys = [v.co.y for v in sb.verts]
y0, y1 = min(ys), max(ys)
# the head end is the end with the higher top (a tail can reach further than a nose)
top0 = max(v.co.z for v in sb.verts if v.co.y < y0 + 0.2 * (y1 - y0))
top1 = max(v.co.z for v in sb.verts if v.co.y > y1 - 0.2 * (y1 - y0))
fsign = -1 if top0 > top1 else 1
nose = max(sb.verts, key=lambda v: v.co.y * fsign).co.copy()
sb.free()
bpy.data.objects.remove(smooth0, do_unlink=True)
hb = bmesh.new(); hb.from_mesh(high.data)
moved = 0
for v in hb.verts:
    if (nose.y - v.co.y) * fsign > 0.08 * L or v.co.z > nose.z + 0.03 * L:
        continue
    loc, n, _i, d = tree0.find_nearest(v.co)
    if loc is not None and d > WHISK * L:
        v.co = loc; moved += 1
hb.to_mesh(high.data); high.data.update(); hb.free()
print('WHISKERS flattened', moved, 'vertices round the muzzle; nose at', [round(x, 3) for x in nose])

# the low mesh: a copy, voxel remeshed, then QuadriFlow
low = high.copy(); low.data = high.data.copy(); low.name = 'Low'
bpy.context.collection.objects.link(low)
low.data.materials.clear()
for o in bpy.data.objects: o.select_set(o == low)
bpy.context.view_layer.objects.active = low
# voxel remesh: even quads, watertight. (QuadriFlow is a background job that never runs
# in a headless Blender.) A probe at a fine size measures how faces scale, then the size
# that gives FACES.
probe = L / 260
me0 = low.data.copy()
low.data.remesh_voxel_size = probe
bpy.ops.object.voxel_remesh()
n0 = len(low.data.polygons)
# the fine voxel copy is the surface the low mesh hugs: too coarse for whiskers, so the
# cheek's vertices are not pulled out along them (hugging the original did that)
# the surface to hug: a coarser voxel copy (HUG of the length), which smooths the
# whisker roots' bundles away; still finer than the quads
hug = me0.copy()
low.data = hug
low.data.remesh_voxel_size = L / HUG
bpy.ops.object.voxel_remesh()
fine = bpy.data.objects.new('Fine', low.data.copy()); bpy.context.collection.objects.link(fine)
fine.matrix_world = low.matrix_world.copy()
probe_w = L / HUG
low.data = me0
whiskers = bpy.data.objects.new('Whiskers', bpy.data.meshes.new('Whiskers')); bpy.context.collection.objects.link(whiskers)
low.data.remesh_voxel_size = probe * math.sqrt(n0 / FACES)
bpy.ops.object.voxel_remesh()
quads = sum(1 for p in low.data.polygons if len(p.vertices) == 4)
print('VOXEL', len(low.data.polygons), 'faces,', quads, 'quads,', len(low.data.vertices), 'verts, voxel', round(low.data.remesh_voxel_size, 4))
# hug the original surface again
# hug, relax the quads (hugging bunches vertices: collapsed faces), hug again
for step in range(3):
    sw = low.modifiers.new('sw', 'SHRINKWRAP'); sw.target = fine; sw.wrap_method = 'NEAREST_SURFACEPOINT'
    bpy.ops.object.modifier_apply(modifier='sw')
    if step < 2:
        sm = low.modifiers.new('sm', 'SMOOTH'); sm.factor = 0.5; sm.iterations = 4
        bpy.ops.object.modifier_apply(modifier='sm')
import bmesh as _bm
_b = _bm.new(); _b.from_mesh(low.data)
# DE-SPIKE: a vertex standing off its neighbours' average by more than half the mesh's
# typical edge goes to that average (whisker stubs left single-vertex spikes)
_e0 = sorted(e.calc_length() for e in _b.edges); _med = _e0[len(_e0) // 2]
spikes = 0
for _ in range(4):
    moves = []
    for v in _b.verts:
        if not v.link_edges: continue
        avg = sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges)
        if (v.co - avg).length > 0.5 * _med: moves.append((v, avg))
    for v, avg in moves: v.co = avg
    spikes += len(moves)
print('DESPIKE moved', spikes)
# and round the muzzle and brows, where the whiskers grew, a few gentle passes
region = [v for v in _b.verts if (nose.y - v.co.y) * fsign <= 0.09 * L and v.co.z <= nose.z + 0.08 * L]
for _ in range(6):
    new_co = {}
    for v in region:
        if v.link_edges:
            avg = sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges)
            new_co[v] = v.co.lerp(avg, 0.5)
    for v, c in new_co.items(): v.co = c
print('MUZZLE smoothed', len(region), 'vertices')
# collapsed faces (vertices bunched together by the hug) come out
_e = sorted(e.calc_length() for e in _b.edges)
_bm.ops.dissolve_degenerate(_b, dist=_e[len(_e) // 2] * 0.15, edges=_b.edges)
_b.to_mesh(low.data); low.data.update()
areas = sorted(f.calc_area() for f in _b.faces)
print('FACE AREA min', areas[0], 'median', areas[len(areas) // 2], 'tiny', sum(1 for x in areas if x < areas[len(areas) // 2] * 0.05))
_b.free()
bpy.ops.object.shade_smooth()

# UVs
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')

# the material the bake writes into
def image(name, color=True):
    im = bpy.data.images.new(name, TEX, TEX, alpha=False)
    if not color: im.colorspace_settings.name = 'Non-Color'
    return im
col_img, nrm_img = image('base_color'), image('normal', False)
mat = bpy.data.materials.new('cat'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = 0.8
bsdf.inputs['Metallic'].default_value = 0.0
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = col_img
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm_img
nm = nt.nodes.new('ShaderNodeNormalMap')
low.data.materials.append(mat)

sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 4
bk = sc.render.bake
bk.use_selected_to_active = True
bk.cage_extrusion = L * 0.012
bk.max_ray_distance = L * 0.03
bk.margin = 6
bpy.data.objects.remove(fine, do_unlink=True)
whiskers.hide_render = True
for o in bpy.data.objects: o.select_set(o in (high, low))
bpy.context.view_layer.objects.active = low
nt.nodes.active = tc
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
print('BAKED colour')
nt.nodes.active = tn
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
print('BAKED normal')
# wire the pictures in
nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
for im in (col_img, nrm_img):
    im.filepath_raw = os.path.join(os.path.dirname(out), f'{os.path.basename(out)[:-4]}-{im.name}.png')
    im.file_format = 'PNG'; im.save()
    im.pack()
# only the low mesh goes out, the whiskers joined to it with a plain light material
bpy.data.objects.remove(high, do_unlink=True)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o not in (low, whiskers): bpy.data.objects.remove(o, do_unlink=True)
if len(whiskers.data.polygons):
    wm = bpy.data.materials.new('whiskers'); wm.use_nodes = True
    wbs = wm.node_tree.nodes['Principled BSDF']
    wbs.inputs['Base Color'].default_value = (0.85, 0.85, 0.82, 1); wbs.inputs['Roughness'].default_value = 0.5
    whiskers.data.materials.clear(); whiskers.data.materials.append(wm)
    whiskers.hide_render = False
    for o in bpy.data.objects: o.select_set(o in (low, whiskers))
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.join()
else:
    bpy.data.objects.remove(whiskers, do_unlink=True)
low.name = 'Cat'
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88,
                          export_apply=True, use_selection=False)
print('WROTE', out, round(os.path.getsize(out) / 1e6, 2), 'MB')
