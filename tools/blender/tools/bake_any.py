import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
out, name, version, clips = sys.argv[sys.argv.index('--') + 1:][:4]
bpy.ops.wm.open_mainfile(filepath=f'{out}/{name}-controls.blend')
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
C = rk.find_controls(rig)
leg = sum(c['length'] for c in C.values()) / 4
POSES = {'idle': (rk.pose_idle, round(120 * rk.TEMPO), True), 'idle_look': (rk.pose_idle_look, round(180 * rk.TEMPO), True),
         'sit': (rk.pose_sit, round(180 * rk.TEMPO), True), 'sleep': (rk.pose_curl, round(rk.SLEEP_SECONDS * 30 * rk.TEMPO), True),
         'lie_down': (rk.pose_lie_down, round(rk.lie_down_seconds(rig, C) * 30 * rk.TEMPO), False),
         'get_up': (rk.pose_get_up, round(rk.GET_UP_SECONDS * 30 * rk.TEMPO), False),
         'take_hit': (rk.pose_take_hit, round(rk.TAKE_HIT_SECONDS * 30 * rk.TEMPO), False),
         'attack': (rk.pose_attack, round(rk.ATTACK_SECONDS['bite'] * 30 * rk.TEMPO), False),
         'attack_swipe': (rk.pose_attack_swipe, round(rk.ATTACK_SECONDS['swipe'] * 30 * rk.TEMPO), False),
         'die': (rk.pose_die, round(rk.DIE_SECONDS * 30 * rk.TEMPO), False)}
actions = []
for clip in clips.split(','):
    if clip.split('=')[-1] in POSES:
        fn, n, loop = POSES[clip.split('=')[-1]]  # "attack=attack_swipe" names the clip attack, poses a swipe
        actions.append(rk.bake_clip(rig, C, clip.split('=')[0], n, fn, loop=loop, speed=0.0))
    else:
        kind = clip.split('=')[-1]  # "sneak=sneak_cat" names the clip sneak, uses sneak_cat
        cname = clip.split('=')[0]
        T = rk.gait_timing(kind, leg)
        actions.append(rk.bake_clip(rig, C, cname, T['frames'], lambda r, c, t, kind=kind, T=T: rk.pose_gait(r, c, kind, t, T), speed=round(T['speed'], 3)))
rk.strip_controls(rig, C)
path = rk.export_glb(f'{out}/{name}-rigged-10k-{version}.glb', rig, [body], actions)
print('SUMMARY', name, version, [(a[0], a[1], a[3].get('speed')) for a in rk.glb_summary(path)['animations']])
bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{name}-baked-{version}.blend')
