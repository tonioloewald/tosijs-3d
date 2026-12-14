# cage.py: a skeleton-aware cage from a dense mesh: quads in rings normal to the bones.
#
# Every bone chain (torso + neck + head, each leg, the tail, each ear) gets rings of
# points, cast from the chain's axis onto a smoothed copy of the dense mesh and spaced
# evenly by arc length round the section. A ring sits AT every joint and one each side
# of it (three loops a joint), the rest evenly between, so the rows run normal to the
# bones where they bend. Each leg starts where it comes free of the body (rays round it
# stop running into the torso) and is joined to a w x w patch of the torso's quads, so
# the shoulder and hip loops come for free; the tail joins the rump's cap the same way,
# the ears the head. Points round: torso 16m, legs and tail 8m, ears 4m.
#
# usage: Blender -b -P cage.py -- controls.blend full.glb old10k.glb height out.blend [m]
#   controls.blend holds the fitted rig ('Rig'); the dense mesh is placed as `stand` placed
#   the old 10k (its centre and scale, height in metres). Writes out.blend with Rig, High
#   (the dense mesh, whiskers flattened, for baking), Hug and Cage.
import sys, os, math
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

a = sys.argv[sys.argv.index('--') + 1:]
ctl, full, old, height, out = a[0], a[1], a[2], float(a[3]), a[4]
M = int(a[5]) if len(a) > 5 else 1
N_T, N_L, N_TAIL, N_EAR = 16 * M, 8 * M, 8 * M, 8 * M
SPACE = float(os.environ.get('SPACE', 1.0))   # ring spacing, x the square-quad spacing
MID = int(os.environ.get('MID', 2))            # loops between a patch and the limb it carries
EARS = os.environ.get('EARS', 'shell')          # 'shell': stiff ears as rigid shells (a cat's); 'tube': rings like a limb
EAR_FACES = int(os.environ.get('EAR_FACES', 160))  # faces per ear shell at the coarse level (x4 at the fine)
K = 96          # rays per section
FREE = 0.85     # a limb section is free of the body when this share of its points lie nearest the limb's own bones
THIN = float(os.environ.get('THIN', 0.06))  # an ear: no ring point nearer its centre than THIN x the farthest (a flap, not a tube; never zero)
JUMP = float(os.environ.get('JUMP', 1.45))  # ... and its perimeter at most JUMP x the ring below it

bpy.ops.wm.open_mainfile(filepath=ctl)
rig = bpy.data.objects['Rig']
rk.reset_pose(rig)
W = rig.matrix_world
BN = rig.data.bones
def head(n): return W @ BN[n].head_local
def tail(n): return W @ BN[n].tail_local
for o in list(bpy.data.objects):
    if o.type == 'MESH': bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- the dense mesh
ref = rk.import_mesh(old, 'Ref'); lo, hi = rk.bounds(ref)
s = height / (hi.z - lo.z); centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
bpy.data.objects.remove(ref, do_unlink=True)
high = rk.import_mesh(full, 'High'); rk.weld(high)
for v in high.data.vertices: v.co = (v.co - centre) * s
high.data.update()
lo, hi = rk.bounds(high); L = max(hi - lo)
print('HIGH', len(high.data.vertices), 'verts, size', [round(x, 3) for x in hi - lo])

def voxel_copy(src, size, name):
    o = bpy.data.objects.new(name, src.data.copy()); bpy.context.collection.objects.link(o)
    o.data.materials.clear()
    for x in bpy.data.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o
    o.data.remesh_voxel_size = size
    bpy.ops.object.voxel_remesh()
    return o

# whiskers flattened onto a coarse copy round the muzzle, as v19 did (front is -y)
coarse = voxel_copy(high, L / 60, 'Coarse')
cb = bmesh.new(); cb.from_mesh(coarse.data); tree0 = BVHTree.FromBMesh(cb)
nose = min((v.co for v in cb.verts), key=lambda c: c.y).copy(); cb.free()
bpy.data.objects.remove(coarse, do_unlink=True)
hb = bmesh.new(); hb.from_mesh(high.data); moved = 0
for v in hb.verts:
    if v.co.y - nose.y > 0.08 * L or v.co.z > nose.z + 0.03 * L: continue
    loc, _n, _i, d = tree0.find_nearest(v.co)
    if loc is not None and d > 0.004 * L: v.co = loc; moved += 1
hb.to_mesh(high.data); high.data.update(); hb.free()
print('WHISKERS flattened', moved)
hug = voxel_copy(high, L / 150, 'Hug')
hgb = bmesh.new(); hgb.from_mesh(hug.data); tree = BVHTree.FromBMesh(hgb); hgb.free()
# JUNCTIONS settle on a coarser copy (about 1 cm on the cat), where a crease between leg and
# chest is a smooth fillet: on the fine copy, neighbouring points in the crease settled on
# alternate sides of it (a sawtooth along the front of each foreleg). The bake puts the
# crease back as normals.
soft_obj = voxel_copy(high, L / float(os.environ.get('SOFT', 70)), 'Soft')
sfb = bmesh.new(); sfb.from_mesh(soft_obj.data); soft_tree = BVHTree.FromBMesh(sfb); sfb.free()
bpy.data.objects.remove(soft_obj, do_unlink=True)

# ---------------------------------------------------------------- sections
def section(c, n, u, clamp=True, thin=0.0, reject=None):
    """Rays round c in the plane normal to n, from u towards n x u. Re-centred on the
    section's centroid. Returns (centre, distances, ratio, frame u, v)."""
    u = (u - n * u.dot(n)).normalized(); v = n.cross(u)
    def cast(c0):
        ds = []; cast.rej = []
        for k in range(K):
            th = 2 * math.pi * k / K
            d = u * math.cos(th) + v * math.sin(th)
            loc, _n, _i, dist = tree.ray_cast(c0, d, L)
            ds.append(dist if loc is not None else None)
            cast.rej.append(bool(reject and loc is not None and reject(loc)))
        good = [x for x in ds if x is not None]
        fill = sorted(good)[len(good) // 2] if good else 0.01
        return [x if x is not None else fill for x in ds], len(good)
    def fix(ds):
        # a ray is bad if it ran on (much longer than the rest) or landed on a part the
        # section must skip over (a torso ring passing a leg's root): filled from neighbours
        good = [x for x, r in zip(ds, cast.rej) if not r] or ds
        med = sorted(good)[len(good) // 2]
        bad = [x > 1.6 * med or r for x, r in zip(ds, cast.rej)]
        fix.bad = bad
        if not any(bad) or all(bad): return ds
        out = list(ds)
        for k in range(K):
            if not bad[k]: continue
            j0 = next(j for j in range(1, K) if not bad[(k - j) % K]); j1 = next(j for j in range(1, K) if not bad[(k + j) % K])
            out[k] = (ds[(k - j0) % K] * j1 + ds[(k + j1) % K] * j0) / (j0 + j1)
        return out
    ds, hits = cast(c)
    pts = [c + (u * math.cos(2 * math.pi * k / K) + v * math.sin(2 * math.pi * k / K)) * d for k, d in enumerate(fix(ds))]
    c2 = sum(pts, Vector()) / K
    c2 = c2 - n * (c2 - c).dot(n)
    ds2, hits2 = cast(c2)
    if hits2 < hits: c2, ds2 = c, ds
    med = sorted(ds2)[K // 2]
    ratio = max(ds2) / med
    out = fix(ds2) if clamp else ds2
    # a flat part (an ear) keeps a little thickness, or its two faces meet and bone heat
    # cannot solve the mesh; the bake still reads the real surface
    if thin:
        floor = thin * max(out)
        out = [max(x, floor) for x in out]
    section.bad = list(fix.bad) if clamp else [False] * K
    return c2, out, ratio, u, v

def contour(c, ds, u, v):
    return [c + (u * math.cos(2 * math.pi * k / K) + v * math.sin(2 * math.pi * k / K)) * d for k, d in enumerate(ds)]

def perimeter(pts):
    return sum((pts[(k + 1) % len(pts)] - pts[k]).length for k in range(len(pts)))

def resample(pts, n, bad=None):
    """n points evenly by arc length round a closed contour, starting at pts[0]; with
    `bad`, also which of them came from clamped rays."""
    seg = [(pts[(k + 1) % len(pts)] - pts[k]).length for k in range(len(pts))]
    P = sum(seg); out = []; flags = []; k = 0; acc = 0.0
    for i in range(n):
        t = P * i / n
        while acc + seg[k] < t: acc += seg[k]; k += 1
        f = (t - acc) / seg[k] if seg[k] > 0 else 0
        out.append(pts[k].lerp(pts[(k + 1) % len(pts)], f))
        if bad: flags.append(bad[k] or bad[(k + 1) % len(pts)])
    return (out, flags) if bad is not None else out

# ---------------------------------------------------------------- stations along a chain
def stations(pts, n_round, up, given=None, thin=0.0, reject=None):
    """Ring stations along a polyline of joints: one at each joint and one each side,
    evenly between at about the local perimeter / n_round. Normals bisect at joints and
    are then smoothed until no two neighbouring rings can cross (a ring of radius r
    turned by angle a against its neighbour crosses it when r a exceeds their spacing).
    `given` (stations from the other side, mirrored) skips the placement."""
    if given is not None:
        st = given
        u = up
        for s_ in st:
            c, ds, ratio, u, v = section(s_['p'], s_['n'], u, thin=thin)
            pts_, clamped = resample(contour(c, ds, u, v), n_round, section.bad)
            s_.update(c=c, u=u, v=v, ratio=ratio, pts=pts_, clamped=clamped)
        return st
    dirs = [(pts[i + 1] - pts[i]).normalized() for i in range(len(pts) - 1)]
    jn = [dirs[0]] + [(dirs[i - 1] + dirs[i]).normalized() for i in range(1, len(dirs))] + [dirs[-1]]
    per = []
    uu = up
    for i, p in enumerate(pts):
        c, ds, _r, uu, vv = section(p, jn[i], uu, reject=reject)
        per.append(perimeter(contour(c, ds, uu, vv)))
    st = []
    for i in range(len(dirs)):
        A, B = pts[i], pts[i + 1]; Ls = (B - A).length
        sp = (per[i] + per[i + 1]) / 2 / n_round * SPACE
        d = min(0.5 * sp, Ls / 4)
        if Ls - 2 * d < 0.5 * sp: ts = [0.0, Ls / 2]
        else:
            n_in = max(1, round((Ls - 2 * d) / sp))
            ts = [0.0] + [d + (Ls - 2 * d) * k / n_in for k in range(n_in + 1)]
        for t in ts:
            f = t / Ls
            st.append({'p': A.lerp(B, f), 'n': jn[i].lerp(jn[i + 1], f).normalized(), 'joint': t == 0.0})
    st.append({'p': pts[-1], 'n': jn[-1], 'joint': True})
    rad = sum(per) / len(per) / (2 * math.pi)
    for _ in range(40):
        worst = 0
        for i in range(len(st) - 1):
            gap = (st[i + 1]['p'] - st[i]['p']).length
            ang = st[i]['n'].angle(st[i + 1]['n'])
            worst = max(worst, rad * ang / max(gap, 1e-9))
        if worst < 0.7: break
        new = [st[0]['n']] + [(st[i - 1]['n'] + 2 * st[i]['n'] + st[i + 1]['n']).normalized() for i in range(1, len(st) - 1)] + [st[-1]['n']]
        for s_, n_ in zip(st, new): s_['n'] = n_
    # rings along the chain: a frame carried down it (no twist), then the section
    u = up
    for s_ in st:
        c, ds, ratio, u, v = section(s_['p'], s_['n'], u, thin=thin, reject=reject)
        pts, clamped = resample(contour(c, ds, u, v), n_round, section.bad)
        s_.update(c=c, u=u, v=v, ratio=ratio, pts=pts, clamped=clamped)
    return st

def free_from(st, own):
    """Index of the first station (from the root) where the limb is clear of the body:
    nearly all its ring's points lie nearest the limb's own bones (a ray that ran into
    the torso lands nearest a torso bone). Works for flat parts (ears), which a
    longest-ray test calls joined everywhere."""
    # Scanned from the tip up: the limb joins the body at the first ring that stops
    # belonging to its bones or grows by more than JUMP over the ring below it (a cat's
    # haunch is nearest the thigh bone, so ownership alone calls the hip free).
    for s_ in st:
        s_['own'] = sum(1 for p in s_['pts'] if nearest_bone(p) in own) / len(s_['pts'])
        s_['per'] = perimeter(s_['pts'])
    for k in range(len(st) - 1):
        st[k]['size'] = st[k]['per'] / st[k + 1]['per']
    st[-1]['size'] = 1.0
    for k in range(len(st) - 3, -1, -1):
        if st[k]['own'] < FREE or st[k]['size'] > JUMP: return k + 1
    return 0

up, fwd = Vector((0, 0, 1)), Vector((0, -1, 0))
SEGS = [(b.name, W @ b.head_local, W @ b.tail_local) for b in BN if b.use_deform and '_half' not in b.name]
def nearest_bone(p):
    best = None
    for n, h, t in SEGS:
        d = t - h; f = max(0.0, min(1.0, (p - h).dot(d) / max(d.length_squared, 1e-12)))
        dist = (p - (h + d * f)).length
        if best is None or dist < best[0]: best = (dist, n)
    return best[1]
axis_pts = [tail('pelvis'), head('spine.1'), head('spine.2'), head('spine.3'), head('chest'),
            head('neck.1'), head('neck.2'), head('head'), head('head').lerp(tail('head'), 0.75)]
# the torso's rings skip over where they pass a limb: a ray landing nearest a limb's lower
# bones ran into the limb (upper arm and thigh are inside the body, so they count as torso)
DISTAL = {b.name for b in BN if b.use_deform and any(b.name.startswith(k) for k in ('forearm.', 'hand.', 'finger.', 'shin.', 'foot.', 'toe.', 'ear.'))} | set(rk.tail_bones(rig)[1:])
torso = stations(axis_pts, N_T, up, reject=lambda q: nearest_bone(q) in DISTAL)
limbs = {}
for side in 'LR':
    limbs['front.' + side] = ([head('upper_arm.' + side), head('forearm.' + side), head('hand.' + side), head('finger.' + side), head('finger.' + side).lerp(tail('finger.' + side), 0.6)], N_L, fwd)
    limbs['hind.' + side] = ([head('thigh.' + side), head('shin.' + side), head('foot.' + side), head('toe.' + side), head('toe.' + side).lerp(tail('toe.' + side), 0.6)], N_L, fwd)
    if EARS == 'tube':
        limbs['ear.' + side] = ([head('ear.%s.1' % side), head('ear.%s.2' % side), head('ear.%s.2' % side).lerp(tail('ear.%s.2' % side), 0.7)], N_EAR, fwd)
tb = rk.tail_bones(rig)
limbs['tail'] = ([head(b) for b in tb] + [head(tb[-1]).lerp(tail(tb[-1]), 0.85)], N_TAIL, up)
def straighten(pts):
    """Drop leading joints whose bone points away from the chain as a whole (more than
    50 degrees): a root piece like a cat's first tail bone, which drops straight down
    before the tail turns back. Its rings would slice along the tail; the bridge covers it."""
    while len(pts) > 3:
        whole = (pts[-1] - pts[0]).normalized()
        if (pts[1] - pts[0]).normalized().angle(whole) > math.radians(50): pts = pts[1:]
        else: break
    return pts
limbs = {k: (straighten(v[0]), v[1], v[2]) for k, v in limbs.items()}
chains = {}
chains_all = {}
OWN = {}
for side in 'LR':
    OWN['front.' + side] = {n + side for n in ('upper_arm.', 'forearm.', 'hand.', 'finger.')}
    OWN['hind.' + side] = {n + side for n in ('thigh.', 'shin.', 'foot.', 'toe.')}
    OWN['ear.' + side] = {'ear.%s.1' % side, 'ear.%s.2' % side}
OWN['tail'] = set(tb)
def mirror(v): return Vector((-v.x, v.y, v.z))
freei = {}
for name, (pts, n, u0) in sorted(limbs.items(), key=lambda kv: kv[0].endswith('.R')):
    if name.endswith('.R'):
        Lst = chains_all[name[:-2] + '.L']
        st = stations(pts, n, u0, given=[{'p': mirror(x['p']), 'n': mirror(x['n']), 'joint': x['joint']} for x in Lst], thin=THIN if name.startswith('ear') else 0.0)
        free_from(st, OWN[name]); i = freei[name[:-2] + '.L']
    else:
        st = stations(pts, n, u0, thin=THIN if name.startswith('ear') else 0.0)
        i = free_from(st, OWN[name]); freei[name] = i
    chains_all[name] = st
    chains[name] = st[i:]
    print('CHAIN', name, len(st), 'stations, free from', i, 'own/size', [(round(x['own'], 2), round(x['size'], 1)) for x in st[:i + 2]])
print('TORSO', len(torso), 'rings')

# ---------------------------------------------------------------- the mesh
bm = bmesh.new()
ring_of = {}   # vert -> (centre, normal) for ring vertices that stay on their ring
free = set()   # vertices placed by relaxing onto the surface (bridges, caps)
above = {}     # bridge vertex -> (limb top centre, limb direction, how far it must stay above that ring)
soft = set()   # junction vertices (bridge loops, clamped ring points): settled on the soft copy, not fitted
def ring_verts(s_):
    vs = [bm.verts.new(p) for p in s_['pts']]
    for x, cl in zip(vs, s_['clamped']):
        if cl: free.add(x); soft.add(x)   # a clamped ray: not on the surface, so it settles there
        else: ring_of[x] = (s_['c'], s_['n'])
    return vs
def tube(st):
    R = [ring_verts(s_) for s_ in st]
    n = len(R[0])
    for i in range(len(R) - 1):
        for k in range(n):
            bm.faces.new((R[i][k], R[i][(k + 1) % n], R[i + 1][(k + 1) % n], R[i + 1][k]))
    return R

def cap(ring, s_, outward):
    """A w x w grid closing a ring (4w points), each inner point cast from the ring's centre."""
    n = len(ring); w = n // 4; c = s_['c']
    G = [[None] * (w + 1) for _ in range(w + 1)]
    for i in range(w + 1):
        G[i][0] = ring[i]; G[i][w] = ring[(3 * w - i) % n]
    for j in range(w + 1):
        G[w][j] = ring[w + j]; G[0][j] = ring[(4 * w - j) % n]
    r = sum((x.co - c).length for x in ring) / n
    for i in range(1, w):
        for j in range(1, w):
            fi, fj = i / w, j / w
            P = lambda a, b: G[a][b].co
            coons = (P(i, 0) * (1 - fj) + P(i, w) * fj + P(0, j) * (1 - fi) + P(w, j) * fi
                     - (P(0, 0) * (1 - fi) * (1 - fj) + P(w, 0) * fi * (1 - fj) + P(0, w) * (1 - fi) * fj + P(w, w) * fi * fj))
            bump = math.sin(math.pi * fi) * math.sin(math.pi * fj)
            d = (coons + outward * r * 0.8 * bump - c).normalized()
            loc, _n, _i, _d = tree.ray_cast(c, d, L)
            G[i][j] = bm.verts.new(loc if loc is not None else coons); free.add(G[i][j])
    for i in range(w):
        for j in range(w):
            bm.faces.new((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]))
    return G

T = tube(torso)
rear = cap(T[0], torso[0], -torso[0]['n'])
nosecap = cap(T[-1], torso[-1], torso[-1]['n'])

def cells(grid, cyclic):
    rows = len(grid) - 1; cols = len(grid[0]) if cyclic else len(grid[0]) - 1
    return rows, cols
def block_loop(grid, r0, c0, w, cyclic):
    nc = len(grid[0])
    g = lambda r, c: grid[r][c % nc] if cyclic else grid[r][c]
    loop = [g(r0, c0 + k) for k in range(w)] + [g(r0 + k, c0 + w) for k in range(w)] + \
           [g(r0 + w, c0 + w - k) for k in range(w)] + [g(r0 + w - k, c0) for k in range(w)]
    inner = [g(r, c) for r in range(r0 + 1, r0 + w) for c in range(c0 + 1, c0 + w)]
    return loop, inner
used = set()
def block_cells(r0, c0, w, nc, cyclic):
    return {(r, (c % nc) if cyclic else c) for r in range(r0, r0 + w) for c in range(c0, c0 + w)}
def nearest_block(grid, cyclic, w, target, forbid, left_side=False):
    nr = len(grid) - 1; nc = len(grid[0]) if cyclic else len(grid[0]) - 1
    best = None
    for r0 in range(0, nr - w + 1):
        for c0 in range(0, nc if cyclic else nc - w + 1):
            # a left (+x) patch keeps clear of both centre lines, so its mirror image
            # leaves a strip between them (columns N/2 and 0 are the belly and the back)
            if left_side and not (c0 > nc // 2 and c0 + w < nc): continue
            cl = block_cells(r0, c0, w, len(grid[0]), cyclic)
            if cl & forbid: continue
            loop, _ = block_loop(grid, r0, c0, w, cyclic)
            ctr = sum((x.co for x in loop), Vector()) / len(loop)
            d = (ctr - target).length
            if best is None or d < best[0]: best = (d, r0, c0)
    return best
def margin(cl, nc, cyclic):
    out = set()
    for (r, c) in cl:
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                out.add((r + dr, ((c + dc) % nc) if cyclic else c + dc))
    return out
def open_block(grid, r0, c0, w, cyclic):
    loop, inner = block_loop(grid, r0, c0, w, cyclic)
    nc = len(grid[0])
    cl = block_cells(r0, c0, w, nc, cyclic)
    g = lambda r, c: grid[r][c % nc] if cyclic else grid[r][c]
    faces = set()
    for (r, c) in cl:
        corner = {g(r, c), g(r, c + 1), g(r + 1, c + 1), g(r + 1, c)}
        for f in g(r, c).link_faces:
            if set(f.verts) == corner: faces.add(f)
    bmesh.ops.delete(bm, geom=list(faces), context='FACES_ONLY')
    for e in [e for x in inner for e in x.link_edges]:
        if e.is_valid and not e.link_faces: pass
    bmesh.ops.delete(bm, geom=[x for x in inner if x.is_valid], context='VERTS')
    for e in [e for x in loop for e in x.link_edges if e.is_valid and not e.link_faces]:
        if all(len(v.link_faces) for v in e.verts): bm.edges.remove(e)
    return loop
def bridge(A, B, d, top=None):
    """Quads between two loops of the same length, wound alike about d, least twist,
    with MID loops between, which relaxing then lays on the surface (the junction)."""
    def wind(loop):
        nrm = Vector()
        for k in range(len(loop)):
            p, q = loop[k].co, loop[(k + 1) % len(loop)].co
            nrm += p.cross(q)
        return nrm.dot(d)
    if (wind(A) > 0) != (wind(B) > 0): B = B[::-1]
    n = len(A)
    off = min(range(n), key=lambda o: sum((A[k].co - B[(k + o) % n].co).length for k in range(n)))
    B = [B[(k + off) % n] for k in range(n)]
    loops = [A]
    # each loop stays above the limb's top ring (on the body's side), the margin shrinking
    # toward it: left free, relaxing slid them down past the ring into a collar that folded
    # over it (a ring of rest folds round each foreleg, flaps once the leg swung)
    if top is not None:
        per = perimeter([x.co for x in B]); sp = per / n
    for m in range(1, MID + 1):
        t = m / (MID + 1)
        mid = [bm.verts.new(A[k].co.lerp(B[k].co, t)) for k in range(n)]
        free.update(mid); soft.update(mid); loops.append(mid)
        if top is not None and os.environ.get('ABOVE', '0') == '1':
            for x in mid: above[x] = (top['c'], top['n'], sp * 0.8 * (MID + 1 - m))
    loops.append(B)
    for a_, b_ in zip(loops, loops[1:]):
        for k in range(n):
            bm.faces.new((a_[k], a_[(k + 1) % n], b_[(k + 1) % n], b_[k]))

nc = N_T
forbid = set()
for kind, w in (('front', N_L // 4), ('hind', N_L // 4)) + ((('ear', N_EAR // 4),) if EARS == 'tube' else ()):
    stL = chains[kind + '.L']
    best = nearest_block(T, True, w, stL[0]['c'], forbid, left_side=True)
    _d, r0, c0 = best
    c0R = (nc - c0 - w) % nc
    for side, cc in (('L', c0), ('R', c0R)):
        cl = block_cells(r0, cc, w, nc, True)
        if cl & forbid: print('WARN overlapping patch', kind, side)
        forbid |= margin(cl, nc, True)
        loop = open_block(T, r0, cc, w, True)
        LR = tube(chains[kind + '.' + side])
        bridge(loop, LR[0], chains[kind + '.' + side][0]['c'] - sum((x.co for x in loop), Vector()) / len(loop), top=chains[kind + '.' + side][0])
        end = chains[kind + '.' + side][-1]
        cap(LR[-1], end, end['n'])
        print('PATCH', kind, side, 'rows', r0, r0 + w, 'cols', cc, cc + w)
# the tail on the rump's cap
wt = N_TAIL // 4
best = nearest_block(rear, False, wt, chains['tail'][0]['c'], set())
_d, r0, c0 = best
loop = open_block(rear, r0, c0, wt, False)
TT = tube(chains['tail'])
bridge(loop, TT[0], chains['tail'][0]['c'] - sum((x.co for x in loop), Vector()) / len(loop), top=chains['tail'][0])
cap(TT[-1], chains['tail'][-1], chains['tail'][-1]['n'])
print('PATCH tail on the rump cap', r0, c0)

# ---------------------------------------------------------------- tidy, relax
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=L * 1e-5)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
def settle(p, nrm, reach, tree=tree):
    """The surface point along +-nrm within reach whose own normal faces the same way
    (a chest point does not land on the leg beside it); else the nearest such point;
    else None."""
    hits = [h for h in (tree.ray_cast(p, nrm, reach), tree.ray_cast(p, -nrm, reach))
            if h[0] is not None and h[1].dot(nrm) > 0.5]
    if hits: return min(hits, key=lambda h: h[3])[0]
    loc, n2, _i, d = tree.find_nearest(p, reach)
    return loc if loc is not None and n2.dot(nrm) > 0.5 else None
def relax(iters, fixed_rings=True):
    for _ in range(iters):
        bm.normal_update()
        new = {}
        for v in bm.verts:
            if not v.link_edges or (fixed_rings and v in ring_of): continue   # rings stay as built
            avg = sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges)
            d = avg - v.co
            d -= v.normal * d.dot(v.normal)
            if fixed_rings and v in ring_of:
                c, n = ring_of[v]
                d -= n * d.dot(n)
                p = v.co + d * 0.5
                dirn = (p - c); dirn -= n * dirn.dot(n)
                loc, _n, _i, _d = tree.ray_cast(c, dirn.normalized(), L)
                new[v] = loc if loc is not None else p
            else:
                p = v.co + d * 0.5
                nrm = v.normal
                reach = 1.5 * sum(e.calc_length() for e in v.link_edges) / len(v.link_edges)
                loc = settle(p, nrm, reach, soft_tree if v in soft else tree)
                new[v] = loc if loc is not None else p
        for v, p in new.items():
            if v in above:
                c, n, gap = above[v]
                d = (p - c).dot(n)          # + = down the limb, past its top ring
                if d > -gap: p = p - n * (d + gap)
            v.co = p
relax(24)
# folds: faces turned against the surface under them get their free corners smoothed
# outright (not just along the surface) and settled again
def folds(b):
    bad = set()
    b.normal_update()
    for f in b.faces:
        loc, nrm, _i, _d = tree.find_nearest(f.calc_center_median())
        if nrm is not None and f.normal.dot(nrm) < 0.3: bad.add(f)
    return bad
def unfold(b, keep=(), softs=()):
    for it in range(6):
        bad = folds(b)
        if not bad: break
        vs = {v for f in bad for v in f.verts if v not in keep}
        for v in list(vs):
            for e in v.link_edges:
                o = e.other_vert(v)
                if o not in keep: vs.add(o)
        for _ in range(6):
            new = {v: sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges) for v in vs}
            for v, p in new.items(): v.co = p
        b.normal_update()
        for v in vs:
            reach = 1.5 * sum(e.calc_length() for e in v.link_edges) / len(v.link_edges)
            loc = settle(v.co, v.normal, reach, soft_tree if v in softs else tree)
            if loc is not None: v.co = loc
        print('FOLDS pass', it, len(bad), 'faces,', len(vs), 'vertices smoothed')
    print('FOLDS left', len(folds(b)))
unfold(bm, ring_of, soft)

# FIT: vertices on the surface put every face's middle inside a curved body (a chord), so
# the low mesh sat inside the original (82% of the original outside it, 0.34 mm median on the
# cat). Each original sample point gives its signed distance to its nearest low face to that
# face's corners; each vertex moves along its normal by the trimmed mean, a little smoothed,
# three times. Afterwards the original lies as much inside as outside.
import random
random.seed(7)
_hv = high.data.vertices
FIT_SAMPLES = [high.matrix_world @ _hv[i].co for i in random.sample(range(len(_hv)), min(120000, len(_hv)))]
def fit(b, iters=3, cap=0.003, skip=()):
    for it in range(iters):
        b.normal_update(); b.faces.ensure_lookup_table()
        t = BVHTree.FromBMesh(b)
        acc = {}
        for p in FIT_SAMPLES:
            loc, nrm, fi, _d = t.find_nearest(p)
            if loc is None: continue
            sd = max(-cap, min(cap, (p - loc).dot(nrm)))
            f = b.faces[fi]
            for v in f.verts:
                w = 1.0 / (1e-6 + (v.co - loc).length)
                a_ = acc.setdefault(v, [0.0, 0.0]); a_[0] += sd * w; a_[1] += w
        disp = {v: a_[0] / a_[1] for v, a_ in acc.items()}
        sm = {}
        for v, d in disp.items():
            nb = [disp.get(e.other_vert(v), d) for e in v.link_edges]
            sm[v] = 0.5 * d + 0.5 * sum(nb) / max(1, len(nb))
        for v, d in sm.items():
            if v not in skip: v.co = v.co + v.normal * d * 0.9
        print('FIT pass', it, 'mean move', round(sum(abs(d) for d in sm.values()) / max(1, len(sm)) * 1000, 3), 'mm')
def clean(b):
    el = sorted(e.calc_length() for e in b.edges); med = el[len(el) // 2]
    n0 = len(b.verts)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=0.03 * med)
    bmesh.ops.dissolve_degenerate(b, dist=0.03 * med, edges=b.edges)
    print('CLEAN merged', n0 - len(b.verts), 'points')
clean(bm)
if os.environ.get('FIT', '1') == '1': fit(bm, skip=soft)
soft_pts = [v.co.copy() for v in soft if v.is_valid]
nm = sum(1 for e in bm.edges if not e.is_manifold)
quads = sum(1 for f in bm.faces if len(f.verts) == 4)
el = sorted(e.calc_length() for e in bm.edges)
print('CAGE', len(bm.verts), 'verts', len(bm.faces), 'faces', quads, 'quads', 'non-manifold edges', nm,
      'edge median', round(el[len(el) // 2], 4), 'min', round(el[0], 5), 'triangles if split', sum(len(f.verts) - 2 for f in bm.faces))
me = bpy.data.meshes.new('Cage'); bm.to_mesh(me); bm.free()
cage = bpy.data.objects.new('Cage', me); bpy.context.collection.objects.link(cage)
for p in cage.data.polygons: p.use_smooth = True
# the finer level: the same cage subdivided (Catmull-Clark) and laid on the surface, so
# both levels share their rings and loops (building the finer one directly tore at the
# hind junction, where a 16-point leg meets a 4 x 4 patch across a long flank)
# STIFF EARS as shells: a cat's ears hardly move (they ride the head bone, by spring at
# most), so they need their shape, not good topology. Cut from the dense mesh where it is
# nearest an ear bone and stands proud of the head cage, pushed 3 mm into the head at the
# base so no gap shows, simplified to EAR_FACES. bind_rigid() gives each its ear bone.
def ear_shells(faces_each):
    if EARS != 'shell' or 'ear.L.1' not in BN: return None
    cb = bmesh.new(); cb.from_mesh(cage.data); ctree = BVHTree.FromBMesh(cb); cb.free()
    hb = bmesh.new(); hb.from_mesh(high.data); hb.verts.ensure_lookup_table()
    groups = {}
    for side in 'LR':
        e1, e2 = 'ear.%s.1' % side, 'ear.%s.2' % side
        ear_segs = [(n, h, t) for n, h, t in SEGS if n in (e1, e2)]
        mid = (head(e1) + tail(e2)) / 2; reach = (tail(e2) - head(e1)).length * 2.5
        keep = set()
        for v in hb.verts:
            if (v.co - mid).length > reach: continue
            if nearest_bone(v.co) in (e1, e2): keep.add(v)
        groups[side] = keep
    out = bmesh.new(); made = {}
    for side, keep in groups.items():
        fs = [f for f in hb.faces if all(v in keep for v in f.verts)]
        if not fs: continue
        tmp = bmesh.new(); vm = {}
        for f in fs:
            vs = []
            for v in f.verts:
                if v not in vm: vm[v] = tmp.verts.new(v.co)
                vs.append(vm[v])
            try: tmp.faces.new(vs)
            except ValueError: pass
        # keep the largest connected piece (the ear), push its open base into the head
        tmp.verts.ensure_lookup_table()
        seen = set(); pieces = []
        for v in tmp.verts:
            if v in seen: continue
            stack = [v]; comp = []
            seen.add(v)
            while stack:
                x = stack.pop(); comp.append(x)
                for e in x.link_edges:
                    o = e.other_vert(x)
                    if o not in seen: seen.add(o); stack.append(o)
            pieces.append(comp)
        big = max(pieces, key=len)
        bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if v not in set(big)], context='VERTS')
        rim = [e for e in tmp.edges if e.is_boundary]
        ext = bmesh.ops.extrude_edge_only(tmp, edges=rim)
        newv = [x for x in ext['geom'] if isinstance(x, bmesh.types.BMVert)]
        hc = head('head').lerp(tail('head'), 0.3)
        for x in newv: x.co = x.co + (hc - x.co).normalized() * 0.003   # 3 mm toward the head's middle
        me_t = bpy.data.meshes.new('ear'); tmp.to_mesh(me_t); tmp.free()
        ob = bpy.data.objects.new('Ear.' + side, me_t); bpy.context.collection.objects.link(ob)
        ratio = min(1.0, faces_each / max(1, len(me_t.polygons)))
        dm = ob.modifiers.new('d', 'DECIMATE'); dm.ratio = ratio
        for x in bpy.data.objects: x.select_set(x == ob)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier='d')
        # AFTER simplifying (which moves points): whatever lies at or just under the head's
        # surface goes 2 mm under it, so only the ear shows and nothing shimmers through
        # (the ear's cup and the skull round its root are covered by the head cage, which
        # the bake colours from them)
        tucked = set(); proud = []
        for x in ob.data.vertices:
            loc, nrm, _i, _d = ctree.find_nearest(x.co)
            if loc is None: continue
            sd = (x.co - loc).dot(nrm)
            if sd < 0.0025:
                tucked.add(x.index)
                if sd > -0.002: x.co = loc - nrm * 0.002
            else: proud.append(x.co.copy())
        # keep only the ear and a skirt round its base: hidden skin far from the ear (the
        # forehead nearest an ear bone) showed through once the neck bent the head's skin
        from mathutils.kdtree import KDTree
        kd = KDTree(max(1, len(proud)))
        for i, q in enumerate(proud): kd.insert(q, i)
        kd.balance()
        far = {i for i in tucked if not proud or kd.find(ob.data.vertices[i].co)[2] > 0.006}
        eb = bmesh.new(); eb.from_mesh(ob.data); eb.verts.ensure_lookup_table()
        bmesh.ops.delete(eb, geom=[f for f in eb.faces if all(v.index in far for v in f.verts)], context='FACES')
        bmesh.ops.delete(eb, geom=[v for v in eb.verts if not v.link_faces], context='VERTS')
        # and only the largest piece: brow and cheek fur near an ear bone, proud of the head,
        # came along as small fragments floating by the face
        seen = set(); pieces = []
        for v in eb.verts:
            if v in seen: continue
            stack = [v]; comp = []; seen.add(v)
            while stack:
                x = stack.pop(); comp.append(x)
                for e in x.link_edges:
                    o = e.other_vert(x)
                    if o not in seen: seen.add(o); stack.append(o)
            pieces.append(comp)
        if pieces:
            big = set(max(pieces, key=len))
            bmesh.ops.delete(eb, geom=[v for v in eb.verts if v not in big], context='VERTS')
        eb.to_mesh(ob.data); eb.free(); ob.data.update()
        made[side] = ob
        print('EAR', side, len(keep), 'dense points nearest the ear bones ->', len(ob.data.polygons), 'faces')
    hb.free(); out.free()
    if not made: return None
    for x in bpy.data.objects: x.select_set(x in made.values())
    bpy.context.view_layer.objects.active = made['L'] if 'L' in made else list(made.values())[0]
    bpy.ops.object.join()
    ears = bpy.context.view_layer.objects.active; ears.name = 'Ears'
    for p_ in ears.data.polygons: p_.use_smooth = True
    return ears
ears3k = ear_shells(EAR_FACES)
SUBDIV = int(os.environ.get('SUBDIV', 0))
if SUBDIV:
    coarse = bpy.data.objects.new('Cage3k', me.copy()); bpy.context.collection.objects.link(coarse)
    for x in bpy.data.objects: x.select_set(x == cage)
    bpy.context.view_layer.objects.active = cage
    sub = cage.modifiers.new('sub', 'SUBSURF'); sub.levels = SUBDIV; sub.render_levels = SUBDIV
    bpy.ops.object.modifier_apply(modifier='sub')
    sb = bmesh.new(); sb.from_mesh(cage.data)
    from mathutils.kdtree import KDTree
    kd = KDTree(max(1, len(soft_pts)))
    for i, q in enumerate(soft_pts): kd.insert(q, i)
    kd.balance()
    el0 = sorted(e.calc_length() for e in sb.edges); fine_edge = el0[len(el0) // 2]
    soft_fine = {v for v in sb.verts if soft_pts and kd.find(v.co)[2] < 1.5 * fine_edge}
    print('SOFT fine points', len(soft_fine))
    for it in range(4):
        sb.normal_update()
        new = {}
        for v in sb.verts:
            p = v.co
            if it:   # after the first lay-down, a gentle relax along the surface
                avg = sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges)
                d = avg - p; d -= v.normal * d.dot(v.normal); p = p + d * 0.3
            if v in soft_fine:
                new[v] = p      # a junction keeps its subdivided (smooth) place: settling it on
                continue        # either copy left a knot where the two copies disagree
            reach = 2.0 * sum(e.calc_length() for e in v.link_edges) / len(v.link_edges)
            loc = settle(p, v.normal, reach, tree)
            new[v] = loc if loc is not None else p
        for v, q in new.items(): v.co = q
    unfold(sb, (), soft_fine)
    clean(sb)
    soft_fine = {v for v in soft_fine if v.is_valid}
    if os.environ.get('FIT', '1') == '1': fit(sb, skip=soft_fine)
    sb.to_mesh(cage.data); sb.free(); cage.data.update()
    if ears3k is not None:
        ears3k.name = 'Ears3k'
        ear_shells(EAR_FACES * 4 ** SUBDIV)
    print('SUBDIV', SUBDIV, len(cage.data.polygons), 'quads', sum(len(p.vertices) - 2 for p in cage.data.polygons), 'triangles')
bpy.ops.wm.save_as_mainfile(filepath=out)
print('SAVED', out)
