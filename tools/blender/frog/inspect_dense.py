# Frog step 1: the dense mesh stood at 0.40 m long, four views rendered, and a rough proxy for landmarks and the rig (FrogProxy); saves frog_stage1.blend.
# usage: Blender -b -P inspect_dense.py -- work_dir dense.glb [older.glb]
# From Antigravity's tree frog rebuild (Dec 2026), paths made arguments.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from mathutils import Vector
import rigkit as rk

src = sys.argv[sys.argv.index('--') + 2]   # the dense Meshy GLB
out_dir = sys.argv[sys.argv.index('--') + 1]   # the work folder the frog steps share
os.makedirs(out_dir, exist_ok=True)

rk.clear()
# A tree frog (Hyla japonica) is ~0.045 m real size, or ~0.35 m for a visible game-scale frog.
# Let's first inspect raw dimensions, then normalize to length=0.35 m (or check real frog height).
# Actually let's stand at length=0.30 m (nose-to-rump ~0.30m) so Blender viewport/voxel math has nice scale;
# we can scale to any real-world metre size at export. Wait: check what existing tree-frog-10k.glb size is!
_args = sys.argv[sys.argv.index('--') + 1:]
if len(_args) > 2:   # an older mesh to compare sizes with (optional)
    old_obj = rk.import_mesh(_args[2], 'Old')
    olo, ohi = rk.bounds(old_obj)
    print('OLD raw bounds:', [round(x, 3) for x in olo], 'to', [round(x, 3) for x in ohi], 'size:', [round(x, 3) for x in ohi - olo])
    bpy.data.objects.remove(old_obj, do_unlink=True)

obj = rk.import_mesh(src, 'FrogDense')
lo, hi = rk.bounds(obj)
print('DENSE raw bounds:', [round(x, 3) for x in lo], 'to', [round(x, 3) for x in hi], 'size:', [round(x, 3) for x in hi - lo])
print('DENSE verts/polys:', len(obj.data.vertices), len(obj.data.polygons))

# Stand at length=0.40 m so units are comfortable; remember scale factor to map back if needed
s = rk.stand(obj, length=0.40)
lo, hi = rk.bounds(obj)
print('DENSE stood (length=0.40):', [round(x, 3) for x in lo], 'to', [round(x, 3) for x in hi], 'size:', [round(x, 3) for x in hi - lo])

# Render 4 orthographic views (front, side, top, back) with textured Workbench shading
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.render.resolution_x = 640
scene.render.resolution_y = 640
scene.view_settings.view_transform = 'Standard'

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.type = 'ORTHO'

centre = (lo + hi) / 2
extent = hi - lo
ortho_scale = max(extent) * 1.18
cam.data.ortho_scale = ortho_scale

views = {
    'front': (Vector((0, -1, 0)), 'Z'),
    'side': (Vector((1, 0, 0)), 'Z'),
    'back': (Vector((0, 1, 0)), 'Z'),
    'top': (Vector((0, 0, 1)), 'Y'),
    'bottom': (Vector((0, 0, -1)), 'Y'),
}

for name, (d, up) in views.items():
    cam.location = centre + d * max(extent) * 3.0
    if name == 'top':
        # looking down -Z: make up axis Y then flip Z-rotation by 180 deg so nose (-Y) points up
        rot = (centre - cam.location).to_track_quat('-Z', 'Y')
        cam.rotation_euler = rot.to_euler()
        cam.rotation_euler.z += math.pi
    elif name == 'bottom':
        rot = (centre - cam.location).to_track_quat('-Z', 'Y')
        cam.rotation_euler = rot.to_euler()
    else:
        rot = (centre - cam.location).to_track_quat('-Z', 'Y')
        cam.rotation_euler = rot.to_euler()
    scene.render.filepath = os.path.join(out_dir, f'dense-{name}.png')
    bpy.ops.render.render(write_still=True)

# Stage 1: Fast naive Blender proxy (voxel remesh, ~10-12k faces, no UVs/bake)
proxy = obj.copy()
proxy.data = obj.data.copy()
proxy.name = 'FrogProxy'
scene.collection.objects.link(proxy)
proxy.data.materials.clear()
for o in bpy.data.objects:
    o.select_set(o == proxy)
bpy.context.view_layer.objects.active = proxy

L = max(extent)
# Probe fine voxel then target ~6000 quads (~12k tris) for a crisp proxy that keeps toes separate!
probe = L / 240.0
me0 = proxy.data.copy()
proxy.data.remesh_voxel_size = probe
bpy.ops.object.voxel_remesh()
n0 = len(proxy.data.polygons)
target_quads = 6000
proxy.data = me0
proxy.data.remesh_voxel_size = probe * math.sqrt(n0 / target_quads)
bpy.ops.object.voxel_remesh()
topo = rk.topology(proxy)
print('PROXY faces:', len(proxy.data.polygons), 'verts:', len(proxy.data.vertices), 'voxel:', round(proxy.data.remesh_voxel_size, 5), 'topo:', topo)

# Save blend with both Dense (for later bake) and Proxy (for landmarking/rigging)
# Remove camera first
bpy.data.objects.remove(cam, do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'frog_stage1.blend'))
print('SAVED frog_stage1.blend')
