# How far a creature's wings go INTO its body, clip by clip: points spread evenly over the wing's skin
# (not only its vertices: a haunch comes through the middle of a membrane without touching one), each
# tested against the body without its wings. Per clip, the worst frame: the share of the wing's points
# inside the hind legs and rump, the deepest of them in cm, and the same for the rest of the body
# (where the wing's root always is, a little).
# usage: Blender -b -P wing_clear.py -- file.glb [clips]
import bpy, os, sys, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from birdkit import inside
a = sys.argv[sys.argv.index('--') + 1:]
want = a[1].split(',') if len(a) > 1 else None
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = max((o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature()), key=lambda o: len(o.data.polygons))
names = {g.index: g.name for g in body.vertex_groups}
quad = any(n.startswith('wing.') for n in names.values())
arms = ('wing',) if quad else ('upper_arm', 'forearm', 'hand', 'finger')
own = [names[max((g.weight, g.group) for g in v.groups)[1]].split('.') if v.groups else [''] for v in body.data.vertices]
wing = [o[0] in arms + ('ter', 'sec', 'pri') for o in own]
root = [o[0] == 'upper_arm' and not quad or o[:2] == ['wing', '1'] for o in own]
rear = [o[0] in ('pelvis', 'thigh', 'shin', 'foot', 'toe', 'tail') for o in own]
me = body.data
me.calc_loop_triangles()
W = [tuple(t.vertices) for t in me.loop_triangles if all(wing[i] for i in t.vertices) and not any(root[i] for i in t.vertices)]
B = [tuple(t.vertices) for t in me.loop_triangles if not any(wing[i] for i in t.vertices)]
co = [body.matrix_world @ v.co for v in me.vertices]
area = [(co[j] - co[i]).cross(co[k] - co[i]).length for i, j, k in W]
random.seed(7)
pts = []
for t in random.choices(W, area, k=3000):
    u, v = random.random(), random.random()
    if u + v > 1:
        u, v = 1 - u, 1 - v
    pts.append((t, 1 - u - v, u, v))
SK = me.shape_keys
for act in sorted(bpy.data.actions, key=lambda x: x.name):
    clip = act.name.split('|')[0]
    if want and clip not in want:
        continue
    arm.animation_data_create()
    arm.animation_data.action = act
    if act.slots:
        arm.animation_data.action_slot = act.slots[0]
    f0, f1 = map(int, act.frame_range)
    worst = {}
    for f in range(f0, f1 + 1, max(1, (f1 - f0) // 24)):
        bpy.context.scene.frame_set(f)
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
        m = ev.to_mesh()
        c = [body.matrix_world @ v.co for v in m.vertices]
        ev.to_mesh_clear()
        T = BVHTree.FromPolygons(c, B)
        n, deep = {'rear': 0, 'body': 0}, {'rear': 0.0, 'body': 0.0}
        for (i, j, k), p, q, r in pts:
            x = c[i] * p + c[j] * q + c[k] * r
            h, nrm, fi, d = T.find_nearest(x)
            if h is not None and inside(T, x):
                g = 'rear' if rear[B[fi][0]] else 'body'
                n[g] += 1
                deep[g] = max(deep[g], d)
        for g in n:
            if (n[g], deep[g]) > worst.get(g, (0, 0.0, 0))[:2]:
                worst[g] = (n[g], deep[g], f)
    print('CLEAR', f'{clip:10}', ' | '.join(f'{g} {100 * worst[g][0] / len(pts):.1f}% {100 * worst[g][1]:.0f} cm (frame {worst[g][2]})' if g in worst else f'{g} none' for g in ('rear', 'body')))
