# Bind every small island of the body (the ear shells: separate pieces that do not bend)
# wholly to the bone nearest its centre among the given bones, after skinning.
# usage: Blender -b -P bind_rigid.py -- in-controls.blend out-controls.blend bone,bone,...
import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy, bmesh
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, dst, bones = a[0], a[1], a[2].split(',')
bpy.ops.wm.open_mainfile(filepath=src)
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
W = rig.matrix_world
bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
seen = set(); islands = []
for v in bm.verts:
    if v.index in seen: continue
    stack = [v]; comp = []; seen.add(v.index)
    while stack:
        x = stack.pop(); comp.append(x.index)
        for e in x.link_edges:
            o = e.other_vert(x)
            if o.index not in seen: seen.add(o.index); stack.append(o)
    islands.append(comp)
islands.sort(key=len, reverse=True)
segs = [(n, W @ rig.data.bones[n].head_local, W @ rig.data.bones[n].tail_local) for n in bones if n in rig.data.bones]
vg = body.vertex_groups
for comp in islands[1:]:
    c = sum((body.matrix_world @ body.data.vertices[i].co for i in comp), Vector()) / len(comp)
    def dist(sg):
        n, h, t = sg; d = t - h; f = max(0, min(1, (c - h).dot(d) / max(d.length_squared, 1e-12))); return (c - h - d * f).length
    bone = min(segs, key=dist)[0]
    for g in vg: g.remove(comp)
    (vg[bone] if bone in vg else vg.new(name=bone)).add(comp, 1.0, 'REPLACE')
    print('RIGID', len(comp), 'points ->', bone)
bm.free()
bpy.ops.wm.save_as_mainfile(filepath=dst)
