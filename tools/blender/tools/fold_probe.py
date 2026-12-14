import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
blend, kind = sys.argv[sys.argv.index('--') + 1:][:2]
crouches = [float(x) for x in sys.argv[sys.argv.index('--') + 3].split(',')]
bpy.ops.wm.open_mainfile(filepath=blend)
rig = bpy.data.objects['Rig']; C = rk.find_controls(rig)
b = rig.data.bones
L4 = sum(c['length'] for c in C.values()) / 4
for cr in crouches:
    rk.GAITS[kind]['crouch'] = cr
    for c in C.values():
        c.pop('centres', None)
    T = rk.gait_timing(kind, L4)
    lo = {leg: 9.0 for leg in C}
    for i in range(24):
        rk.pose_gait(rig, C, kind, i / 24, T)
        bpy.context.view_layer.update()
        for leg, c in C.items():
            up, mid = c['bones'][:2]
            r = (rig.pose.bones[mid].tail - rig.pose.bones[up].head).length / (b[up].length + b[mid].length)
            lo[leg] = min(lo[leg], r)
    print(f'crouch {cr:.2f}: least reach', '  '.join(f'{k} {v:.2f}' for k, v in lo.items()))
