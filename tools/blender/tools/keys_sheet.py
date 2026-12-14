# render each lying key pose (or frames of a clip) from above and at three quarters
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
from mathutils import Vector
blend, outdir, what = sys.argv[sys.argv.index('--') + 1:][:3]
views = sys.argv[sys.argv.index('--') + 4] if len(sys.argv) > sys.argv.index('--') + 4 else 'top,q34'
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
rig = bpy.data.objects['Rig']
C = rk.find_controls(rig)
K = rk.action_keys(rig, C)
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT') or o.type == 'EMPTY':
        o.hide_render = True
rig.hide_render = True
mesh = [o for o in rig.children if o.type == 'MESH'][0]
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (0.7, 0.1, 0.6); sc.collection.objects.link(sun)
w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.6, 0.65, 1); sc.world = w
bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
fl = bpy.context.active_object; fm = bpy.data.materials.new('f'); fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.35, 0.33, 0.3, 1); fl.data.materials.append(fm)
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 480, 380
sc.view_settings.view_transform = 'Standard'
L = max(rk.bounds(mesh)[1].y - rk.bounds(mesh)[0].y, 0.3)
dirs = {'hindq': (0.9, 0.9, 0.15), 'chestlow': (0.9, -0.9, -0.05), 'rear': (0, 1, 0.25), 'fronts': (0, -1, 0.15), 'low': (1, -0.25, 0.05), 'top': (0.001, 0.0, 1), 'q34': (1, -1, 0.8), 'side': (1, 0, 0.12), 'front': (0, -1, 0.3), 'back': (-0.4, 1, 0.6)}
items = []
if what.startswith('gait:'):
    _, kind, ts = what.split(':')
    L4 = sum(c['length'] for c in C.values()) / 4
    T = rk.gait_timing(kind, L4)
    items = [(f'{kind}-{t}', lambda t=float(t), kind=kind: rk.pose_gait(rig, C, kind, t, T)) for t in ts.split(',')]
elif what.startswith('clip:'):
    _, fn, n = what.split(':')
    items = [(f'{fn}-{i}', lambda i=i, fn=fn, n=n: getattr(rk, fn)(rig, C, i / (int(n) - 1))) for i in range(int(n))]
else:
    for k in what.split(','):
        items.append((k, lambda k=k: (rk.reset_pose(rig), rk.pose_through(rig, C, K, [(0.0, k)], 0.0))))
for name, do in items:
    do()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); ev = mesh.evaluated_get(dg)
    pts = [ev.matrix_world @ v.co for v in ev.data.vertices]
    centre = sum(pts, Vector()) / len(pts)
    for v in views.split(','):
        d = Vector(dirs[v]).normalized()
        cam.location = centre + d * L * float(os.environ.get("DIST", "2.6")); cam.data.lens = 50
        cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{outdir}/{name}-{v}.png'
        bpy.ops.render.render(write_still=True)
    print('RENDERED', name)
