import sys, os, math
import bpy
from mathutils import Vector
blend, outdir = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
rig = bpy.data.objects['Rig']; dog = bpy.data.objects['Dog']
for o in (rig, dog): o.hide_set(False); o.hide_render = False
rig.hide_render = True
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT', 'EMPTY'): bpy.data.objects.remove(o, do_unlink=True)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 50
vs = [dog.matrix_world @ v.co for v in dog.data.vertices]
h = max(v.z for v in vs) - min(v.z for v in vs)
k = h / 0.82
if __import__("os").environ.get("HIGH"):
    span = max(v.y for v in vs) - min(v.y for v in vs)
    k = max(k, span / 1.15)  # long, low bodies need the camera further back
offset = Vector((1.9, -1.5, 0.55)) * k; look = Vector((0, 0, 0.38)) * k
if os.environ.get('HIGH'):
    offset = Vector((1.45, -1.15, 1.45)) * k; look = Vector((0, 0, 0.12)) * k  # from above, for bodies lying down
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.5
sun.rotation_euler = (math.radians(45), 0, math.radians(30)); sc.collection.objects.link(sun)
w = bpy.data.worlds.new('w'); w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.6, 0.65, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
sc.world = w
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, -25, 0))
floor = bpy.context.active_object
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
nt = fm.node_tree
chk = nt.nodes.new('ShaderNodeTexChecker'); chk.inputs['Scale'].default_value = 120 / max(0.25, k)
chk.inputs['Color1'].default_value = (0.42, 0.40, 0.36, 1); chk.inputs['Color2'].default_value = (0.30, 0.29, 0.27, 1)
nt.links.new(chk.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
floor.data.materials.append(fm)
sc.render.engine = 'BLENDER_EEVEE'
sc.render.resolution_x, sc.render.resolution_y = 720, 480
sc.render.fps = 30
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'
for a in bpy.data.actions:
    if a.name not in ('walk', 'trot', 'run', 'sneak', 'idle', 'idle_look', 'sit', 'sleep', 'lie_down', 'get_up', 'attack', 'take_hit', 'die'): continue
    if os.environ.get('CLIPS') and a.name not in os.environ['CLIPS'].split(','): continue
    once = bool(a.get('once', 0))
    rig.animation_data.action = a
    if hasattr(rig.animation_data, 'action_slot') and a.slots:
        rig.animation_data.action_slot = a.slots[0]
    for tr in rig.animation_data.nla_tracks: tr.mute = True
    n = int(a.frame_range[1] - a.frame_range[0])  # frames in one loop
    v = float(a.get('speed', 0.0))
    total = (n + 1) if once else n if v == 0 else max(n, int(math.ceil(90 / n)) * n)
    # clips that stay put (sit, sleep) can move the body away from where it stood: aim
    # at the body itself, as it is at the clip's first frame
    aim = Vector((0, 0, 0))
    if v == 0:
        cs = []
        for fr in ((1, n + 1) if once else (1,)):
            sc.frame_set(fr)
            dg = bpy.context.evaluated_depsgraph_get(); ev = dog.evaluated_get(dg)
            pts = [ev.matrix_world @ p.co for p in ev.data.vertices]
            cs.append(sum(pts, Vector()) / len(pts))
        c = sum(cs, Vector()) / len(cs)
        aim = Vector((c.x, c.y, 0)) - Vector((0, 0, 0))
    follow = None
    for f in range(total):
        sc.frame_set(1 + (f if once else f % n))
        if os.environ.get('HIGH'):
            # follow the body (smoothly): a circle walk leaves a fixed camera's frame
            dg = bpy.context.evaluated_depsgraph_get(); ev = dog.evaluated_get(dg)
            vv = ev.data.vertices; pts = [ev.matrix_world @ vv[i].co for i in range(0, len(vv), 7)]
            c = sum(pts, Vector()) / len(pts)
            c = Vector((c.x, c.y, 0))
            follow = c if follow is None else follow.lerp(c, 0.3)
            aim = follow
        y = -v * f / 30.0
        rig.location.y = y
        cam.location = Vector((0, y, 0)) + aim + offset
        cam.rotation_euler = (Vector((0, y, 0)) + aim + look - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{outdir}/{a.name}_{f + 1:04d}.png'
        bpy.ops.render.render(write_still=True)
    rig.location.y = 0
    print('RENDERED', a.name, total, 'frames', 'speed', v)
