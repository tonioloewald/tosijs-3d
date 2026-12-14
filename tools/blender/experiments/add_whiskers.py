# Whiskers for a remeshed cat, rooted ON the skin: `n` a side, from the whisker pads
# beside the nose. Each pad is found by a ray from inside the muzzle; each root is the
# skin point nearest its place in the pad, pushed 0.8 mm in; each strand leaves along
# the skin's normal, fanned sideways and forward. Tapered three-sided strands with a little
# droop, a plain light material, riding on the head bone, joined to the body.
# (The first version sized the muzzle from a band 2-6 cm behind the nose, which on a cat
# is the full width of the cheeks, so its roots hung in mid air below and beside the face.)
# usage: Blender -b -P add_whiskers2.py -- in-controls.blend out-controls.blend [n]
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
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
bm = bmesh.new(); bm.from_mesh(body.data); bm.transform(body.matrix_world)
tree = BVHTree.FromBMesh(bm)
co = [v.co.copy() for v in bm.verts]
lo, hi = rk.bounds(body); height = hi.z - lo.z
nose = max(co, key=lambda c: c.dot(fwd))
# a point inside the muzzle, behind the nose and a little below it
inner = nose - fwd * 0.07 * height - up * 0.025 * height
pads = {}
for side in (1, -1):
    d = (left * side + fwd * 0.25 - up * 0.35).normalized()
    loc, nrm, _i, dist = tree.ray_cast(inner, d, height)
    pads[side] = (loc, nrm)
    print('PAD', side, [round(x, 3) for x in loc] if loc else None, 'from inside at', round(dist or -1, 3))
length = 0.16 * height          # about a cat's head width
r0, r1, SEG = 0.0008, 0.00025, 6
wb = bmesh.new()
for side in (1, -1):
    pad, _n = pads[side]
    for j in range(N):
        t = j / max(1, N - 1)
        # rows down the pad, the lower ones a little further back
        target = pad + up * (0.012 - 0.024 * t) * height * 0.5 - fwd * 0.006 * t * height
        loc, nrm, _i, _d = tree.find_nearest(target)
        root = loc - nrm * 0.0008
        elev = 0.12 - 0.34 * t
        sweep = 0.3 - 0.25 * t
        flat = nrm - up * nrm.dot(up)          # only the level part of the skin's normal steers it
        d = (flat * 0.35 + left * side * 1.0 + fwd * sweep + up * elev).normalized()
        a_ = d.cross(up).normalized() if abs(d.dot(up)) < 0.95 else d.cross(fwd).normalized()
        b_ = d.cross(a_).normalized()
        L = length * (1.0 - 0.15 * abs(t - 0.35))
        rings = []
        for k in range(SEG + 1):
            u = k / SEG
            c = root + d * L * u - up * 0.06 * L * u * u   # droop
            r = r0 + (r1 - r0) * u
            rings.append([wb.verts.new(c + (a_ * math.cos(2 * math.pi * q / 3) + b_ * math.sin(2 * math.pi * q / 3)) * r) for q in range(3)])
        for k in range(SEG):
            for q in range(3):
                wb.faces.new((rings[k][q], rings[k][(q + 1) % 3], rings[k + 1][(q + 1) % 3], rings[k + 1][q]))
        wb.faces.new(list(reversed(rings[-1])))
bm.free()
me = bpy.data.meshes.new('Whiskers'); wb.to_mesh(me); wb.free()
wo = bpy.data.objects.new('Whiskers', me); bpy.context.collection.objects.link(wo)
mat = bpy.data.materials.new('whiskers'); mat.use_nodes = True
bs = mat.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value = (0.92, 0.92, 0.9, 1); bs.inputs['Roughness'].default_value = 0.45
me.materials.append(mat)
g = wo.vertex_groups.new(name='head'); g.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
for o in bpy.data.objects: o.select_set(o in (body, wo))
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
print('WHISKERS', 2 * N, 'strands, length', round(length, 3))
bpy.ops.wm.save_as_mainfile(filepath=dst)
