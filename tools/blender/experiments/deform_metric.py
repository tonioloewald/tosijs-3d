# How badly a rigged GLB's skin deforms over its clips, per triangle against rest:
# crushed (area < half), stretched (area > double), folded (normal against its
# neighbours' average), and the 99th-percentile edge stretch. Whiskers left out.
# usage: Blender -b -P deform_metric.py -- file.glb [clips] [samples]
import bpy, sys, math
a = sys.argv[sys.argv.index('--') + 1:]
src = a[0]
clips = a[1].split(',') if len(a) > 1 and a[1] else None
N = int(a[2]) if len(a) > 2 else 16
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = max((o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature()), key=lambda o: len(o.data.polygons))
wm = {i for i, m in enumerate(body.data.materials) if m and 'whisker' in m.name.lower()}
def snap():
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg); me = ev.to_mesh()
    vs = [v.co.copy() for v in me.vertices]
    fs = [(tuple(p.vertices), p.normal.copy(), p.area) for p in me.polygons]
    ev.to_mesh_clear()
    return vs, fs
# a clip's shape keys (a folded wing's correctives) play from the same action, in the
# key's own slot; at rest they are off
SK = body.data.shape_keys
def play(act):
    arm.animation_data_create(); arm.animation_data.action = act
    if SK and act is not None:
        SK.animation_data_create(); SK.animation_data.action = act
        slot = next((s for s in getattr(act, 'slots', []) if s.identifier.startswith('KE')), None)
        if slot is not None:
            SK.animation_data.action_slot = slot
    elif SK and SK.animation_data:
        SK.animation_data.action = None
        for k in SK.key_blocks[1:]:
            k.value = 0.0
play(None)
arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
rv, rf = snap()
arm.data.pose_position = 'POSE'
keep = [i for i, p in enumerate(body.data.polygons) if p.material_index not in wm]
# neighbours by shared edge
edge_faces = {}
for i in keep:
    vs = rf[i][0]
    for k in range(len(vs)):
        e = tuple(sorted((vs[k], vs[(k + 1) % len(vs)])))
        edge_faces.setdefault(e, []).append(i)
nbr = {i: set() for i in keep}
for e, fl in edge_faces.items():
    for f in fl:
        nbr[f].update(x for x in fl if x != f)
edges = list(edge_faces)
rest_len = {e: (rv[e[0]] - rv[e[1]]).length for e in edges}
acts = [x for x in bpy.data.actions]
if clips: acts = [x for x in acts if any(x.name == c or x.name.startswith(c + '|') or x.name.split('|')[0] == c for c in clips)]
print('MESH', body.name, len(keep), 'triangles')
tot = {'crush': 0, 'stretch': 0, 'fold': 0, 'n': 0, 'ca': 0.0, 'sa': 0.0, 'fa': 0.0, 'a': 0.0}
AREA = sum(rf[i][2] for i in keep)
for act in acts:
    play(act)
    if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
    f0, f1 = act.frame_range
    crush = stretch = fold = 0; strs = []; ca = sa = fa = 0.0
    for s in range(N):
        bpy.context.scene.frame_set(int(round(f0 + (f1 - f0) * s / N)))
        pv, pf = snap()
        for i in keep:
            ra = rf[i][2]; pa = pf[i][2]
            if ra <= 1e-14: continue
            r = pa / ra
            if r < 0.5: crush += 1; ca += ra
            elif r > 2.0: stretch += 1; sa += ra
            if nbr[i]:
                avg = sum((pf[j][1] for j in nbr[i]), pf[i][1] * 0)
                if avg.length > 0 and pf[i][1].dot(avg.normalized()) < 0: fold += 1; fa += ra
        for e in edges[::3]:
            L0 = rest_len[e]
            if L0 > 1e-9:
                L1 = (pv[e[0]] - pv[e[1]]).length
                strs.append(max(L1 / L0, L0 / max(L1, 1e-12)))
    strs.sort()
    n = len(keep) * N
    tot['crush'] += crush; tot['stretch'] += stretch; tot['fold'] += fold; tot['n'] += n
    tot['ca'] += ca; tot['sa'] += sa; tot['fa'] += fa; tot['a'] += AREA * N
    print(f"CLIP {act.name.split('|')[0]:12} crushed {100 * crush / n:6.3f}%  stretched {100 * stretch / n:6.3f}%  folded {100 * fold / n:6.3f}%  edge p99 {strs[int(0.99 * len(strs))]:.2f} max {strs[-1]:.2f}")
n = tot['n']
print(f"ALL  crushed {100 * tot['crush'] / n:.3f}%  stretched {100 * tot['stretch'] / n:.3f}%  folded {100 * tot['fold'] / n:.3f}%")
A = tot['a']
print(f"AREA crushed {100 * tot['ca'] / A:.3f}%  stretched {100 * tot['sa'] / A:.3f}%  folded {100 * tot['fa'] / A:.3f}%   (share of the skin's area)")
