# Put a new mesh for the same body into an existing control rig: placed as `stand` placed
# the old one (the old mesh's own centre and scale, not the new one's), the old weights
# carried over by nearest-surface interpolation, the armpits blended, the old mesh gone.
# usage: Blender -b -P swap_body.py -- controls.blend old_source.glb new.glb height out.blend
import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
ctl, old_src, new_src, height, out = a[0], a[1], a[2], float(a[3]), a[4]
bpy.ops.wm.open_mainfile(filepath=ctl)
rig = bpy.data.objects['Rig']; old = bpy.data.objects['Dog']
rk.reset_pose(rig)
ref = rk.import_mesh(old_src, 'Ref'); rk.weld(ref)
lo, hi = rk.bounds(ref)
s = height / (hi.z - lo.z)
centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
olo, ohi = rk.bounds(old)
print('OLD placed', [round(x, 4) for x in olo], [round(x, 4) for x in ohi], 'stand would give', [round(x, 4) for x in (lo - centre) * s], [round(x, 4) for x in (hi - centre) * s])
bpy.data.objects.remove(ref, do_unlink=True)
new = rk.import_mesh(new_src, 'New'); rk.weld(new)
for v in new.data.vertices:
    v.co = (v.co - centre) * s
new.data.update()
nlo, nhi = rk.bounds(new)
print('NEW placed', [round(x, 4) for x in nlo], [round(x, 4) for x in nhi])
rep = rk.transfer_skin(old, new, rig)
print('TRANSFER unweighted', rep['unweighted'], 'max', rep['max_influences'])
print('ARMPIT', rk.armpit_blur(new, rig))
bpy.data.objects.remove(old, do_unlink=True)
new.name = 'Dog'
bpy.ops.wm.save_as_mainfile(filepath=out)
print('SAVED', out)
