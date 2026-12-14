# colour each vertex by how much the leg bones own it: red front legs, blue hind, green shoulder blades
import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
blend, out, tag = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.open_mainfile(filepath=blend)
rig = bpy.data.objects['Rig']; rk.reset_pose(rig)
mesh = [o for o in rig.children if o.type == 'MESH'][0]
names = {g.index: g.name for g in mesh.vertex_groups}
me = mesh.data
attr = me.color_attributes.new('legw', 'FLOAT_COLOR', 'POINT')
for v in me.vertices:
    f = h = s = 0.0
    for g in v.groups:
        n = names[g.group]
        if n.startswith(('upper_arm', 'forearm')): f += g.weight
        elif n.startswith(('thigh', 'shin')): h += g.weight
        elif n.startswith('shoulder'): s += g.weight
    attr.data[v.index].color = (0.2 + 0.8 * f, 0.2 + 0.8 * s, 0.2 + 0.8 * h, 1)
me.color_attributes.active_color = attr
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.color_type = 'VERTEX'
sc.display.shading.light = 'STUDIO'
for o in sc.objects:
    if o.type == 'EMPTY': o.hide_render = True
rig.hide_render = True
from mathutils import Vector
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
lo, hi = rk.bounds(mesh); c = (lo + hi) / 2; L = (hi - lo).length
sc.render.resolution_x, sc.render.resolution_y = 700, 500
for v, d in (('side', (1, 0, 0.1)), ('below', (0.6, 0.0, -1)), ('q34', (1, -1, 0.5))):
    d = Vector(d).normalized(); cam.location = c + d * L * 1.3
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}/{tag}-w-{v}.png'; bpy.ops.render.render(write_still=True)
