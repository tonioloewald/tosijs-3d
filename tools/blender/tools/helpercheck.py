import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
blend = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.open_mainfile(filepath=blend)
rig = bpy.data.objects['Rig']; C = rk.find_controls(rig)
L4 = sum(c['length'] for c in C.values()) / 4
for kind, t in (('walk', 0.3), ('run', 0.5), ('sneak_cat' if 'cat' in blend else 'sneak', 0.1)):
    T = rk.gait_timing(kind, L4)
    rk.pose_gait(rig, C, kind, t, T)
    bpy.context.view_layer.update()
    pb = rig.pose.bones
    out = []
    for limb, parent in (('thigh.L', 'pelvis'), ('upper_arm.L', 'shoulder.L')):
        par = pb[parent].matrix.to_quaternion()
        lim = (par.inverted() @ pb[limb].matrix.to_quaternion())
        hlf = (par.inverted() @ pb[limb.replace('.', '_half.')].matrix.to_quaternion())
        rest_l = (rig.data.bones[parent].matrix_local.to_quaternion().inverted() @ rig.data.bones[limb].matrix_local.to_quaternion())
        a_l = (rest_l.inverted() @ lim).angle
        a_h = (rest_l.inverted() @ hlf).angle
        out.append(f'{limb}: limb turned {math.degrees(a_l):.1f}°, helper {math.degrees(a_h):.1f}°')
    print(kind, ' | '.join(out))
