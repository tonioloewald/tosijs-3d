# ring_weights.py: at every joint inside a chain (elbow, wrist, paw, knee, hock, toe, tail,
# spine, neck), the weight the two bones share is re-split by where a vertex lies along the
# joint's normal: all the upper bone at -DELTA x the limb's radius, half each at the joint,
# all the lower at +DELTA (smoothstep), i.e. across exactly the three loops cut_rings.py
# cuts. Between DELTA and 2 x DELTA it eases back to the weights it had, so no new edge.
# Joints where a limb meets the torso (shoulder blade to upper arm) keep what bone heat,
# torso_skin and the helper bones gave them. Then the top four, normalised.
# usage: Blender -b -P ring_weights.py -- in-controls.blend out-controls.blend
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, dst = a[0], a[1]
DELTA = float(os.environ.get('DELTA', 0.5))
bpy.ops.wm.open_mainfile(filepath=src)
rig = bpy.data.objects['Rig']; body = bpy.data.objects['Dog']
rk.reset_pose(rig)
W = rig.matrix_world; B = rig.data.bones
def head(n): return W @ B[n].head_local
def tail(n): return W @ B[n].tail_local
def seg_d(p, h, t):
    d = t - h; f = max(0, min(1, (p - h).dot(d) / max(d.length_squared, 1e-12))); return (p - h - d * f).length
joints = []
for s in 'LR':
    joints += [('upper_arm.' + s, 'forearm.' + s), ('forearm.' + s, 'hand.' + s), ('hand.' + s, 'finger.' + s),
               ('thigh.' + s, 'shin.' + s), ('shin.' + s, 'foot.' + s), ('foot.' + s, 'toe.' + s)]
joints += [('spine.1', 'spine.2'), ('spine.2', 'spine.3'), ('spine.3', 'chest'), ('chest', 'neck.1'), ('neck.1', 'neck.2'), ('neck.2', 'head')]
tb = rk.tail_bones(rig); joints += list(zip(tb, tb[1:]))
joints = [j for j in joints if j[0] in B and j[1] in B and j[0] in body.vertex_groups and j[1] in body.vertex_groups]
vg = body.vertex_groups; names = {g.index: g.name for g in vg}
M = body.matrix_world
co = [M @ v.co for v in body.data.vertices]
Wt = [{names[g.group]: g.weight for g in v.groups if g.weight > 1e-5} for v in body.data.vertices]
rigid = {i for i, w in enumerate(Wt) if len(w) == 1 and next(iter(w)).startswith('ear.')}   # the ear shells stay as bound
def smooth(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
touched = set()
for b_in, b_out in joints:
    p = head(b_out)
    n = ((head(b_out) - head(b_in)).normalized() + (tail(b_out) - head(b_out)).normalized()).normalized()
    rads = sorted(seg_d(co[i], head(b_out), tail(b_out)) for i, w in enumerate(Wt) if w and max(w, key=w.get) == b_out)
    r = rads[len(rads) // 2] if rads else 0.02
    dl = DELTA * r
    for i, w in enumerate(Wt):
        if i in rigid: continue
        win, wout = w.get(b_in, 0.0), w.get(b_out, 0.0)
        share = win + wout
        if share < 0.5: continue
        d = (co[i] - p).dot(n)
        if abs(d) > 2 * dl: continue
        radial = ((co[i] - p) - n * d).length
        if radial > 2.5 * r: continue
        t = smooth(d / (2 * dl) + 0.5)          # 0 at -dl, 0.5 at the joint, 1 at +dl
        rin, rout = share * (1 - t), share * t
        ease = 0.0 if abs(d) <= dl else (abs(d) - dl) / dl   # back to its own weights by 2 dl
        w[b_in] = rin * (1 - ease) + win * ease
        w[b_out] = rout * (1 - ease) + wout * ease
        touched.add(i)
for i in touched:
    w = {k: x for k, x in Wt[i].items() if x > 1e-5}
    top = sorted(w.items(), key=lambda kv: -kv[1])[:4]
    tot = sum(x for _, x in top) or 1.0
    for g in list(body.data.vertices[i].groups): vg[names[g.group]].remove([i])
    for k, x in top: vg[k].add([i], x / tot, 'REPLACE')
print('RING WEIGHTS', len(joints), 'joints,', len(touched), 'vertices re-split')
bpy.ops.wm.save_as_mainfile(filepath=dst)
