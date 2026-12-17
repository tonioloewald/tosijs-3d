# Frog step 1b: measurements on the proxy (slab centres of the limbs and feet) printed, from which build_frog_rig's joint positions were chosen by hand.
# usage: Blender -b -P fit_frog_rig.py -- work_dir
# From Antigravity's tree frog rebuild (Dec 2026), paths made arguments.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from mathutils import Vector
import rigkit as rk

out_dir = sys.argv[sys.argv.index('--') + 1]   # the work folder the frog steps share
bpy.ops.wm.open_mainfile(filepath=os.path.join(out_dir, 'frog_stage1.blend'))

proxy = bpy.data.objects['FrogProxy']
dense = bpy.data.objects['FrogDense']
dense.hide_viewport = True
dense.hide_render = True

vs = [v.co.copy() for v in proxy.data.vertices]
lo, hi = rk.bounds(proxy)
print('Proxy bounds:', [round(x, 4) for x in lo], 'to', [round(x, 4) for x in hi])

def avg(pts):
    return sum(pts, Vector()) / len(pts)

def slab_center(pts, y0, y1, x0=-1, x1=1, z0=-1, z1=1):
    sub = [p for p in pts if y0 <= p.y <= y1 and x0 <= p.x <= x1 and z0 <= p.z <= z1]
    return avg(sub) if sub else None

# 1. Axial landmarks (x = 0, from midline |x| < 0.025)
mid = [p for p in vs if abs(p.x) < 0.025]
nose_y = min(p.y for p in mid)
rump_y = max(p.y for p in mid)
print(f'Midline y: nose={nose_y:.4f}, rump={rump_y:.4f}, body_len={rump_y - nose_y:.4f}')

def body_z_range(y_val, half=0.012):
    s = [p.z for p in mid if abs(p.y - y_val) < half]
    return min(s), max(s)

for frac in [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92]:
    yv = nose_y + frac * (rump_y - nose_y)
    z0, z1 = body_z_range(yv)
    # also measure body half-width near this y (exclude detached limbs by staying near midline z/x)
    print(f'  frac={frac:.2f} y={yv:.4f} z=[{z0:.4f}, {z1:.4f}] mid_z={(z0+z1)/2:.4f}')

# Print spatial breakdown of +X vertices to inspect exact limb joint coordinates
print('\n+X limb probe (x > 0.075):')
# Foreleg is y < 0.02, Hind leg is y > 0.02
fore = [p for p in vs if p.x > 0.075 and p.y < 0.02]
hind = [p for p in vs if p.x > 0.065 and p.y >= 0.02]
print('  Fore (+X) x:[%.4f, %.4f] y:[%.4f, %.4f] z:[%.4f, %.4f]' % (
    min(p.x for p in fore), max(p.x for p in fore),
    min(p.y for p in fore), max(p.y for p in fore),
    min(p.z for p in fore), max(p.z for p in fore)))
print('  Hind (+X) x:[%.4f, %.4f] y:[%.4f, %.4f] z:[%.4f, %.4f]' % (
    min(p.x for p in hind), max(p.x for p in hind),
    min(p.y for p in hind), max(p.y for p in hind),
    min(p.z for p in hind), max(p.z for p in hind)))

# Let's slice Fore (+X) along x to see shoulder -> elbow -> wrist -> hand
print('\nFore (+X) slices by x:')
for i in range(8):
    xa = 0.07 + i * 0.02
    xb = xa + 0.02
    sub = [p for p in vs if xa <= p.x < xb and p.y < 0.02]
    if sub:
        c = avg(sub)
        ys = [p.y for p in sub]
        zs = [p.z for p in sub]
        print(f'  x=[{xa:.3f},{xb:.3f}] n={len(sub):3d} c=({c.x:.4f},{c.y:.4f},{c.z:.4f}) y_span={max(ys)-min(ys):.4f} z_span={max(zs)-min(zs):.4f}')

# Slice Hind (+X) to locate knee (min y), ankle/heel (max y), and foot
# Knee is the forward-most bend of the hind leg (high z, small y among hind verts x > 0.085)
hind_upper = [p for p in vs if p.x > 0.085 and p.y > 0.02 and p.z > 0.055]
knee_y = min(p.y for p in hind_upper)
knee_pts = [p for p in hind_upper if p.y < knee_y + 0.022]
knee_c = avg(knee_pts)
print(f'\nHind knee candidate: ({knee_c.x:.4f}, {knee_c.y:.4f}, {knee_c.z:.4f}) n={len(knee_pts)}')

# Heel / ankle is the rear-most bend of the hind leg (max y among hind verts x > 0.04)
hind_all = [p for p in vs if p.x > 0.04 and p.y > 0.04]
heel_y = max(p.y for p in hind_all)
heel_pts = [p for p in hind_all if p.y > heel_y - 0.022]
heel_c = avg(heel_pts)
print(f'Hind heel/ankle candidate: ({heel_c.x:.4f}, {heel_c.y:.4f}, {heel_c.z:.4f}) n={len(heel_pts)}')

# Hind foot palm (low z < 0.045, moving outward from heel toward toes)
hind_foot = [p for p in vs if p.x > 0.08 and p.y > 0.04 and p.z < 0.045]
print(f'Hind foot low pts: n={len(hind_foot)} x:[{min(p.x for p in hind_foot):.4f},{max(p.x for p in hind_foot):.4f}] y:[{min(p.y for p in hind_foot):.4f},{max(p.y for p in hind_foot):.4f}] z:[{min(p.z for p in hind_foot):.4f},{max(p.z for p in hind_foot):.4f}]')
for i in range(7):
    xa = 0.08 + i * 0.02
    xb = xa + 0.02
    sub = [p for p in hind_foot if xa <= p.x < xb]
    if sub:
        c = avg(sub)
        ys = [p.y for p in sub]
        print(f'  foot x=[{xa:.3f},{xb:.3f}] n={len(sub):3d} c=({c.x:.4f},{c.y:.4f},{c.z:.4f}) y_span={max(ys)-min(ys):.4f}')
