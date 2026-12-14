# Whiskers for a remeshed cat (a remesh cannot keep the original's fused strands): `n`
# a side, fanning from the whisker pads beside the nose, tapered three-sided strands with
# a little droop, a plain light material, riding on the head bone. Joined to the body.
# usage: Blender -b -P whiskers.py -- in-controls.blend out-controls.blend [n]
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy, bmesh
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, dst = a[0], a[1]
N = int(a[2]) if len(a) > 2 else 6
bpy.ops.wm.open_mainfile(filepath=src)
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
rk.reset_pose(rig)
W = rig.matrix_world
pelvis = W @ rig.data.bones['pelvis'].head_local
chest = W @ rig.data.bones['chest'].head_local
fwd = chest - pelvis; fwd.z = 0; fwd.normalize()
up = Vector((0, 0, 1)); left = up.cross(fwd).normalized()  # +x is the left side
co = [body.matrix_world @ v.co for v in body.data.vertices]
nose = max(co, key=lambda c: c.dot(fwd))
# the head's width just behind the muzzle, at the nose's height
band = [c for c in co if -0.06 < (c - nose).dot(fwd) < -0.02 and abs(c.z - nose.z) < 0.02]
hw = max(abs((c - nose).dot(left)) for c in band) if band else 0.04
print('NOSE', [round(x, 3) for x in nose], 'muzzle half width', round(hw, 3))
bm = bmesh.new()
r0, r1, SEG = 0.0008, 0.00025, 6
for side in (1, -1):
    pad = nose - fwd * 0.45 * hw - up * 0.35 * hw + left * side * 0.45 * hw
    for j in range(N):
        t = j / max(1, N - 1)
        elev = 0.22 - 0.5 * t            # top whisker a little up, bottom ones down
        sweep = 0.35 - 0.25 * t           # forward lean
        d = (left * side + fwd * sweep + up * elev).normalized()
        length = (1.15 - 0.2 * abs(t - 0.35)) * hw
        root = pad + up * (0.18 - 0.36 * t) * hw - fwd * 0.12 * t * hw
        # a frame for the cross-section
        a_ = d.cross(up).normalized() if abs(d.dot(up)) < 0.95 else d.cross(fwd).normalized()
        b_ = d.cross(a_).normalized()
        rings = []
        for k in range(SEG + 1):
            u = k / SEG
            c = root + d * length * u - up * 0.12 * length * u * u   # droop
            r = r0 + (r1 - r0) * u
            rings.append([bm.verts.new(c + (a_ * math.cos(2 * math.pi * q / 3) + b_ * math.sin(2 * math.pi * q / 3)) * r) for q in range(3)])
        for k in range(SEG):
            for q in range(3):
                bm.faces.new((rings[k][q], rings[k][(q + 1) % 3], rings[k + 1][(q + 1) % 3], rings[k + 1][q]))
        bm.faces.new(list(reversed(rings[-1])))
me = bpy.data.meshes.new('Whiskers'); bm.to_mesh(me); bm.free()
wo = bpy.data.objects.new('Whiskers', me); bpy.context.collection.objects.link(wo)
mat = bpy.data.materials.new('whiskers'); mat.use_nodes = True
bs = mat.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value = (0.92, 0.92, 0.9, 1); bs.inputs['Roughness'].default_value = 0.45
me.materials.append(mat)
g = wo.vertex_groups.new(name='head'); g.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
# join into the body (joining keeps world positions; the strands are built in world space)
for o in bpy.data.objects: o.select_set(o in (body, wo))
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
print('WHISKERS', 2 * N, 'strands,', len(me.polygons) if me.name in bpy.data.meshes else '', 'faces joined')
bpy.ops.wm.save_as_mainfile(filepath=dst)
