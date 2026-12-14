import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
src, out, name, measure, value = sys.argv[sys.argv.index('--') + 1:][:5]
rk.clear()
body = rk.prepare(src, **{measure: float(value)}, name='Dog')  # the object is called Dog by the scripts
P = rk.quadruped_landmarks(rk.Surface(body))
rig = rk.build_quadruped(P)
rep = rk.skin(body, rig)
C = rk.leg_controls(rig)
print('BUILT', name, 'unweighted', rep['unweighted'], 'empty', [b.name for b in rig.data.bones if b.use_deform and b.name not in rep['groups']], 'poles', {k: c['pole_angle'] for k, c in C.items()})
bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{name}-controls.blend')
