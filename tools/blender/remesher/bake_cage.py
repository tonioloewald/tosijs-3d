# bake_cage.py: UVs on a cage, colour and normals baked from the dense mesh (as remesh_bake
# does), then written as a GLB in the dense mesh's own frame, so swap_body places it.
# usage: Blender -b -P bake_cage.py -- cage.blend old10k.glb height out.glb [tex]
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, old, height, out = a[0], a[1], float(a[2]), a[3]
TEX = int(a[4]) if len(a) > 4 else 1024
bpy.ops.wm.open_mainfile(filepath=src)
high = bpy.data.objects['High']; low = bpy.data.objects[os.environ.get('CAGE', 'Cage')]
EARS_OB = os.environ.get('EARS_OB', 'Ears')
# the rigid parts (ear shells) at this level go into the same mesh, as islands
if EARS_OB in bpy.data.objects:
    for o in bpy.data.objects: o.select_set(o in (low, bpy.data.objects[EARS_OB]))
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.join()
lo, hi = rk.bounds(high); L = max(hi - lo)
for o in bpy.data.objects: o.select_set(o == low)
bpy.context.view_layer.objects.active = low
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')
def image(name, color=True):
    im = bpy.data.images.new(name, TEX, TEX, alpha=False)
    if not color: im.colorspace_settings.name = 'Non-Color'
    return im
col_img, nrm_img = image('base_color'), image('normal', False)
mat = bpy.data.materials.new('cat'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = 0.8; bsdf.inputs['Metallic'].default_value = 0.0
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = col_img
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm_img
nm = nt.nodes.new('ShaderNodeNormalMap')
low.data.materials.clear(); low.data.materials.append(mat)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4
bk = sc.render.bake; bk.use_selected_to_active = True
bk.cage_extrusion = L * 0.012; bk.max_ray_distance = L * 0.03; bk.margin = 6
for o in bpy.data.objects:
    if o.type == 'MESH' and o not in (high, low): o.hide_render = True
for o in bpy.data.objects: o.select_set(o in (high, low))
bpy.context.view_layer.objects.active = low
nt.nodes.active = tc; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}); print('BAKED colour')
nt.nodes.active = tn; bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT'); print('BAKED normal')
nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
for im in (col_img, nrm_img): im.pack()
# back into the dense mesh's own frame (cage.py placed it as stand placed the old 10k)
ref = rk.import_mesh(old, 'Ref'); rlo, rhi = rk.bounds(ref)
s = height / (rhi.z - rlo.z); centre = Vector(((rlo.x + rhi.x) / 2, (rlo.y + rhi.y) / 2, rlo.z))
bpy.data.objects.remove(ref, do_unlink=True)
for v in low.data.vertices: v.co = v.co / s + centre
low.data.update()
for o in list(bpy.data.objects):
    if o is not low: bpy.data.objects.remove(o, do_unlink=True)
low.name = 'Cat'
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88, export_apply=True)
print('WROTE', out, round(os.path.getsize(out) / 1e6, 2), 'MB', len(low.data.polygons), 'faces')
