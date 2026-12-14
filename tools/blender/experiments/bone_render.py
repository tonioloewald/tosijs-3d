# One moment of a clip, close on the chest and forelegs, from four sides (Workbench).
# usage: Blender -b --factory-startup -P pose_render.py -- file.glb clip seconds outprefix
import bpy, sys, math
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
src, clip, secs, out = a[0], a[1], float(a[2]), a[3]
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
act = next(x for x in bpy.data.actions if x.name == clip or x.name.startswith(clip + '|') or x.name.split('_')[0] == clip)
if arm.animation_data is None: arm.animation_data_create()
arm.animation_data.action = act
try: arm.animation_data.action_slot = act.slots[0]
except Exception: pass
fps = sc.render.fps / sc.render.fps_base
f = act.frame_range[0] + secs * fps
sc.frame_set(int(f), subframe=f - int(f))
print('FRAME', f, 'of', tuple(act.frame_range), 'fps', fps)
pb = arm.pose.bones
W = arm.matrix_world
chest = W @ pb['chest'].head
shL, shR = W @ pb['upper_arm.L'].head, W @ pb['upper_arm.R'].head
wrL, wrR = W @ pb['hand.L'].head, W @ pb['hand.R'].head
for n, p in (('chest', chest), ('wristL', wrL), ('wristR', wrR), ('shoulderL', shL)):
    print(n, [round(c, 3) for c in p])
# forward is -Y in Blender for these rigs (glTF +Z): find it from pelvis -> chest
fwd = (chest - (W @ pb['pelvis'].head)); fwd.z = 0; fwd.normalize()
side = fwd.cross(Vector((0, 0, 1))).normalized()
focus = (shL + shR) / 2; focus.z = chest.z * 0.55
size = (chest - (W @ pb['pelvis'].head)).length * 2.4

sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'
sc.display.shading.color_type = 'VERTEX'
COL = {'upper_arm': (0.85, 0.2, 0.85), 'upper_arm_half': (0.95, 0.85, 0.2), 'forearm': (0.9, 0.2, 0.2),
       'hand': (1.0, 0.55, 0.1), 'finger': (0.3, 0.8, 0.3), 'shoulder': (0.3, 0.6, 1.0), 'chest': (0.7, 0.7, 0.7),
       'spine': (0.55, 0.55, 0.55), 'neck': (0.8, 0.8, 0.6), 'pelvis': (0.45, 0.45, 0.45)}
for o in bpy.data.objects:
    if o.type != 'MESH' or not o.vertex_groups: continue
    names = {g.index: g.name for g in o.vertex_groups}
    me = o.data
    attr = me.color_attributes.new('bone', 'FLOAT_COLOR', 'POINT')
    for v in me.vertices:
        best = max(v.groups, key=lambda g: g.weight, default=None)
        n = names[best.group] if best else ''
        base = n.split('.')[0]
        c = COL.get(base, COL.get(base.rstrip('0123456789'), (0.9, 0.9, 0.9)))
        if n.endswith('.R'): c = tuple(0.55 * x for x in c)  # the right side darker
        w = best.weight if best else 1
        attr.data[v.index].color = (*[x * (0.5 + 0.5 * w) for x in c], 1)
    me.color_attributes.active_color = attr
sc.render.resolution_x = sc.render.resolution_y = 520
sc.render.film_transparent = False
cam_data = bpy.data.cameras.new('c'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = size
cam = bpy.data.objects.new('c', cam_data); sc.collection.objects.link(cam); sc.camera = cam
views = {
    'front3q': fwd * 1.0 + side * 0.8 + Vector((0, 0, -0.25)),
    'left': side * 1.0,
    'right': -side * 1.0,
    'below': fwd * 0.5 + Vector((0, 0, -1.0)),
}
for name, d in views.items():
    d = d.normalized()
    cam.location = focus + d * 4
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}-{name}.png'
    bpy.ops.render.render(write_still=True)
