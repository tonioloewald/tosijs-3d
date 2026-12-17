# A Meshy dense mesh into a working file, at real size: imported (welded), scaled so the
# top of the head (the highest point in the front half, so a raised tail does not count)
# stands `ear_height` metres above the ground, and centred on the ground under the body.
# Prints the paws' centres and the gaps between left and right paws (a reduction can fuse
# feet closer than a few millimetres, see rigkit.unfuse_midline).
# usage: Blender -b -P dense_import.py -- dense.glb out.blend ear_height [renders_dir]
# (the cat: 0.335). The mesh is named `Dense`.
# From Antigravity's cat rebuild (Dec 2026, inspect_cat.py), paths made arguments.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
from mathutils import Vector
import rigkit as rk

a = sys.argv[sys.argv.index('--') + 1:]
src, out, ear_height = a[0], a[1], float(a[2])
renders = a[3] if len(a) > 3 else None

rk.clear()
obj = rk.import_mesh(src, 'Dense')
lo, hi = rk.bounds(obj)
print('DENSE verts/polys:', len(obj.data.vertices), len(obj.data.polygons))
ear_z = max(v.co.z for v in obj.data.vertices if v.co.y < (lo.y + hi.y) / 2)
s = ear_height / (ear_z - lo.z)
centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
for v in obj.data.vertices:
    v.co = (v.co - centre) * s
obj.data.update()
lo, hi = rk.bounds(obj)
print(f'DENSE scaled by {s:.4f}:', [round(x, 4) for x in lo], 'to', [round(x, 4) for x in hi])

low_pts = [v.co for v in obj.data.vertices if v.co.z < 0.09 * ear_height]
def gap(front):
    side = [p for p in low_pts if (p.y < 0) == front]
    left = min((p.x for p in side if p.x > 0), default=0)
    right = max((p.x for p in side if p.x < 0), default=0)
    return (left - right) * 1000
print(f'CLEARANCE: front paw gap {gap(True):.1f} mm, hind paw gap {gap(False):.1f} mm')

if renders:
    os.makedirs(renders, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
    sc.render.resolution_x = sc.render.resolution_y = 640
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    c0, ext = (lo + hi) / 2, hi - lo
    cam.data.ortho_scale = max(ext) * 1.18
    for name, d in (('front', Vector((0, -1, 0))), ('side', Vector((1, 0, 0))), ('back', Vector((0, 1, 0))), ('top', Vector((0, 0, 1)))):
        cam.location = c0 + d * max(ext) * 3.0
        cam.rotation_euler = (c0 - cam.location).to_track_quat('-Z', 'Y').to_euler()
        if name == 'top':
            cam.rotation_euler.z += math.pi
        sc.render.filepath = os.path.join(renders, f'dense-{name}.png')
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=out)
print('SAVED', out)
