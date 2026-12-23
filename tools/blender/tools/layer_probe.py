# Which way a wing's hand goes past its arm as it folds: over the arm's feathers or UNDER them (as a
# bird's or a bat's does), and whether the folded hand lies on TOP of the back and tail, or in or
# below them. A folded pose can look right from one side while the hand is buried in the tail, and
# an end pose can be right while the motion passes over.
# usage: Blender -b -P layer_probe.py -- file.glb [clips] [samples]
# Per clip, over its frames, of the left hand's skin by area: how much of what has the arm's skin
# across the wing's plane from it is under that; at the end of the clip, how much is inside the
# body, above it and below it; and the lowest the wingtips come (0 is the ground, 1 the head's top).
import bpy, sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import birdkit as bk
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
clips = a[1].split(',') if len(a) > 1 and a[1] else ['fold', 'unfold', 'idle']
N = int(a[2]) if len(a) > 2 else 13
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = max((o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature()), key=lambda o: len(o.data.polygons))
SK = body.data.shape_keys
arm.data.pose_position = 'REST'
bk.wing_faces(arm, body)
arm.data.pose_position = 'POSE'
names = {g.index: g.name for g in body.vertex_groups}
KIND = {'hand': 'hand', 'finger': 'hand', 'pri': 'hand', 'forearm': 'arm', 'sec': 'arm', 'ter': 'arm', 'upper_arm': ''}


def part(n):
    b = n.split('.')[0]
    if b not in KIND:
        return 'body'
    return KIND[b] if n.endswith('.L') else ''


own = []
for v in body.data.vertices:
    gs = [(g.weight, names[g.group]) for g in v.groups if g.weight > 0]
    own.append(part(max(gs)[1]) if gs else 'body')
faces = {'hand': [], 'arm': [], 'body': []}
for p in body.data.polygons:
    o = {own[i] for i in p.vertices}
    if len(o) == 1 and o & faces.keys():
        faces[o.pop()].append(tuple(p.vertices))


def play(act):
    arm.animation_data_create(); arm.animation_data.action = act
    if getattr(act, 'slots', None):
        arm.animation_data.action_slot = act.slots[0]
    if SK:
        SK.animation_data_create(); SK.animation_data.action = act
        slot = next((s for s in getattr(act, 'slots', []) if s.identifier.startswith('KE')), None)
        if slot is not None:
            SK.animation_data.action_slot = slot


UP = Vector((0.013, 0.017, 1)).normalized()
for clip in clips:
    act = next((x for x in bpy.data.actions if x.name == clip or x.name.split('|')[0] == clip or x.name.startswith(clip + '_')), None)
    if act is None:
        print('PROBE no clip', clip)
        continue
    play(act)
    f0, f1 = act.frame_range
    under = over = 0.0
    low = 9.0
    for k in range(N):
        bpy.context.scene.frame_set(int(round(f0 + (f1 - f0) * k / max(1, N - 1))))
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh()
        co = [body.matrix_world @ v.co for v in me.vertices]
        ev.to_mesh_clear()
        L = max(c.y for c in co) - min(c.y for c in co)
        T = {n: BVHTree.FromPolygons(co, f) for n, f in faces.items()}
        top = max(co[i].z for q in faces['body'] for i in q)
        low = min(low, min(co[i].z for q in faces['hand'] for i in q) / top)
        fb = arm.pose.bones['forearm.L']
        n = ((arm.matrix_world @ fb.matrix).to_3x3() @ Vector(fb.bone['face'])).normalized()
        A = IN = AB = BE = 0.0
        for q in faces['hand']:
            p = [co[i] for i in q]
            c = sum(p, Vector()) / len(p)
            s = sum(((p[i] - p[0]).cross(p[i + 1] - p[0])).length / 2 for i in range(1, len(p) - 1))
            A += s
            hu, ho = (T['arm'].ray_cast(c, d, 0.4 * L)[3] for d in (n, -n))
            if hu is not None and (ho is None or hu < ho):
                under += s
            elif ho is not None:
                over += s
            if k == N - 1:
                j, o = 0, c.copy()
                while j < 12:  # inside: an odd number of crossings on the way up
                    h = T['body'].ray_cast(o, UP)
                    if h[0] is None:
                        break
                    j, o = j + 1, h[0] + UP * 1e-5 * L
                if j % 2:
                    IN += s
                elif j:
                    BE += s
                elif T['body'].ray_cast(c, -UP)[0] is not None:
                    AB += s
    print(f'PROBE {clip:8} beside the arm, {100 * under / max(under + over, 1e-9):3.0f}% under it | at the end: '
          f'{100 * IN / A:3.0f}% in the body, {100 * AB / A:3.0f}% above it, {100 * BE / A:3.0f}% below it | lowest {low:.2f}')
