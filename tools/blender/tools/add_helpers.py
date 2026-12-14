import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
share = float(os.environ.get('SHARE', 0.5))
bpy.ops.wm.open_mainfile(filepath=src)
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
rk.reset_pose(rig)
made = rk.add_helpers(rig, body, share=share)
rep = rk.weight_report(body)
print('HELPERS', made, {k: rep['groups'].get(k) for k in made}, 'unweighted', rep['unweighted'], 'max', rep['max_influences'])
bpy.ops.wm.save_as_mainfile(filepath=dst)
