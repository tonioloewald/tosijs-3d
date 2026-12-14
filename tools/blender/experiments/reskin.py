# Skin a control rig's body again from scratch, in the order the rig was built: bone
# heat (helper bones off), torso_skin, the helpers' share, then the armpit blend.
# usage: Blender -b -P reskin.py -- in-controls.blend out-controls.blend
import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.open_mainfile(filepath=src)
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
rk.reset_pose(rig)
for m in list(body.modifiers):
    if m.type == 'ARMATURE': body.modifiers.remove(m)
body.vertex_groups.clear()
mw = body.matrix_world.copy(); body.parent = None; body.matrix_world = mw
halves = [b for b in rig.data.bones if b.name.endswith(('_half.L', '_half.R'))]
for b in halves: b.use_deform = False
rep = rk.skin(body, rig)
print('HEAT unweighted', rep['unweighted'])
rep = rk.torso_skin(body, rig)
print('TORSO moved', rep.get('moved'))
for b in halves: b.use_deform = True
rk.reset_pose(rig)
rk.add_helpers(rig, body, share=float(os.environ.get('SHARE', 0.5)))
print('ARMPIT', rk.armpit_blur(body, rig))
rep = rk.weight_report(body)
print('DONE unweighted', rep['unweighted'], 'max', rep['max_influences'], 'groups', len(rep['groups']))
bpy.ops.wm.save_as_mainfile(filepath=dst)
