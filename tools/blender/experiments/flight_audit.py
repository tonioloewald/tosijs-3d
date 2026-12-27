# What a person sees wrong with a four-legged creature's flight, checked without a person. A change to
# its feet broke the dragon's flying pose and nothing said so.
#
# usage: Blender -b -P flight_audit.py -- file.glb [clips]     (default flap,glide)
#
#   WINGS  how far the wings' upper face looks back from straight up (degrees; the skin from the
#          forearm out, both wings), at the moment the shoulder is level: past 25 they fly on edge
#   CROSS  the furthest in either wing's own skin comes, from the wrist out, as a share of the
#          half span: below 0 the two wings are through each other over the back (or under the belly)
#   LEGS   which way each leg bone points, degrees from straight down toward the tail, the clip's
#          middle value: a hind foot (its last two) below 30 is not trailing
#   NECK   the neck's slope, and at rest; TAIL its tip's distance to the side, a share of its length
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_homefile(use_empty=True)
bpy.context.scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=a[0])
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = max((o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature()), key=lambda o: len(o.data.polygons))
names = {g.index: g.name for g in body.vertex_groups}
own = []
for v in body.data.vertices:
    gs = [(g.weight, names[g.group]) for g in v.groups if g.weight > 0]
    own.append(max(gs)[1] if gs else '')
OUTER = ('wing.2', 'wing.3', 'wing.4', 'sec', 'pri')
TIP = ('wing.3', 'wing.4', 'pri')
part = lambda n, kinds: n[-2:] in ('.L', '.R') and any(n.startswith(k) for k in kinds)
faces = [p.index for p in body.data.polygons if all(part(own[i], OUTER) for i in p.vertices)]
tips = {s: [i for i, n in enumerate(own) if part(n, TIP) and n.endswith(s)] for s in 'LR'}
pb = rig.pose.bones
mid = lambda xs: sorted(xs)[len(xs) // 2]
way = lambda n: (lambda d: math.degrees(math.atan2(d.y, -d.z)))(pb[n].tail - pb[n].head)
tail = sorted((b.name for b in rig.data.bones if b.name.startswith('tail.')), key=lambda n: int(n.split('.')[1]))
slope = lambda d: math.degrees(math.atan2(d.z, abs(d.y)))
rest_neck = slope(rig.data.bones['neck.2'].tail_local - rig.data.bones['neck.1'].head_local)
bad = 0
for clip in (a[1] if len(a) > 1 else 'flap,glide').split(','):
    act = next((x for x in bpy.data.actions if x.name.split('|')[0] == clip or x.name.startswith(clip + '_')), None)
    if act is None:
        continue
    rig.animation_data_create(); rig.animation_data.action = act
    if getattr(act, 'slots', None):
        rig.animation_data.action_slot = act.slots[0]
    f0, f1 = (int(x) for x in act.frame_range)
    pitch, cross, legs, neck, side = [], [], {}, [], []
    for f in range(f0, f1 + 1, max(1, (f1 - f0) // 40)):
        bpy.context.scene.frame_set(f)
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh()
        co = [body.matrix_world @ v.co for v in me.vertices]
        n = Vector()
        for i in faces:
            p = me.polygons[i]
            q = p.normal * p.area
            n += Vector((0, q.y, q.z)) * (1 if q.z > 0 or (abs(q.z) < 0.2 * p.area and q.y > 0) else -1)
        ev.to_mesh_clear()
        half = max(abs(co[i].x) for s in 'LR' for i in tips[s])
        cross.append(min(min(co[i].x for i in tips['L']), min(-co[i].x for i in tips['R'])) / half)
        lift = abs(pb['wing.4.L'].tail.z - pb['wing.1.L'].head.z)
        pitch.append((lift, math.degrees(math.atan2(n.y, n.z))))
        for b in ('upper_arm', 'forearm', 'hand', 'finger', 'thigh', 'shin', 'foot', 'toe'):
            legs.setdefault(b, []).append((way(b + '.L') + way(b + '.R')) / 2)
        neck.append(slope(pb['neck.2'].tail - pb['neck.1'].head))
        L = sum(rig.data.bones[t].length for t in tail)
        side.append(abs(pb[tail[-1]].tail.x) / L)
    level = min(pitch)[1]
    m = {b: round(mid(v)) for b, v in legs.items()}
    flags = [t for ok, t in ((abs(level) <= 25, 'WINGS ON EDGE'), (min(cross) >= 0, 'WINGS THROUGH EACH OTHER'),
                             (m['foot'] >= 30 and m['toe'] >= 30, 'HIND FEET NOT TRAILING'), (max(side) < 0.4, 'TAIL TO ONE SIDE')) if not ok]
    bad += len(flags)
    print(f"{clip.upper()} wings {level:+.0f} from level, nearest the middle {min(cross):+.2f}; front {m['upper_arm']} {m['forearm']} {m['hand']} {m['finger']}, "
          f"hind {m['thigh']} {m['shin']} {m['foot']} {m['toe']}; neck {mid(neck):.0f} (rest {rest_neck:.0f}); tail tip {max(side):.2f} to the side"
          + (f"   <- {', '.join(flags)}" if flags else ''))
print('FLIGHT', 'ok' if not bad else f'{bad} faults')
