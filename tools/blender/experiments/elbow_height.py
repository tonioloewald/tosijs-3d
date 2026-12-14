# Elbow (forearm head) height and sideways position over a clip, against standing (rest).
# usage: Blender -b -P elbow_height.py -- file.glb clips [samples]
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
src, clips = a[0], a[1].split(',')
N = int(a[2]) if len(a) > 2 else 24
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
W = arm.matrix_world
rest = {s: W @ arm.data.bones['forearm.' + s].head_local for s in 'LR'}
sh = {s: W @ arm.data.bones['upper_arm.' + s].head_local for s in 'LR'}
print('rest elbow z', {s: round(v.z * 100, 1) for s, v in rest.items()}, 'x', {s: round(v.x * 100, 1) for s, v in rest.items()}, 'shoulder z', {s: round(v.z * 100, 1) for s, v in sh.items()})
sc = bpy.context.scene
for clip in clips:
    act = next(x for x in bpy.data.actions if x.name == clip or x.name.startswith(clip + '|'))
    if arm.animation_data is None: arm.animation_data_create()
    arm.animation_data.action = act
    try: arm.animation_data.action_slot = act.slots[0]
    except Exception: pass
    f0, f1 = act.frame_range
    fps = sc.render.fps / sc.render.fps_base
    rise = {'L': (-9, 0), 'R': (-9, 0)}
    out = []
    for k in range(N):
        t = k / N
        f = f0 + t * (f1 - f0)
        sc.frame_set(int(f), subframe=f - int(f))
        cells = []
        for s in 'LR':
            e = W @ arm.pose.bones['forearm.' + s].head
            # rise over standing, relative to the body: take the chest's own rise away
            chest = W @ arm.pose.bones['chest'].head
            chest0 = W @ arm.data.bones['chest'].head_local
            r = (e.z - chest.z) - (rest[s].z - chest0.z)
            side = abs(e.x) - abs(rest[s].x)
            cells.append(f'{s} up{r*100:+5.1f} out{side*100:+5.1f}')
            if r > rise[s][0]: rise[s] = (r, (f - f0) / fps)
        out.append(f'{t:.2f} ' + '  '.join(cells))
    print(f'== {clip}')
    for r in out: print('   ' + r)
    print('  MAX RISE ' + '  '.join(f'{s}: {v[0]*100:+.1f} cm at {v[1]:.2f} s' for s, v in rise.items()))
