import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.open_mainfile(filepath=src)
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
rk.reset_pose(rig)
import os as _os
rep = rk.torso_skin(body, rig, reach=float(_os.environ.get('REACH', 1.7)), fade=float(_os.environ.get('FADE', 1.6)), smooth_repeat=int(_os.environ.get('SMOOTH', 2)), shoulder=float(_os.environ.get('SHOULDER', 0.6)))
print('SKIN', {k: rep[k] for k in ('unweighted', 'max_influences', 'moved')}, {k: v for k, v in sorted(rep['groups'].items()) if not k.startswith(('ear', 'tail', 'finger', 'toe'))})
bpy.ops.wm.save_as_mainfile(filepath=dst)
