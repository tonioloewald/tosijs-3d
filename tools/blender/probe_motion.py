"""How abrupt a gait is. Samples the pose six times a frame, carries the body at the
gait's speed, and prints each point's peak acceleration and jerk (in g, g/s) and where
in the cycle (0..1) they happen, with the speed range relative to the gait's.

    blender -b --factory-startup --python probe_motion.py -- rig-controls.blend walk [param=value ...]

`param=value` overrides a GAITS entry for the run (`surge=(0.02,2)`). The head and torso
should stay within a g or two; a spike in a paw or the head is a discontinuity (a curve
ending still moving, a jump between phases, an IK target out of reach)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rigkit as rk, bpy
from mathutils import Vector
blend, kind = sys.argv[sys.argv.index('--') + 1:][:2]
over = dict(a.split('=', 1) for a in sys.argv[sys.argv.index('--') + 3:])
bpy.ops.wm.open_mainfile(filepath=blend)
rig = bpy.data.objects['Rig']
C = rk.find_controls(rig)
for k, v in over.items():
    rk.GAITS[kind][k] = eval(v)
leg = sum(c['length'] for c in C.values()) / 4
T = rk.gait_timing(kind, leg)
N = T['frames'] * 6
pts = {'hand.L': 'tail', 'finger.L': 'tail', 'foot.L': 'tail', 'toe.L': 'tail', 'spine.2': 'head', 'head': 'tail'}
track = {k: [] for k in pts}
for i in range(N + 2):
    t = (i % N) / N
    rk.pose_gait(rig, C, kind, t, T)
    bpy.context.view_layer.update()
    shift = Vector((0, -T['speed'] * T['cycle'] * (i / N), 0))
    for n, end in pts.items():
        pb = rig.pose.bones[n]
        track[n].append(rig.matrix_world @ (pb.tail if end == 'tail' else pb.head) + shift)
dt = T['cycle'] / N
print(f'{kind}: cycle {T["cycle"]:.3f}s speed {T["speed"]:.2f} m/s leg {leg:.3f}  (accel in g, relative to leg length scaling)')
for n, p in track.items():
    acc = [((p[i + 1] - 2 * p[i] + p[i - 1]) / dt ** 2).length / 9.81 for i in range(1, N + 1)]
    vel = [((p[i + 1] - p[i - 1]) / (2 * dt)) for i in range(1, N + 1)]
    sp = [v.length / T['speed'] for v in vel]
    jerk = [abs(acc[i] - acc[i - 1]) / dt for i in range(1, len(acc))]
    i = max(range(len(acc)), key=lambda k: acc[k])
    j = max(range(len(jerk)), key=lambda k: jerk[k])
    print(f'  {n:9s} peak accel {max(acc):6.2f} g at t={i / N:.2f}   peak jerk {max(jerk):7.0f} g/s at t={(j + 1) / N:.2f}   speed {min(sp):.2f}..{max(sp):.2f} x')
