# How low the feet, the tail and the wings go in each clip, in centimetres (0 is the ground; the
# flying clips are left out): feet sunk in the floor, a tail or a wingtip through it.
# usage: Blender -b -P ground_probe.py -- file.glb
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_homefile(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0])
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); body = max((o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature()), key=lambda o: len(o.data.polygons))
n = {g.index: g.name for g in body.vertex_groups}
def part(b):
    r = b.rsplit('.', 1)[0] if b[-2:] in ('.L', '.R') else b; q = r.split('.')[0]
    bird = not any(x.startswith('wing.') for x in n.values())
    if q == 'tail': return 'tail'
    if q in ('ter', 'sec', 'pri', 'wing') or (bird and q in ('hand', 'finger', 'forearm')): return 'wing'
    if q in ('toe', 'foot', 'finger', 'hand'): return 'feet'
own = [part(max((g.weight, n[g.group]) for g in v.groups)[1]) if v.groups else None for v in body.data.vertices]
out = []
for act in sorted(bpy.data.actions, key=lambda x: x.name):
    nm = act.name.split('|')[0]
    if nm in ('flap', 'glide', 'take_off', 'land'): continue
    arm.animation_data_create(); arm.animation_data.action = act
    if act.slots: arm.animation_data.action_slot = act.slots[0]
    lo = {}
    f0, f1 = map(int, act.frame_range)
    for f in range(f0, f1 + 1, max(1, (f1 - f0) // 20)):
        bpy.context.scene.frame_set(f); ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh()
        for v, p in zip(me.vertices, own):
            if p: lo[p] = min(lo.get(p, 9), (body.matrix_world @ v.co).z)
        ev.to_mesh_clear()
    out.append(nm + ' ' + ' '.join(f'{k}{round(100 * lo[k])}' for k in ('feet', 'tail', 'wing') if k in lo))
print('LOW', a[0].split('/')[-2], a[0].split('/')[-1][:12], ' | '.join(out))
