# Whiskers for a cat, as the reference draws them: rows of thin strands rooted over the
# whisker pads either side of the nose, fanning out and down, curving down along their
# length. Each root is found by a ray cast at the face from in front, so it lands on the
# front of the pad; the pad's size is measured from the muzzle's own width at that height.
# Riding on the head bone, joined to the body.
# (v1 sized the muzzle from the cheeks and hung the roots in mid air; v2 put twelve thick
# strands at one point at each corner of the mouth, which read as a brush.)
# usage: Blender -b -P add_whiskers.py -- in.blend out.blend [mesh=Dog]
#        or from a script: add_whiskers(rig, body) -> strands added (joined to body)
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def add_whiskers(rig, body):
    """Thin whisker strands on the pads beside the nose, weighted to `head`, joined to `body`."""
    rk.reset_pose(rig)
    W = rig.matrix_world
    pelvis = W @ rig.data.bones['pelvis'].head_local
    chest = W @ rig.data.bones['chest'].head_local
    fwd = chest - pelvis; fwd.z = 0; fwd.normalize()
    up = Vector((0, 0, 1)); left = up.cross(fwd).normalized()  # +x is the left side
    bm = bmesh.new(); bm.from_mesh(body.data); bm.transform(body.matrix_world)
    tree = BVHTree.FromBMesh(bm)
    co = [v.co.copy() for v in bm.verts]
    lo, hi = rk.bounds(body)
    # the head's height, not the body's: a raised tail can stand taller than the ears
    height = max(c.z for c in co if (c - pelvis).dot(fwd) > 0) - lo.z
    nose = max(co, key=lambda c: c.dot(fwd))
    # the muzzle's half width at the pads' height, from a point inside it
    pad_z = nose.z - 0.02 * height
    inner = nose - fwd * 0.06 * height
    inner.z = pad_z
    mw = []
    for side in (1, -1):
        loc, _n, _i, d = tree.ray_cast(inner, left * side, height)
        mw.append(abs((loc - inner).dot(left)) if loc is not None else 0.04 * height)
    mw = sum(mw) / 2
    print('MUZZLE half width', round(mw, 4), 'nose', [round(x, 3) for x in nose])
    # rows over the pad: (sideways from the midline, below the nose tip) as shares of mw,
    # with each row's fan angle (degrees below level) and length
    ROWS = [  # (down share, fan deg, length share of height)
        (0.10, -8, 0.20),
        (0.22, 0, 0.21),
        (0.34, 8, 0.19),
        (0.46, 16, 0.16),
    ]
    COLS = (0.42, 0.62)   # sideways shares of mw
    r0, r1, SEG = 0.00045, 0.00012, 8
    wb = bmesh.new(); n = 0
    for side in (1, -1):
        for ri, (down, fan, lshare) in enumerate(ROWS):
            for ci, lat in enumerate(COLS):
                if ri == len(ROWS) - 1 and ci == 0: continue   # the lowest row is short of the nose
                start = nose + fwd * 0.05 * height + left * side * lat * mw - up * down * mw
                loc, nrm, _i, _d = tree.ray_cast(start, -fwd, 0.2 * height)
                if loc is None: continue
                root = loc - nrm * 0.0006
                ang = math.radians(fan + 4 * ci)
                d = (left * side * math.cos(ang) - up * math.sin(ang) + fwd * (0.12 - 0.06 * ri)).normalized()
                a_ = d.cross(up).normalized() if abs(d.dot(up)) < 0.95 else d.cross(fwd).normalized()
                b_ = d.cross(a_).normalized()
                L = lshare * height * (1 - 0.08 * ci)
                rings = []
                for k in range(SEG + 1):
                    u = k / SEG
                    c = root + d * L * u - up * 0.11 * L * u * u - fwd * 0.06 * L * u * u   # curving down and back
                    r = r0 + (r1 - r0) * u
                    rings.append([wb.verts.new(c + (a_ * math.cos(2 * math.pi * q / 3) + b_ * math.sin(2 * math.pi * q / 3)) * r) for q in range(3)])
                for k in range(SEG):
                    for q in range(3):
                        wb.faces.new((rings[k][q], rings[k][(q + 1) % 3], rings[k + 1][(q + 1) % 3], rings[k + 1][q]))
                wb.faces.new(list(reversed(rings[-1])))
                n += 1
    bm.free()
    me = bpy.data.meshes.new('Whiskers'); wb.to_mesh(me); wb.free()
    wo = bpy.data.objects.new('Whiskers', me); bpy.context.collection.objects.link(wo)
    mat = bpy.data.materials.new('whiskers'); mat.use_nodes = True
    bs = mat.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (0.72, 0.72, 0.7, 1); bs.inputs['Roughness'].default_value = 0.5
    me.materials.append(mat)
    g = wo.vertex_groups.new(name='head'); g.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    for o in bpy.data.objects: o.select_set(o in (body, wo))
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    return n


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    src, dst = a[0], a[1]
    bpy.ops.wm.open_mainfile(filepath=src)
    n = add_whiskers(bpy.data.objects['Rig'], bpy.data.objects[a[2] if len(a) > 2 else 'Dog'])
    print('WHISKERS', n, 'strands')
    bpy.ops.wm.save_as_mainfile(filepath=dst)
