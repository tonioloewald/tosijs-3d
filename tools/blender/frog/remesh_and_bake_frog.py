# Frog step 3: the 10k voxel remesh and 3k symmetric decimate, baked from the dense mesh (the same method as tools/remesh_bake.py, with the frog's settings); saves frog_baked_lods.blend.
# usage: Blender -b -P remesh_and_bake_frog.py -- work_dir
# From Antigravity's tree frog rebuild (Dec 2026), paths made arguments.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from mathutils import Vector
import rigkit as rk

out_dir = sys.argv[sys.argv.index('--') + 1]   # the work folder the frog steps share
bpy.ops.wm.open_mainfile(filepath=os.path.join(out_dir, 'frog_rigged_proxy.blend'))

high = bpy.data.objects['FrogDense']
proxy = bpy.data.objects['FrogProxy']
rig = bpy.data.objects['Rig']

high.hide_viewport = False
high.hide_render = False
proxy.hide_viewport = True
proxy.hide_render = True

lo, hi = rk.bounds(high)
L = max(hi - lo)
print('HIGH:', len(high.data.vertices), 'verts,', len(high.data.polygons), 'polys, L =', round(L, 4))

def voxel_copy(src, size, name):
    o = bpy.data.objects.new(name, src.data.copy())
    bpy.context.collection.objects.link(o)
    o.data.materials.clear()
    for x in bpy.data.objects:
        x.select_set(x == o)
    bpy.context.view_layer.objects.active = o
    o.data.remesh_voxel_size = size
    bpy.ops.object.voxel_remesh()
    return o

# Fine smooth target to shrinkwrap onto (captures toe pads & webs cleanly)
fine = voxel_copy(high, L / 220.0, 'Fine')

# Build clean ~5000-quad (~10,000 tri) watertight voxel mesh
low = high.copy()
low.data = high.data.copy()
low.name = 'Frog10k'
bpy.context.collection.objects.link(low)
low.data.materials.clear()
for o in bpy.data.objects:
    o.select_set(o == low)
bpy.context.view_layer.objects.active = low

probe = L / 260.0
me0 = low.data.copy()
low.data.remesh_voxel_size = probe
bpy.ops.object.voxel_remesh()
n0 = len(low.data.polygons)
target_quads = int(os.environ.get('FROG_QUADS', 5000))   # the larger level: 5000 quads, about 10k triangles
low.data = me0
low.data.remesh_voxel_size = probe * math.sqrt(n0 / target_quads)
bpy.ops.object.voxel_remesh()

# Shrinkwrap + relax to hug the dense surface cleanly without pinching
for step in range(3):
    sw = low.modifiers.new('sw', 'SHRINKWRAP')
    sw.target = fine
    sw.wrap_method = 'NEAREST_SURFACEPOINT'
    bpy.ops.object.modifier_apply(modifier='sw')
    if step < 2:
        sm = low.modifiers.new('sm', 'SMOOTH')
        sm.factor = 0.45
        sm.iterations = 3
        bpy.ops.object.modifier_apply(modifier='sm')

# Clean degenerate edges
bm = bmesh.new()
bm.from_mesh(low.data)
elens = sorted(e.calc_length() for e in bm.edges)
bmesh.ops.dissolve_degenerate(bm, dist=elens[len(elens) // 2] * 0.12, edges=bm.edges)
bm.to_mesh(low.data)
bm.free()
low.data.update()

bpy.ops.object.shade_smooth()
topo10 = rk.topology(low)
tris10 = sum(len(p.vertices) - 2 for p in low.data.polygons)
print(f'FROG 10K: {len(low.data.polygons)} polys ({tris10} tris), {len(low.data.vertices)} verts, topo={topo10}')

# Smart UV unwrap
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.005)
bpy.ops.object.mode_set(mode='OBJECT')

# Bake 1024x1024 Base Color + Tangent-Space Normal map directly from Meshy's 1.04M dense GLB
TEX = 1024
def make_img(name, color=True):
    im = bpy.data.images.new(name, TEX, TEX, alpha=False)
    if not color:
        im.colorspace_settings.name = 'Non-Color'
    return im

col_img = make_img('frog_base_color', True)
nrm_img = make_img('frog_normal', False)

mat = bpy.data.materials.new('FrogMat')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = 0.55  # subtle amphibian satin sheen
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
# Tighter cage extrusion so narrow inner-thigh / web gaps never ray-hit across the opposite surface
bk.cage_extrusion = L * 0.005
bk.max_ray_distance = L * 0.018
bk.margin = 8

for o in bpy.data.objects:
    if o.type == 'MESH' and o not in (high, low):
        o.hide_render = True
for o in bpy.data.objects:
    o.select_set(o in (high, low))
bpy.context.view_layer.objects.active = low

nt.nodes.active = tc
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
print('BAKED diffuse color')
nt.nodes.active = tn
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
print('BAKED tangent normal')
nt.nodes.active = tc  # keep Base Color active for Workbench preview

nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
col_img.pack()
nrm_img.pack()

# Build clean symmetric 3k LOD from Frog10k (plain Collapse Decimate with X-symmetry preserves
# curvature evenly across eyes, back, limbs, and toe pads without creating spiky weight cliffs),
# then unwrap & bake its own 512px albedo + normal map directly from FrogDense for zero UV distortion!
low3 = low.copy()
low3.data = low.data.copy()
low3.name = 'Frog3k'
bpy.context.collection.objects.link(low3)

for o in bpy.data.objects:
    o.select_set(o == low3)
bpy.context.view_layer.objects.active = low3

dec = low3.modifiers.new('sym_decimate', 'DECIMATE')
dec.decimate_type = 'COLLAPSE'
dec.ratio = float(os.environ.get('FROG_TRIS3', 3000)) / tris10   # the smaller level's triangles
dec.use_symmetry = True
dec.symmetry_axis = 'X'
dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='sym_decimate')
bpy.ops.object.shade_smooth()

# Re-unwrap and bake crisp 512px textures directly from FrogDense
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.008)
bpy.ops.object.mode_set(mode='OBJECT')

col3 = bpy.data.images.new('frog3k_base_color', 512, 512, alpha=False)
nrm3 = bpy.data.images.new('frog3k_normal', 512, 512, alpha=False)
nrm3.colorspace_settings.name = 'Non-Color'
mat3 = bpy.data.materials.new('Frog3kMat')
mat3.use_nodes = True
nt3 = mat3.node_tree; bsdf3 = nt3.nodes['Principled BSDF']
bsdf3.inputs['Roughness'].default_value = 0.55; bsdf3.inputs['Metallic'].default_value = 0.0
tc3 = nt3.nodes.new('ShaderNodeTexImage'); tc3.image = col3
tn3 = nt3.nodes.new('ShaderNodeTexImage'); tn3.image = nrm3
nm3 = nt3.nodes.new('ShaderNodeNormalMap')
low3.data.materials.clear(); low3.data.materials.append(mat3)

for o in bpy.data.objects:
    if o.type == 'MESH':
        o.hide_render = (o not in (high, low3))
for o in bpy.data.objects:
    o.select_set(o in (high, low3))
bpy.context.view_layer.objects.active = low3
nt3.nodes.active = tc3; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
nt3.nodes.active = tn3; bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
nt3.nodes.active = tc3
nt3.links.new(tc3.outputs['Color'], bsdf3.inputs['Base Color'])
nt3.links.new(tn3.outputs['Color'], nm3.inputs['Color'])
nt3.links.new(nm3.outputs['Normal'], bsdf3.inputs['Normal'])
col3.pack(); nrm3.pack()
print('BAKED 3k diffuse + normal')

tris3 = sum(len(p.vertices) - 2 for p in low3.data.polygons)
topo3 = rk.topology(low3)
print(f'FROG 3K (rig-weighted): {len(low3.data.polygons)} polys ({tris3} tris), {len(low3.data.vertices)} verts, topo={topo3}')

# Remove heavy temp meshes from blend before saving stage2
bpy.data.objects.remove(fine, do_unlink=True)
bpy.data.objects.remove(high, do_unlink=True)
bpy.data.objects.remove(proxy, do_unlink=True)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'frog_baked_lods.blend'))
print('SAVED frog_baked_lods.blend')

# Render textured + wireframe comparison of 10k and 3k
def render_check(obj_to_show, prefix):
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.hide_viewport = (o != obj_to_show)
            o.hide_render = (o != obj_to_show)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'TEXTURE'
    sc.display.shading.show_object_outline = False
    sc.render.resolution_x = 640
    sc.render.resolution_y = 640
    sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 55
    lo_, hi_ = rk.bounds(obj_to_show)
    centre = (lo_ + hi_) / 2
    sz = (hi_ - lo_).length
    d = Vector((-0.72, -1.0, 0.42)).normalized()
    cam.location = centre + d * sz * 1.45
    cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out_dir, f'{prefix}-tex.png')
    bpy.ops.render.render(write_still=True)

    # Wireframe view from top-3/4 to inspect edge density at joints and toes
    cam.location = centre + Vector((0.0, -0.35, 1.0)).normalized() * sz * 1.45
    cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.display.shading.color_type = 'SINGLE'
    sc.display.shading.single_color = (0.78, 0.78, 0.78)
    w = obj_to_show.copy(); w.data = obj_to_show.data.copy()
    sc.collection.objects.link(w)
    dark = bpy.data.materials.new('wire'); dark.diffuse_color = (0.06, 0.06, 0.06, 1)
    w.data.materials.clear(); w.data.materials.append(dark)
    mod = w.modifiers.new('wf', 'WIREFRAME'); mod.thickness = sz * 0.0012
    sc.display.shading.color_type = 'MATERIAL'
    grey = bpy.data.materials.new('grey'); grey.diffuse_color = (0.78, 0.78, 0.78, 1)
    orig_mats = list(obj_to_show.data.materials)
    obj_to_show.data.materials.clear(); obj_to_show.data.materials.append(grey)
    sc.render.filepath = os.path.join(out_dir, f'{prefix}-wire.png')
    bpy.ops.render.render(write_still=True)
    obj_to_show.data.materials.clear()
    for m in orig_mats: obj_to_show.data.materials.append(m)
    bpy.data.objects.remove(w, do_unlink=True)
    bpy.data.objects.remove(cam, do_unlink=True)

render_check(low, 'lod10k')
render_check(low3, 'lod3k')
print('Rendered lod10k and lod3k tex + wire checks')
