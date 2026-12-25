"""Rigging and animating creature meshes in Blender from code.

Import a mesh (a Meshy GLB, say), weld it, stand it at real size, fit a body plan's
skeleton to it, weight it, generate and bake clips, and export a skinned GLB.

Conventions (Blender's, as the box-modeling skill uses):
  * metres, real size, standing on z = 0, centred on x = 0
  * nose toward -Y, up +Z, left of the creature on +X (bones named .L sit at x > 0)
"""
import re
import bmesh
import bpy
from mathutils import Vector


# ---------------------------------------------------------------- import and prepare

def clear():
    """An empty scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_mesh(path, name='Body'):
    """Import a GLB/glTF/OBJ/FBX and join its meshes into one object, transforms applied.

    glTF stores one UV per vertex, so every UV seam arrives as a cut: a Meshy remesh
    of 10k triangles imports as ~650 separate pieces. Anything that walks the surface
    (bone heat, decimate, geodesics) treats them as separate bodies. `weld` fixes it.
    """
    before = set(bpy.data.objects)
    ext = path.lower().rsplit('.', 1)[-1]
    if ext in ('glb', 'gltf'):
        # merge_vertices only merges exact duplicates of every attribute: it left a
        # Meshy dog in 73 pieces where a 1 micrometre weld leaves one.
        bpy.ops.import_scene.gltf(filepath=path, merge_vertices=False)
    elif ext == 'obj':
        bpy.ops.wm.obj_import(filepath=path)
    elif ext == 'fbx':
        bpy.ops.import_scene.fbx(filepath=path)
    else:
        raise ValueError(f'cannot import {path}')
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    if not meshes:
        raise ValueError(f'no mesh in {path}')
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.parent = None
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in new:
        if o is not obj and o.name in bpy.data.objects and o.type != 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    obj.name = name
    return obj


def weld(obj, dist=1e-6):
    """Merge vertices closer than `dist`. UVs are per face corner in Blender, so the
    texture survives; the glTF exporter splits the seams again on the way out."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    before = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return before - len(obj.data.vertices)


def drop_islands(obj, min_verts=20):
    """Delete loose pieces with fewer than `min_verts` vertices (a remesh's stray
    specks). A lone vertex has no edges, so a surface trace from it divides by zero.
    Returns how many vertices went."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    seen, doomed = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        piece, stack = [], [v]
        seen.add(v.index)
        while stack:
            u = stack.pop()
            piece.append(u)
            for e in u.link_edges:
                w = e.other_vert(u)
                if w.index not in seen:
                    seen.add(w.index)
                    stack.append(w)
        if len(piece) < min_verts:
            doomed += piece
    if doomed:
        bmesh.ops.delete(bm, geom=doomed, context='VERTS')
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return len(doomed)


def bounds(obj):
    vs = [obj.matrix_world @ v.co for v in obj.data.vertices]
    lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    return lo, hi


def stand(obj, height=None, length=None):
    """Stand the mesh on z = 0, centred on x = 0 and between its ends on y, and scale it
    so its overall height (or nose-to-tail length) is the real one, in metres.
    Meshy does not build to size: its dog came out 1.9 m long."""
    lo, hi = bounds(obj)
    size = hi - lo
    s = 1.0
    if height:
        s = height / size.z
    elif length:
        s = length / size.y
    centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    for v in obj.data.vertices:
        v.co = (v.co - centre) * s
    obj.data.update()
    return s


def topology(obj):
    """Open (non-manifold) edges and connected pieces, largest first."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    open_edges = sum(1 for e in bm.edges if not e.is_manifold)
    seen, pieces = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        n, stack = 0, [v]
        while stack:
            x = stack.pop()
            if x.index in seen:
                continue
            seen.add(x.index)
            n += 1
            stack += [e.other_vert(x) for e in x.link_edges]
        pieces.append(n)
    bm.free()
    return {'open_edges': open_edges, 'pieces': sorted(pieces, reverse=True)}


def prepare(path, height=None, length=None, name='Body'):
    """import_mesh + weld + stand. Returns the object."""
    obj = import_mesh(path, name)
    weld(obj)
    stand(obj, height=height, length=length)
    return obj


# ---------------------------------------------------------------- looking at it

VIEWS = {  # where the camera sits, as a direction from the subject
    'side': Vector((1, 0, 0)),    # the creature's left side; nose on the left of the picture
    'front': Vector((0, -1, 0)),  # facing the nose
    'top': Vector((0, 0, 1)),     # from above, nose up the page
    'diag': Vector((0.62, -0.62, 0.48)),  # three quarters from the front left, from a little above
    'rear': Vector((0.62, 0.62, 0.48)),   # three quarters from behind on the left, from a little above
}


def look(path, view='side', size=800, marks=(), xray=False, armature=None):
    """Render an orthographic Workbench view of the scene to `path`.

    `marks` is a list of (point, colour) drawn as small spheres, for landmarks.
    `armature` (an object) is drawn in front of the mesh. `xray` shows the mesh
    see-through so bones inside it are visible.
    """
    scene = bpy.context.scene
    objs = [o for o in scene.objects if o.type == 'MESH' and o.visible_get()]
    # from the vertices: bound_box is stale after vertices are edited in place
    los, his = zip(*(bounds(o) for o in objs))
    lo = Vector((min(p.x for p in los), min(p.y for p in los), min(p.z for p in los)))
    hi = Vector((max(p.x for p in his), max(p.y for p in his), max(p.z for p in his)))
    centre, extent = (lo + hi) / 2, (hi - lo)
    d = VIEWS[view]
    added = []
    r = max(extent) * 0.012
    for p, colour in marks:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=12, ring_count=6)
        s = bpy.context.active_object
        m = bpy.data.materials.new('mark')
        m.diffuse_color = (*colour, 1)
        s.data.materials.append(m)
        s.show_in_front = True
        added.append(s)
    cam = bpy.data.objects.new('look', bpy.data.cameras.new('look'))
    scene.collection.objects.link(cam)
    added.append(cam)
    cam.data.type = 'ORTHO'
    w = {'side': max(extent.y, extent.z), 'front': max(extent.x, extent.z), 'top': max(extent.x, extent.y)}.get(view, max(extent))
    cam.data.ortho_scale = w * 1.15
    cam.location = centre + d * max(extent) * 3
    if view == 'top':
        cam.rotation_euler = (0, 0, 3.14159265)  # looking down, -Y (the nose) up the page
    else:
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL' if (marks or armature is not None) else 'SINGLE'
    scene.display.shading.show_xray = xray
    scene.display.shading.xray_alpha = 0.35
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.film_transparent = False
    if armature is not None:
        # renders do not draw bones: stand a thin stick in for each, drawn in front
        added += bone_sticks(armature, r * 0.6)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in added:
        bpy.data.objects.remove(o, do_unlink=True)
    return path


# ---------------------------------------------------------------- reading the shape

class Surface:
    """A mesh as a graph: positions and neighbours with edge lengths. Weld first."""

    def __init__(self, obj):
        self.obj = obj
        m = obj.matrix_world
        self.co = [m @ v.co for v in obj.data.vertices]
        self.no = [(m.to_3x3() @ v.normal).normalized() for v in obj.data.vertices]
        from mathutils.bvhtree import BVHTree
        self.bvh = BVHTree.FromPolygons(self.co, [tuple(p.vertices) for p in obj.data.polygons])
        self.zrange = (min(p.z for p in self.co), max(p.z for p in self.co))
        self.nbr = [[] for _ in self.co]
        for e in obj.data.edges:
            a, b = e.vertices
            d = (self.co[a] - self.co[b]).length
            self.nbr[a].append((b, d))
            self.nbr[b].append((a, d))

    def geodesic(self, sources, limit=float('inf')):
        """Distance along the surface from the nearest source vertex (Dijkstra)."""
        import heapq
        dist = [float('inf')] * len(self.co)
        heap = []
        for s in sources:
            dist[s] = 0.0
            heap.append((0.0, s))
        heapq.heapify(heap)
        while heap:
            d, v = heapq.heappop(heap)
            if d > dist[v] or d > limit:
                continue
            for w, l in self.nbr[v]:
                nd = d + l
                if nd < dist[w]:
                    dist[w] = nd
                    heapq.heappush(heap, (nd, w))
        return dist

    def lowest(self, where=lambda p: True):
        return min((i for i, p in enumerate(self.co) if where(p)), key=lambda i: self.co[i].z)

    def highest(self, where=lambda p: True):
        return max((i for i, p in enumerate(self.co) if where(p)), key=lambda i: self.co[i].z)

    def extreme(self, axis, sign, where=lambda p: True):
        key = lambda i: self.co[i][axis] * sign
        return max((i for i, p in enumerate(self.co) if where(p)), key=key)

    def limb(self, tip, step=None, stop_growth=1.8, max_len=None, min_band=1):
        """The centreline of the limb ending at vertex `tip`, from the tip inward.

        Vertices are banded by surface distance from the tip; each band is a ring round
        the limb, and its centroid is a point on the centreline. The limb ends where a
        band's spread jumps (it has reached the body). Returns a list of
        (centre, radius) from the tip, and the distance at which it stopped.
        """
        dist = self.geodesic([tip], limit=max_len or float('inf'))
        if step is None:
            # about two edge lengths
            step = 2 * sum(l for _, l in self.nbr[tip]) / max(1, len(self.nbr[tip]))
        bands = {}
        for i, d in enumerate(dist):
            if d == float('inf'):
                continue
            bands.setdefault(int(d / step), []).append(i)
        out, prev = [], None
        for k in sorted(bands):
            if len(bands[k]) < min_band:
                # a band of one or two vertices has no ring: its zero spread read as a narrowing
                # (a crane's beak taken for its head) and dragged the running spread down
                continue
            pts = [self.co[i] for i in bands[k]]
            c = sum(pts, Vector()) / len(pts)
            # the median, not the mean: fur cards and spikes (a fluffy tail) throw
            # the mean distance about and end the limb early
            r = sorted((p - c).length for p in pts)[len(pts) // 2]
            if prev is not None and k > 3 and r > prev * stop_growth:
                return out, k * step
            out.append((c, r))
            prev = r if prev is None else 0.7 * prev + 0.3 * r
        return out, None


def slice_loops(S, z, tris=None):
    """The closed outlines the mesh makes on the level plane at height z, longest first: dicts
    with the outline's length, centre (by length) and extent (x0, x1, y0, y1)."""
    if tris is None:
        S.obj.data.calc_loop_triangles()
        tris = [tuple(t.vertices) for t in S.obj.data.loop_triangles]
    co, up = S.co, {}

    def find(x):
        while up[x] != x:
            up[x] = up[up[x]]
            x = up[x]
        return x
    pt, segs = {}, []
    for t in tris:
        over = [co[i].z > z for i in t]
        if all(over) or not any(over):
            continue
        ends = []
        for k in range(3):
            i, j = t[k], t[(k + 1) % 3]
            if over[k] != over[(k + 1) % 3]:
                e = (min(i, j), max(i, j))
                if e not in pt:
                    a, b = co[e[0]], co[e[1]]
                    pt[e] = a.lerp(b, (z - a.z) / (b.z - a.z))
                    up[e] = e
                ends.append(e)
        if len(ends) == 2:
            up[find(ends[0])] = find(ends[1])
            segs.append(ends)
    groups = {}
    for a, b in segs:
        groups.setdefault(find(a), []).append((pt[a], pt[b]))
    out = []
    for g in groups.values():
        length = sum((b - a).length for a, b in g)
        if length <= 1e-9:
            continue
        c = sum(((a + b) / 2 * (b - a).length for a, b in g), Vector()) / length
        ps = [p for ab in g for p in ab]
        out.append({'z': z, 'length': length, 'c': c, 'x0': min(p.x for p in ps), 'x1': max(p.x for p in ps),
                    'y0': min(p.y for p in ps), 'y1': max(p.y for p in ps)})
    return sorted(out, key=lambda d: -d['length'])


def leg_slices(S, paw, top, levels=44, grow=1.6):
    """A leg from the sole up as level slices (slice_loops), following the outline that lies over
    the one below it until it joins the body: it crosses the middle or its outline grows by more
    than `grow` in one level. `paw` is any vertex of the foot, `top` how high to look.

    Surface.limb climbs a leg in rings from ONE claw tip, and on a wide foot with many toes the
    first rings run along that toe: the dragon's front "ball" landed in a side toe and its left
    wrist outside the leg, though the mesh is even to a centimetre, and its hind trace stopped at
    the ankle with the hock on the sole. A level slice sees the whole leg, whatever the toes do."""
    lo = S.zrange[0]
    S.obj.data.calc_loop_triangles()
    tris = [tuple(t.vertices) for t in S.obj.data.loop_triangles]
    p = S.co[paw] if isinstance(paw, int) else paw
    side = 1 if p.x > 0 else -1
    step = (top - lo) / levels
    out = []
    for i in range(1, levels + 1):
        found = slice_loops(S, lo + i * step, tris)
        if not out:
            # the foot: the longest outline near the paw, on its own side
            near = [d for d in found if d['c'].x * side > 0 and (Vector((d['c'].x, d['c'].y)) - Vector((p.x, p.y))).length < 0.35 * (top - lo)
                    and min(abs(d['x0']), abs(d['x1'])) > 0]
            if near:
                out.append(near[0])
            continue
        q = out[-1]

        def lap(d):
            return max(0.0, min(d['x1'], q['x1']) - max(d['x0'], q['x0'])) * max(0.0, min(d['y1'], q['y1']) - max(d['y0'], q['y0']))
        best = max(found, key=lap, default=None)
        if best is None or lap(best) <= 0:
            break
        # over the toes the outline may still join up (separate toes into one foot), so growth
        # counts only once the leg is above its foot
        if min(best['x0'] * side, best['x1'] * side) < 0 or (i > levels // 6 and best['length'] > grow * q['length']):
            break
        out.append(best)
    return out


def slice_landmarks(S, sl, front):
    """The joints of a clawed or pawed leg from its slices (leg_slices): the toe tip (the foot's
    foremost point), the ball (where the foot leaves the front of the leg, across the middle of the
    sole), the wrist or, behind, the hock (the hindmost bend), and the elbow (hindmost bend above
    the wrist) or stifle (foremost). A joint that shows as a bend lies a third of the way from the
    leg's middle to that edge. Returns {'toe', 'ball', 'low', 'mid'}."""
    depth = lambda d: d['y1'] - d['y0']
    zs = [d['z'] for d in sl]
    span = zs[-1] - zs[0]
    foot = max((d for d in sl if d['z'] < zs[0] + 0.25 * span), key=depth)
    above = [d for d in sl if d['z'] > foot['z']]
    # the leg above its foot: the first slice no longer than 0.7 of the sole
    ankle = next((d for d in above if depth(d) <= 0.7 * depth(foot)), above[len(above) // 6])
    x0, x1 = min(d['x0'] for d in sl if d['z'] <= ankle['z']), max(d['x1'] for d in sl if d['z'] <= ankle['z'])
    own = [p for p in S.co if x0 <= p.x <= x1 and foot['y0'] - 0.3 * depth(foot) <= p.y <= foot['y1'] and p.z < ankle['z']]
    front_y = min(p.y for p in own)
    ball = Vector(((x0 + x1) / 2, ankle['y0'] + 0.1 * depth(ankle), S.zrange[0] + 0.5 * (ankle['z'] - S.zrange[0])))
    # the toes point where the middle of the foot's front half lies, not at whichever claw is longest
    fx = [p.x for p in own if p.y < (ball.y + front_y) / 2]
    ahead = (min(fx) + max(fx)) / 2
    tip = Vector((ball.x + (ahead - ball.x) * (ball.y - front_y) / max(1e-6, 0.75 * (ball.y - front_y)), front_y, S.zrange[0] + 0.3 * (ankle['z'] - S.zrange[0])))
    legs = [d for d in above if d['z'] >= ankle['z']]

    def bend(ds, back):
        d = max(ds, key=lambda d: d['y1']) if back else min(ds, key=lambda d: d['y0'])
        edge = d['y1'] if back else d['y0']
        return Vector((d['c'].x, d['c'].y + 0.35 * (edge - d['c'].y), d['z']))
    zt = legs[-1]['z']
    at = lambda f: zs[0] + f * (zt - zs[0])
    if front:
        thin = min(depth(d) for d in legs if d['z'] < at(0.6))
        i = next(i for i, d in enumerate(legs) if depth(d) <= 1.25 * thin)
        a, w = legs[max(0, i - 1)], legs[i]
        f = (depth(a) - 1.25 * thin) / max(1e-9, depth(a) - depth(w)) if i else 1.0
        low = a['c'].lerp(w['c'], max(0.0, min(1.0, f)))
        mid = bend([d for d in legs if d['z'] > at(0.55)], True)
    else:
        low = bend([d for d in legs if d['z'] < at(0.75)], True)
        mid = bend([d for d in legs if d['z'] > at(0.75)], False)
    return {'toe': tip.copy(), 'ball': ball, 'low': low, 'mid': mid}


def along(points, t):
    """The point a fraction t of the way along a polyline, by length."""
    seg = [(points[i + 1] - points[i]).length for i in range(len(points) - 1)]
    total = sum(seg)
    want, run = t * total, 0.0
    for i, s in enumerate(seg):
        if run + s >= want:
            u = (want - run) / s if s else 0
            return points[i].lerp(points[i + 1], u)
        run += s
    return points[-1].copy()


def midline_profile(S, y, half=None, slab=None):
    """Bottom and top of the body on the centreline at y: a ray up from below and one
    down from above, at x = 0. (Sampling vertices in a thin slab found nothing on a big
    animal's coarse mesh.) None if the rays miss."""
    lo_z, hi_z = S.zrange
    up = S.bvh.ray_cast(Vector((0, y, lo_z - 1)), Vector((0, 0, 1)))
    down = S.bvh.ray_cast(Vector((0, y, hi_z + 1)), Vector((0, 0, -1)))
    if up[0] is None or down[0] is None:
        return None
    return (up[0].z, down[0].z)


def slab_centre(S, point, normal, thickness, radius):
    """Centroid of the vertices in a slab through `point` across `normal`, within
    `radius` of it: the middle of the body's cross-section there."""
    n = normal.normalized()
    pts = [p for p in S.co if abs((p - point).dot(n)) < thickness / 2 and (p - point).length < radius]
    return sum(pts, Vector()) / len(pts) if pts else point.copy()


def find_paws(S, lo, hi):
    """The lowest vertex of each foot, as {('front'|'hind', 'L'|'R'): index}.

    The vertices touching the ground, on each side of the centreline, bunch into a front
    group and a hind group along the body: split them at the widest gap. (Splitting at
    the middle of the bounding box put all four feet at the back of a rat, whose long
    tail moves the middle back to its hind legs.) A tail lying on the ground is on the
    centreline and is left out."""
    width = hi.x - lo.x
    out = {}
    for side, sx in (('L', 1), ('R', -1)):
        ground = [i for i, p in enumerate(S.co) if p.z < 0.04 * hi.z and p.x * sx > 0.12 * width / 2]
        if len(ground) < 2:
            ground = [i for i, p in enumerate(S.co) if p.z < 0.08 * hi.z and p.x * sx > 0.05 * width / 2]
        ys = sorted(S.co[i].y for i in ground)
        gap, cut = max((ys[k + 1] - ys[k], (ys[k + 1] + ys[k]) / 2) for k in range(len(ys) - 1))
        front = [i for i in ground if S.co[i].y < cut]
        hind = [i for i in ground if S.co[i].y >= cut]
        out['front', side] = min(front, key=lambda i: S.co[i].z)
        out['hind', side] = min(hind, key=lambda i: S.co[i].z)
    return out


def quadruped_landmarks(S):
    """Joint positions for a standing four-legged creature in the reference pose
    (legs straight under the body, nose to -Y, standing on z = 0).

    The free part of each leg, the ears, the tail and the muzzle are traced from their
    tips (Surface.limb). The joints hidden inside the body (shoulder, hip, the neck's
    root, the skull) come from the traced parts and canine-ish proportions.
    Returns a dict of named points, every one on the creature's own side (.L at x > 0).
    """
    lo = Vector((min(p.x for p in S.co), min(p.y for p in S.co), 0))
    hi = Vector((max(p.x for p in S.co), max(p.y for p in S.co), max(p.z for p in S.co)))
    L = hi.y - lo.y
    P = {}
    legs = {}
    paws = find_paws(S, lo, hi)
    for side, sx in (('L', 1), ('R', -1)):
        for end, sy in (('front', -1), ('hind', 1)):
            tip = paws[end, side]
            line, _ = S.limb(tip, max_len=0.8 * hi.z)
            legs[end, side] = [c for c, r in line]
            pts = legs[end, side]
            top = pts[-1]
            # the toe tip: the foremost ground-level vertex near this paw
            paw = pts[0]
            toe = S.co[S.extreme(1, -1, lambda p: (p - paw).length < 0.1 * hi.z and p.z < 0.04 * hi.z)]
            ball = next((c for c in pts if c.z > 0.035 * hi.z), pts[1])
            if end == 'front':
                wrist = next((c for c in pts if c.z > 0.3 * top.z), pts[2])
                P[f'toe_tip.F.{side}'] = toe
                P[f'paw.F.{side}'] = ball
                P[f'wrist.{side}'] = wrist
                P[f'elbow.{side}'] = top
            else:
                # the hock is the backmost point of the lower hind leg's centreline
                low = [c for c in pts if 0.12 * top.z < c.z < 0.8 * top.z] or pts
                hock = max(low, key=lambda c: c.y)
                P[f'toe_tip.H.{side}'] = toe
                P[f'paw.H.{side}'] = ball
                P[f'hock.{side}'] = hock
                P[f'stifle.{side}'] = top  # raised into the body below
    front_y = (P['elbow.L'].y + P['elbow.R'].y) / 2
    hind_y = (P['stifle.L'].y + P['stifle.R'].y) / 2
    # the back line: top and bottom of the body on the midline, between and over the legs
    def spine_at(y):
        tb = midline_profile(S, y)
        return Vector((0, y, tb[0] + 0.72 * (tb[1] - tb[0]))) if tb else None
    withers = midline_profile(S, front_y)
    croup = midline_profile(S, hind_y)
    W = withers[1]
    # A four-legged animal's legs start much higher than its outline suggests: the elbow
    # and stifle are inside the body, above where the leg leaves it, and the shoulder and
    # hip are up near the back (Tonio: tigers are athletes wearing sacks). Hinging at the
    # bottom of the sack makes the leg bend in the wrong place. So the elbow goes to the
    # bottom of the chest (the brisket) and the stifle to the belly line in front of the
    # thigh, both measured on the centreline, and the joints above them high up.
    brisket = midline_profile(S, front_y - 0.02 * L)[0]
    flank = midline_profile(S, hind_y - 0.12 * L)[0]
    for side, sx in (('L', 1), ('R', -1)):
        e0, s0 = P[f'elbow.{side}'], P[f'stifle.{side}']
        e = Vector((e0.x, e0.y, max(e0.z, brisket + 0.04 * W)))
        s = Vector((s0.x, s0.y - 0.04 * L, max(s0.z, flank + 0.06 * W)))
        P[f'elbow.{side}'], P[f'stifle.{side}'] = e, s
        # shoulder joint: in front of the elbow, over half way up to the withers;
        # the shoulder blade's top just under the withers, behind it
        P[f'shoulder.{side}'] = Vector((e.x * 0.9, e.y - 0.08 * L, e.z + 0.55 * (W - e.z)))
        P[f'scapula.{side}'] = Vector((e.x * 0.45, e.y + 0.05 * L, 0.94 * W))
        # hip joint: behind the stifle and up near the back
        P[f'hip.{side}'] = Vector((s.x * 0.8, s.y + 0.08 * L, s.z + 0.8 * (croup[1] - s.z)))
    P['pelvis'] = spine_at(hind_y)
    # the chest bone spans the ribcage behind the shoulders: started over the forelegs it is
    # short, buried between the shoulder blades, and bone heat gives it nothing to move
    P['chest'] = spine_at(front_y + 0.12 * L)
    # the tail: from the rearmost tip back to where it leaves the rump
    tail_tip = S.extreme(1, 1, lambda p: abs(p.x) < 0.25 * (hi.x - lo.x))
    tline, _ = S.limb(tail_tip, stop_growth=2.2, max_len=0.6 * L)
    tline = [c for c, r in tline]
    # a fluffy tail's rings never stop growing cleanly, so the trace runs on past the
    # root and down the back of the thigh. Cut it where it comes closest to the rump.
    rump = Vector((0, P['pelvis'].y + 0.12 * L, croup[1] * 0.95))
    if tline:
        k = min(range(len(tline)), key=lambda i: (tline[i] - rump).length)
        tline = tline[:k + 1]
    if len(tline) > 3:   # the trace runs tip to root; put it down the tail's middle
        tline = list(reversed(tube_centreline(S.co, list(reversed(tline)), 24, fix_root=False, normals=S.no)))
    P['tail_tip'] = tline[0] if tline else S.co[tail_tip]
    P['tail_base'] = tline[-1] if tline else rump
    P['_tail'] = tline
    # ears
    for side, sx in (('L', 1), ('R', -1)):
        tip = S.highest(lambda p: p.x * sx > 0.005 and p.y < front_y)
        eline, _ = S.limb(tip, max_len=0.3 * hi.z)
        P[f'ear_tip.{side}'] = S.co[tip]
        P[f'ear_base.{side}'] = eline[-1][0]
    # the head: nose tip, chin, skull joint
    nose = S.extreme(1, -1)
    P['nose'] = S.co[nose]
    ear_mid = (P['ear_base.L'] + P['ear_base.R']) / 2
    hl = ear_mid.y - P['nose'].y  # head length, nose to ears
    P['skull'] = Vector((0, ear_mid.y + 0.15 * hl, ear_mid.z - 0.45 * hl))
    chin = S.lowest(lambda p: abs(p.x) < 0.2 * hl and p.y < P['nose'].y + 0.45 * hl and p.z > P['nose'].z - 0.6 * hl)
    P['chin'] = S.co[chin]
    P['jaw_hinge'] = Vector((0, ear_mid.y - 0.1 * hl, P['chin'].z + 0.35 * (P['nose'].z - P['chin'].z)))
    # the neck's root, over the shoulders, and its middle
    P['neck_base'] = Vector((0, front_y - 0.04 * L, spine_at(front_y).z + 0.05 * W))
    # the straight midpoint: a slab centroid here is dragged down by a chest ruff
    P['neck_mid'] = (P['neck_base'] + P['skull']) / 2
    P['_legs'] = legs
    return symmetrise(P)


def even_legs(P, ref=None):
    """Give each pair of legs one set of bone lengths, each leg still standing on its own hoof
    (symmetry first; the contacts from the mesh). A leg traced on its own picked its joints by
    height, so a leg reaching back in a mesh made mid-stride got other lengths than its twin
    (the stag's shins 0.17 and 0.42 m, the giraffe's front cannons 0.50 and 0.35), and the two
    walked differently. Each leg keeps its paw and toe tip; its wrist or hock goes along its
    own line up from the paw, the pair's length away; its elbow or stifle is solved between the
    girdle (shoulder, hip: already mirrored) and that joint, bending the way its own does.
    The toe (paw to toe tip) gets the pair's length too, from the toe tip, and the toe's and the
    lower leg's sideways lean are the pair's average: the manticore's left forepaw splayed out
    25 degrees and its toes were 10 cm to the right's 15, so lifting the same paw raised one
    wrist 0.26 m and the other 0.45. `ref` names the side whose lengths are right for a kind
    ({'H': 'R'}: the hind leg whose hock was found); otherwise the pair's average. Returns the
    lengths used (girdle to middle joint, to lower joint, to paw, to toe tip). A leg the pair's
    lengths cannot reach keeps a bend (its lower joint brought up to 0.97 of the reach)."""
    import math
    chains = {'F': ('shoulder', 'elbow', 'wrist', 'paw.F', 'toe_tip.F'), 'H': ('hip', 'stifle', 'hock', 'paw.H', 'toe_tip.H')}
    used = {}

    def lean(kind, a, b):
        # each side's direction from a to b, its sideways part the pair's average
        d = {s: P[f'{b}.{s}'] - P[f'{a}.{s}'] for s in 'LR'}
        d = {s: v.normalized() if v.length > 1e-9 else Vector((0, 0, 1)) for s, v in d.items()}
        x = (d['L'].x - d['R'].x) / 2
        return {s: Vector((x if s == 'L' else -x, v.y, v.z)).normalized() for s, v in d.items()}
    for kind, names in chains.items():
        if not all(f'{n}.{s}' in P for n in names[:4] for s in 'LR'):
            continue
        toe = all(f'{names[4]}.{s}' in P for s in 'LR')
        n_seg = 4 if toe else 3
        seg = lambda s: [(P[f'{names[i + 1]}.{s}'] - P[f'{names[i]}.{s}']).length for i in range(n_seg)]
        sl, sr = seg('L'), seg('R')
        r = (ref or {}).get(kind)
        lens = sl if r == 'L' else sr if r == 'R' else [(x + y) / 2 for x, y in zip(sl, sr)]
        used[kind] = [round(v, 3) for v in lens]
        a, b, c = lens[:3]
        toe_dir = lean(kind, names[4], names[3]) if toe else None
        line_dir = lean(kind, names[3], names[2])
        for s in 'LR':
            girdle, mid, low, paw = (P[f'{n}.{s}'] for n in names[:4])
            if toe:
                # the toe tip is the contact: the paw goes back up the toe, the pair's length
                paw = P[f'{names[4]}.{s}'] + toe_dir[s] * lens[3]
                P[f'{names[3]}.{s}'] = paw
            low2 = paw + line_dir[s] * c
            d = low2 - girdle
            n = d.normalized()
            if d.length > 0.97 * (a + b):
                # out of reach (or nearly): the joint comes up the girdle's line to leave the
                # leg a bend. Built straight, the manticore's left foreleg gave the IK no way to
                # bend: it could not fold, and its wrist went 37 cm past every target in the swing
                low2 = girdle + n * 0.97 * (a + b)
                d = low2 - girdle
            cos_a = (a * a + d.length ** 2 - b * b) / (2 * a * d.length)
            sin_a = math.sqrt(max(0.0, 1 - cos_a * cos_a))
            h = mid - girdle
            p = h - n * h.dot(n)
            if p.length < 1e-3 * a:  # no bend to copy: the elbow back, the stifle forward
                h = Vector((0, 1 if kind == 'F' else -1, 0))
                p = h - n * h.dot(n)
            mid2 = girdle + n * (a * cos_a) + p.normalized() * (a * sin_a)
            P[f'{names[1]}.{s}'], P[f'{names[2]}.{s}'] = mid2, low2
    return used


def symmetrise(P):
    """Average each .L/.R pair and mirror it, and put unpaired points on x = 0. A trace
    up a leg drifts into the chest on one side and not the other; the mesh is
    near-symmetric, so the average is better than either."""
    out = dict(P)
    for k, v in P.items():
        if k.startswith('_') or not isinstance(v, Vector):
            continue
        if k.endswith('.L'):
            r = P.get(k[:-2] + '.R')
            if r is None:
                continue
            x = (abs(v.x) + abs(r.x)) / 2
            y, z = (v.y + r.y) / 2, (v.z + r.z) / 2
            out[k] = Vector((x, y, z))
            out[k[:-2] + '.R'] = Vector((-x, y, z))
        elif not k.endswith('.R'):
            out[k] = Vector((0, v.y, v.z))
    return out


# ---------------------------------------------------------------- building the skeleton

def resample(points, n):
    """n + 1 points evenly spaced along a polyline (for a chain of n bones)."""
    return [along(points, i / n) for i in range(n + 1)]


def tube_centreline(co, line, n, samples=24, iters=4, fix_root=True, normals=None):
    """n + 1 points down the middle of a tube (a tail), from a rough `line` root to tip:
    each sample moves to the mean of the mesh points `co` in a slab across the line there,
    the line is smoothed, the tip runs out to the tube's real end, and it is resampled
    evenly; the root stays put, or with fix_root=False moves onto the line run back as far
    as it was (a root traced on the rump's surface made the first bone cross the tail
    diagonally). A ring trace wobbles on a remeshed tail: resampled
    straight, it gave the cat a zigzag chain (65 degrees down, 29 up, 4 down, 43 up),
    whose first half could not bend. With `normals`, a slab keeps only points whose surface
    faces away from the line: near the root a slab across a hanging tail also cuts a thigh
    or the buttocks, whose surfaces face the tail and pulled the line 3 cm off the middle."""
    pts = resample(line, samples)
    total = sum((b - a).length for a, b in zip(pts, pts[1:]))
    step = total / samples
    pairs = [(v, q) for v, q in zip(co, normals if normals is not None else [None] * len(co))
             if any((v - c).length < 0.35 * total for c in pts[::2])]

    def slab(i, reach):
        d = ((pts[min(i + 1, samples)] - pts[max(i - 1, 0)])).normalized()
        out = []
        for v, q in pairs:
            w = v - pts[i]; t = w.dot(d)
            if abs(t) < 0.75 * step:
                radial = w - d * t; r = radial.length
                if r < reach and (q is None or q.dot(radial) > 0):
                    out.append((v, r))
        return out
    # the tube's radius, from the middle third, where nothing else is near
    rs = sorted(r for i in range(samples // 3, 2 * samples // 3 + 1) for _, r in slab(i, 0.25 * total))
    radius = 1.4 * rs[int(0.9 * (len(rs) - 1))] if rs else 0.1 * total
    root = pts[0]
    for _ in range(iters):
        new = [pts[0]]
        for i in range(1, samples + 1):
            got = [v for v, _ in slab(i, radius)]
            new.append(sum(got, Vector()) / len(got) if len(got) >= 6 else pts[i])
        if not fix_root:
            # the first sixth runs straight back along the centred line to the root's depth,
            # re-placed every pass (or the smoothing pulls the line up to a root on the
            # surface): a slab across a hanging tail near the root cuts the buttocks, which
            # pulled the shepherd's first bone forward, into the body
            k0 = max(2, samples // 6)
            back = (new[k0] - new[k0 + 3]).normalized()
            reach = max(k0 * step, (root - new[k0]).dot(back))
            for i in range(k0):
                new[i] = new[k0] + back * reach * (k0 - i) / k0
        for _ in range(2):
            new = [new[0]] + [0.25 * new[i - 1] + 0.5 * new[i] + 0.25 * new[i + 1] for i in range(1, samples)] + [new[-1]]
        pts = new
    # out to the tube's end: the furthest point within the radius of the line's last stretch
    d = (pts[-1] - pts[-3]).normalized()
    far = max((v.dot(d) for v, _ in pairs if ((v - pts[-1]) - d * (v - pts[-1]).dot(d)).length < radius
               and (v - pts[-1]).dot(d) > -step), default=pts[-1].dot(d))
    pts[-1] = pts[-1] + d * max(0.0, far - pts[-1].dot(d) - 0.15 * radius)
    return resample(pts, n)


def chain_centreline(co, line, n, iters=5):
    """n + 1 points down the middle of a tube between two FIXED ends (a neck: its root and the
    skull), from a rough `line`: each inner sample moves to the mean of the mesh points in a
    slab across the line there, then the line is smoothed; the ends never move. The tail fit
    (tube_centreline) runs its tip out to the tube's end, which on a neck would pull it
    through the head to the nose. A ring trace cut the corner of a crane's S-curved neck."""
    samples = max(12, 3 * n)
    pts = resample(line, samples)
    total = sum((b - a).length for a, b in zip(pts, pts[1:])) or 1e-6
    step = total / samples
    near = [v for v in co if min((v - c).length for c in pts[::3]) < 0.45 * total]

    def slab(i, reach):
        d = (pts[min(i + 1, samples)] - pts[max(i - 1, 0)]).normalized()
        out = []
        for v in near:
            w = v - pts[i]
            t = w.dot(d)
            if abs(t) < 0.75 * step:
                r = (w - d * t).length
                if r < reach:
                    out.append((v, r))
        return out
    rs = sorted(r for i in range(samples // 3, 2 * samples // 3 + 1) for _, r in slab(i, 0.3 * total))
    radius = 1.3 * rs[int(0.9 * (len(rs) - 1))] if rs else 0.1 * total
    for _ in range(iters):
        new = [pts[0]]
        for i in range(1, samples):
            got = [v for v, _ in slab(i, radius)]
            new.append(sum(got, Vector()) / len(got) if len(got) >= 6 else pts[i])
        new.append(pts[-1])
        for _ in range(2):
            new = [new[0]] + [0.25 * new[i - 1] + 0.5 * new[i] + 0.25 * new[i + 1] for i in range(1, samples)] + [new[-1]]
        pts = new
    return resample(pts, n)


def neck_bones(rig):
    """The neck chain's bones, root first: neck.1 … neck.N."""
    return sorted((b.name for b in rig.data.bones if b.name.startswith('neck.')), key=lambda n: int(n.split('.')[1]))


def spread_neck(rig):
    """A long neck bends along its length, not at two hinges. The clips were written for two
    neck bones; after a pose, the turn they gave neck.1 and neck.2 together is shared evenly
    down every neck bone (each takes the 1/N power of it), so a look or a reach curves the
    whole neck. Nothing happens with two neck bones or fewer."""
    from mathutils import Quaternion
    names = neck_bones(rig)
    if len(names) <= 2:
        return
    pb = rig.pose.bones
    q = pb['neck.1'].rotation_quaternion @ pb['neck.2'].rotation_quaternion
    axis, angle = q.to_axis_angle()
    part = Quaternion(axis, angle / len(names))
    for n in names:
        pb[n].rotation_mode = 'QUATERNION'
        pb[n].rotation_quaternion = part


QUADRUPED_CHAINS = """
root        -          (deform off) on the ground under the body, for moving it about
pelvis      root       from over the hips back to the tail's root
spine.1-3   pelvis     along the back, hips to withers
chest       spine.3    withers to the neck's root
neck.1-2    chest      to the skull
head        neck.2     skull to nose
jaw         head       hinge to chin
ear.S.1-2   head       base to tip
shoulder.S  chest      shoulder blade, top down to the shoulder joint
upper_arm.S shoulder.S shoulder joint to elbow
forearm.S   upper_arm  elbow to wrist
hand.S      forearm    wrist to the ball of the paw
finger.S    hand       ball to toe tip
thigh.S     pelvis     hip to stifle
shin.S      thigh      stifle to hock
foot.S      shin       hock to the ball of the paw
toe.S       foot       ball to toe tip
tail.1-N    pelvis     root to tip
"""


def build_quadruped(P, name='Rig', tail_bones=6):
    """An armature from quadruped_landmarks. Bone names follow the snow puppy (and
    Rigify's metarig): thigh/shin/foot/toe, upper_arm/forearm/hand/finger, .L/.R."""
    arm = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones

    def bone(n, head, tail, parent=None, connect=False, deform=True):
        b = eb.new(n)
        b.head, b.tail = head, tail
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect and (eb[parent].tail - b.head).length < 1e-6
        b.use_deform = deform
        return b

    L = P['nose'].y - P['tail_tip'].y
    bone('root', Vector((0, (P['chest'].y + P['pelvis'].y) / 2, 0)),
         Vector((0, (P['chest'].y + P['pelvis'].y) / 2 - 0.15 * abs(L), 0)), deform=False)
    bone('pelvis', P['pelvis'], P['tail_base'], 'root')
    back = [P['pelvis'].lerp(P['chest'], t) for t in (0, 1 / 3, 2 / 3, 1)]
    prev = 'pelvis'
    for i in range(3):
        bone(f'spine.{i + 1}', back[i], back[i + 1], prev if i else 'pelvis', connect=i > 0)
        prev = f'spine.{i + 1}'
    bone('chest', P['chest'], P['neck_base'], 'spine.3', connect=True)
    # a long neck (P['_neck_pts'], root to skull) gets as many bones as it has points less one;
    # otherwise the usual two
    npts = P.get('_neck_pts') or [P['neck_base'], P['neck_mid'], P['skull']]
    prev = 'chest'
    for i in range(len(npts) - 1):
        bone(f'neck.{i + 1}', npts[i], npts[i + 1], prev, connect=True)
        prev = f'neck.{i + 1}'
    bone('head', P['skull'], P['nose'], prev, connect=True)
    bone('jaw', P['jaw_hinge'], P['chin'], 'head')
    for s in 'LR':
        mid = P[f'ear_base.{s}'].lerp(P[f'ear_tip.{s}'], 0.5)
        bone(f'ear.{s}.1', P[f'ear_base.{s}'], mid, 'head')
        bone(f'ear.{s}.2', mid, P[f'ear_tip.{s}'], f'ear.{s}.1', connect=True)
        bone(f'shoulder.{s}', P[f'scapula.{s}'], P[f'shoulder.{s}'], 'chest')
        bone(f'upper_arm.{s}', P[f'shoulder.{s}'], P[f'elbow.{s}'], f'shoulder.{s}', connect=True)
        bone(f'forearm.{s}', P[f'elbow.{s}'], P[f'wrist.{s}'], f'upper_arm.{s}', connect=True)
        bone(f'hand.{s}', P[f'wrist.{s}'], P[f'paw.F.{s}'], f'forearm.{s}', connect=True)
        bone(f'finger.{s}', P[f'paw.F.{s}'], P[f'toe_tip.F.{s}'], f'hand.{s}', connect=True)
        bone(f'thigh.{s}', P[f'hip.{s}'], P[f'stifle.{s}'], 'pelvis')
        bone(f'shin.{s}', P[f'stifle.{s}'], P[f'hock.{s}'], f'thigh.{s}', connect=True)
        bone(f'foot.{s}', P[f'hock.{s}'], P[f'paw.H.{s}'], f'shin.{s}', connect=True)
        bone(f'toe.{s}', P[f'paw.H.{s}'], P[f'toe_tip.H.{s}'], f'foot.{s}', connect=True)
    tail = list(reversed(P['_tail'])) if P['_tail'] else [P['tail_base'], P['tail_tip']]
    tail = [P['tail_base']] + tail[1:] + [P['tail_tip']]
    pts = resample(tail, tail_bones)
    prev = 'pelvis'
    for i in range(tail_bones):
        bone(f'tail.{i + 1}', pts[i], pts[i + 1], prev, connect=i > 0)
        prev = f'tail.{i + 1}'
    # rolls: legs and ears bend about their local X with Z pointing forward (-Y); the
    # back, neck, head and tail with Z pointing up. One rule, so a clip mirrors cleanly.
    for b in eb:
        b.select = False
    def roll(names, kind):
        for b in eb:
            b.select = b.name in names
        bpy.ops.armature.calculate_roll(type=kind)
        for b in eb:
            b.select = False
    limb = [b.name for b in eb if any(b.name.startswith(p) for p in ('shoulder', 'upper_arm', 'forearm', 'hand', 'finger', 'thigh', 'shin', 'foot', 'toe', 'ear'))]
    axial = [b.name for b in eb if b.name not in limb]
    roll(limb, 'GLOBAL_NEG_Y')
    roll(axial, 'GLOBAL_POS_Z')
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def skin(obj, rig, max_influences=4):
    """Parent with automatic (bone heat) weights, then keep the strongest four per
    vertex, normalised: what glTF and most engines take. Needs a welded, closed mesh:
    heat cannot cross a seam, and an unwelded glTF import is all seams."""
    bpy.ops.object.mode_set(mode='OBJECT') if bpy.context.mode != 'OBJECT' else None
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=max_influences)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    return weight_report(obj)


FRONT_LEG = ('upper_arm', 'forearm', 'hand', 'finger')
HIND_LEG = ('thigh', 'shin', 'foot', 'toe')


def smooth_weights(obj, S=None, repeat=2, factor=0.5):
    """Blur every vertex group over the mesh's neighbours (`repeat` passes, each moving
    `factor` of the way to the neighbours' average). Done here rather than with
    vertex_group_smooth, which only runs in edit or weight-paint mode."""
    S = S or Surface(obj)
    names = {g.index: g.name for g in obj.vertex_groups}
    W = [{names[g.group]: g.weight for g in v.groups if g.weight > 0} for v in obj.data.vertices]
    for _ in range(repeat):
        new = []
        for i, w in enumerate(W):
            nb = S.nbr[i]
            if not nb:
                new.append(w)
                continue
            avg = {}
            for j, _d in nb:
                for k, x in W[j].items():
                    avg[k] = avg.get(k, 0.0) + x / len(nb)
            keys = set(w) | set(avg)
            new.append({k: (1 - factor) * w.get(k, 0.0) + factor * avg.get(k, 0.0) for k in keys})
        W = new
    vg = obj.vertex_groups
    for i, w in enumerate(W):
        for k, x in w.items():
            if x > 1e-5:
                vg[k].add([i], x, 'REPLACE')
            elif k in vg:
                vg[k].remove([i])


def armpit_blur(obj, rig, repeat=6, rings=2, max_influences=4):
    """Blur the weights where a foreleg meets the torso (armpit, brisket): the vertices
    holding both a foreleg bone (upper arm, its half, forearm) and a torso bone (chest,
    spine, neck, shoulder blades), grown by `rings`, `repeat` passes. Bone heat leaves a
    hard edge there, which tore into shards along the bottom of the dog's chest as the
    leg swung back. (A hard cut-off by distance from the leg was tried and tore worse: a
    Meshy cat's upper foreleg is one surface with its chest, so the skin there has to
    stretch, and only a wide blend stretches it smoothly.)"""
    S = Surface(obj)
    names = {g.index: g.name for g in obj.vertex_groups}
    FRONT = {f'{n}.{s}' for n in ('upper_arm', 'upper_arm_half', 'forearm') for s in 'LR'}
    TORSO = {'chest', 'spine.3', 'spine.2', 'neck.1', 'shoulder.L', 'shoulder.R'}
    W = [{names[g.group]: g.weight for g in v.groups if g.weight > 1e-4} for v in obj.data.vertices]
    region = {i for i, w in enumerate(W) if (set(w) & FRONT) and (set(w) & TORSO)}
    for _ in range(rings):
        region |= {j for i in list(region) for j, _d in S.nbr[i]}
    for _ in range(repeat):
        new = list(W)
        for i in region:
            nb = S.nbr[i]
            if not nb:
                continue
            avg = {}
            for j, _d in nb:
                for k, x in W[j].items():
                    avg[k] = avg.get(k, 0.0) + x / len(nb)
            new[i] = {k: 0.5 * W[i].get(k, 0.0) + 0.5 * avg.get(k, 0.0) for k in set(W[i]) | set(avg)}
        W = new
    vg = obj.vertex_groups
    for i in region:
        top = sorted(W[i].items(), key=lambda kv: -kv[1])[:max_influences]
        tot = sum(x for _, x in top) or 1.0
        for g in list(obj.data.vertices[i].groups):
            vg[names[g.group]].remove([i])
        for k, x in top:
            vg[k].add([i], x / tot, 'REPLACE')
    return len(region)


def body_islands(obj, S=None, bones=None, share=0.05, nbr=None):
    """Patches of skin held (more than `share`) by `bones` (the torso's) that are cut off from the
    torso's own skin by skin that is not: every patch but the largest, when it has a border at all
    (a separate piece of mesh has none, and is left alone). Lists of vertex indices."""
    bones = set(bones or TORSO)
    nbr = nbr or [[j for j, _d in row] for row in (S or Surface(obj)).nbr]
    names = {g.index: g.name for g in obj.vertex_groups}
    held = {v.index for v in obj.data.vertices if sum(g.weight for g in v.groups if names[g.group] in bones) > share}
    seen, parts = set(), []
    for i in held:
        if i in seen:
            continue
        seen.add(i)
        todo, part, border = [i], [], False
        while todo:
            j = todo.pop()
            part.append(j)
            for k in nbr[j]:
                if k not in held:
                    border = True
                elif k not in seen:
                    seen.add(k)
                    todo.append(k)
        parts.append((len(part), border, part))
    parts.sort(key=lambda t: -t[0])
    return [part for n, border, part in parts[1:] if border]


def torso_skin(obj, rig, shoulder=0.6, reach=1.7, fade=1.6, smooth_repeat=2, max_influences=4):
    """Give the torso's skin back to the spine. Bone heat hands a four-legged body's whole
    belly and the lower half of its sides to the leg bones (on the cat, every belly
    vertex followed a foreleg or a thigh), so a swinging leg drags the belly with it: a
    fold tears under the belly in a walk, a reaching foreleg stretches the whole side in
    a run, the belly melts in a crouch.

    A leg bone keeps a vertex in proportion to how close it is to that leg: within the
    leg's own radius of its bones (measured from the forearm or shin's skin, and `reach`
    times that round the thigh or upper arm, whose muscle is the haunch and shoulder) it
    keeps all, fading to none at 1.6 times that. So the haunch follows the thigh and the
    belly between the legs stays with the body. (Judging by height alone left a low,
    round belly with its legs.) The shoulder blades keep `shoulder` of their hold. What
    comes off goes to the torso bones the vertex already has, else the nearest one.
    Then a light smoothing, the top four, normalised."""
    S = Surface(obj)
    b = rig.data.bones
    groups = {g.index: g.name for g in obj.vertex_groups}

    def seg_dist(p, a, c):
        ab = c - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-12, ab.dot(ab))))
        return (a + ab * t - p).length

    # each leg's chain and radius
    legs = {}
    for side in 'LR':
        for kind, names in (('front', FRONT_LEG), ('hind', HIND_LEG)):
            chain = [f'{n}.{side}' for n in names]
            mid = chain[1]
            # a foreleg keeps its skin to the radius where the forearm leaves the body (the median
            # over its top third): over the whole bone, a tapering leg's median was its thin
            # cannon's, and the giraffe's thick upper forearm went to the chest, a band that stayed
            # behind as the elbow swung forward and pinched the leg at touchdown in the trot (Tonio:
            # right foreleg horribly distorted). The upper arm keeps `reach` times the whole bone's
            # median: `reach` times the top's gave the giraffe's lower chest to the upper arm, and
            # the belly behind the elbow tore 22 times its length. Not the hind legs: the top of a
            # shin is the stifle, under the flank, and the giraffe's belly ahead of its hind legs
            # went with them (four times the edges stretched past 3x in the walk)
            h0, t0 = b[mid].head_local, b[mid].tail_local
            ax = t0 - h0
            own = [S.co[v.index] for v in obj.data.vertices
                   if v.groups and groups[max(v.groups, key=lambda g: g.weight).group] == mid]
            ds = sorted(seg_dist(p, h0, t0) for p in own)
            dt = sorted(seg_dist(p, h0, t0) for p in own if (p - h0).dot(ax) / max(1e-12, ax.dot(ax)) < 1 / 3)
            r = ds[len(ds) // 2] if ds else 0.2 * b[mid].length
            r_top = max(r, dt[len(dt) // 2]) if dt and kind == 'front' else r
            for i, n in enumerate(chain):
                legs[n] = (chain, r * reach if i == 0 else r_top * 1.25)
    torso = [n_ for n_ in TORSO if n_ in obj.vertex_groups]
    vg = obj.vertex_groups
    moved = 0
    before = {}
    for v in obj.data.vertices:
        p = S.co[v.index]
        removed = 0.0
        was = {groups[g.group]: g.weight for g in v.groups if g.weight > 0}
        for g in list(v.groups):
            name = groups[g.group]
            if g.weight <= 0:
                continue
            if name.startswith('shoulder'):
                m = shoulder
            elif name in legs:
                chain, r = legs[name]
                d = min(seg_dist(p, b[n].head_local, b[n].tail_local) for n in chain)
                m = 1.0 if d <= r else 0.0 if d >= fade * r else 1 - smooth((d - r) / ((fade - 1) * r))
            else:
                continue
            if m < 1.0:
                removed += g.weight * (1 - m)
                g.weight *= m
        if removed > 1e-6:
            moved += 1
            before[v.index] = was
            have = [g for g in v.groups if groups[g.group] in torso and g.weight > 1e-4]
            total = sum(g.weight for g in have)
            if total > 1e-3:
                for g in have:
                    g.weight += removed * g.weight / total
            else:
                near = min(torso, key=lambda n_: seg_dist(p, b[n_].head_local, b[n_].tail_local))
                vg[near].add([v.index], removed, 'ADD')
    # skin given to the torso that the torso's own skin does not reach is no belly: an outer toe
    # spread wider than the leg is thick (the dragon's right hind one) went to the pelvis and was
    # left behind on the ground as the foot lifted
    back = 0
    for isle in body_islands(obj, S, TORSO):
        for i in isle:
            if i in before:
                for g in list(obj.data.vertices[i].groups):
                    g.weight = before[i].get(groups[g.group], 0.0)
                back += 1
    if back:
        print('TORSO skin: islands given back to the legs,', back, 'vertices')
    smooth_weights(obj, S, repeat=smooth_repeat)
    bpy.ops.object.mode_set(mode='OBJECT') if bpy.context.mode != 'OBJECT' else None
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=max_influences)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    rep = weight_report(obj)
    rep['moved'] = moved
    return rep


HELPERS = (('thigh', ('pelvis', 'spine.1', 'spine.2')), ('upper_arm', ('shoulder', 'chest', 'spine.3')))


def add_helpers(rig, obj, share=0.5):
    """Half-turn helper bones at the hips and shoulders. Folded hard (a stalk's crouch),
    linear blend skinning, which glTF and every engine use, collapses the skin across a
    hip or shoulder into a fin and a dent, however the weights are blended. A helper
    bone sits on the thigh or upper arm, child of its parent, and turns half as far (Copy
    Rotation, local, influence 0.5, baked like everything else); the skin shared between
    the limb and the body hands `share` of that sharing to it, so the joint bends through
    a real half-turn. Adds `thigh_half.L` and so on (four deforming bones)."""
    bpy.context.view_layer.objects.active = rig
    for o in bpy.context.selected_objects:
        o.select_set(False)
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    made = []
    for limb, _ in HELPERS:
        for side in 'LR':
            src = eb[f'{limb}.{side}']
            name = f'{limb}_half.{side}'
            if name in eb:
                continue
            h = eb.new(name)
            h.head, h.tail, h.roll = src.head.copy(), src.tail.copy(), src.roll
            h.parent = src.parent
            h.use_deform = True
            made.append((name, src.name))
    bpy.ops.object.mode_set(mode='OBJECT')
    for name, src in made:
        c = rig.pose.bones[name].constraints.new('COPY_ROTATION')
        c.target, c.subtarget = rig, src
        c.target_space = c.owner_space = 'LOCAL'
        c.influence = 0.5
    # weights: what the limb and the body share, partly to the helper
    vg = obj.vertex_groups
    names = {g.index: g.name for g in vg}
    for limb, body in HELPERS:
        for side in 'LR':
            lname, hname = f'{limb}.{side}', f'{limb}_half.{side}'
            if hname not in vg:
                vg.new(name=hname)
            names = {g.index: g.name for g in vg}
            bodies = set(body) | {f'{n}.{side}' for n in body if n == 'shoulder'}
            for v in obj.data.vertices:
                gs = {names[g.group]: g for g in v.groups}
                if lname not in gs:
                    continue
                a = gs[lname].weight
                bg = [g for n, g in gs.items() if n in bodies]
                b = sum(g.weight for g in bg)
                t = share * min(a, b)
                if t < 1e-4:
                    continue
                gs[lname].weight = a - t / 2
                for g in bg:
                    g.weight -= (t / 2) * g.weight / b
                vg[hname].add([v.index], t, 'ADD')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    return [n for n, _ in made]


def weight_report(obj):
    """Vertices with no weight, the most influences on one vertex, and per-group counts."""
    from collections import Counter
    unweighted, most, per = 0, 0, Counter()
    for v in obj.data.vertices:
        gs = [g for g in v.groups if g.weight > 1e-4]
        unweighted += not gs
        most = max(most, len(gs))
        for g in gs:
            per[obj.vertex_groups[g.group].name] += 1
    return {'unweighted': unweighted, 'max_influences': most, 'groups': dict(per)}


def bone_sticks(rig, radius):
    """A tapered stick per deforming bone, in the posed position, for renders. Left
    side red, right side blue, the middle yellow."""
    out = []
    mats = {}
    for k, c in (('L', (0.9, 0.15, 0.1)), ('R', (0.1, 0.3, 0.95)), ('M', (0.95, 0.8, 0.1))):
        m = bpy.data.materials.new('stick.' + k)
        m.diffuse_color = (*c, 1)
        mats[k] = m
    for pb in rig.pose.bones:
        if not pb.bone.use_deform:
            continue
        h = rig.matrix_world @ pb.head
        t = rig.matrix_world @ pb.tail
        d = t - h
        if d.length < 1e-6:
            continue
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=radius, radius2=radius * 0.3, depth=d.length,
                                        location=(h + t) / 2)
        o = bpy.context.active_object
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = d.to_track_quat('Z', 'Y')
        side = 'L' if '.L' in pb.name else 'R' if '.R' in pb.name else 'M'
        o.data.materials.append(mats[side])
        o.show_in_front = True
        out.append(o)
    return out


# ---------------------------------------------------------------- leg controls

QUADRUPED_LEGS = {
    # upper, middle (carries the IK), lower (tracks the paw), digit (tracks the toe), the
    # way the middle joint points (elbow back, stifle forward), how the paw folds in swing
    'FL': ('upper_arm.L', 'forearm.L', 'hand.L', 'finger.L', +1, +1),
    'FR': ('upper_arm.R', 'forearm.R', 'hand.R', 'finger.R', +1, +1),
    'HL': ('thigh.L', 'shin.L', 'foot.L', 'toe.L', -1, -1),
    'HR': ('thigh.R', 'shin.R', 'foot.R', 'toe.R', -1, -1),
}


def empty(name, location, size=0.03):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = size
    o.location = location
    bpy.context.scene.collection.objects.link(o)
    return o


def leg_controls(rig, legs=QUADRUPED_LEGS):
    """Three moving points drive each leg, like markers in motion capture: the joint at
    the bottom of the IK chain (wrist, hock), the ball of the paw and the toe tip. The
    middle bone reaches the joint by two-bone IK with a pole (elbow behind, stifle in
    front); the lower bone and the digit point at the paw and the toe. Any number of
    legs works the same way. Returns {leg: {joint, paw, toe, pole, rest positions}}."""
    controls = {}
    bones = rig.data.bones
    mw = rig.matrix_world
    for leg, (up, mid, low, dig, pole_dir, fold) in legs.items():
        joint = mw @ bones[mid].tail_local
        paw = mw @ bones[low].tail_local
        toe = mw @ bones[dig].tail_local
        knee = mw @ bones[mid].head_local
        size = (joint - knee).length
        c = {
            'joint': empty(f'{leg}.joint', joint, size * 0.3),
            'paw': empty(f'{leg}.paw', paw, size * 0.2),
            'toe': empty(f'{leg}.toe', toe, size * 0.2),
            'pole': empty(f'{leg}.pole', knee + Vector((0, pole_dir * 2.5 * size, 0)), size * 0.3),
            'rest': {'joint': joint.copy(), 'paw': paw.copy(), 'toe': toe.copy(), 'knee': knee.copy(),
                     'pole': knee + Vector((0, pole_dir * 2.5 * size, 0))},
            'bones': (up, mid, low, dig), 'fold': fold, 'length': (mw @ bones[up].head_local - paw).length,
        }
        pb = rig.pose.bones
        ik = pb[mid].constraints.new('IK')
        ik.target, ik.chain_count = c['joint'], 2
        ik.pole_target = c['pole']
        # a foot held level (level_feet; off until a pose asks): without it the foot takes its
        # sideways tilt from the shin, by DAMPED_TRACK, which only aims
        for n in (low, dig):
            c[f'level.{"low" if n == low else "dig"}'] = e = empty(f'{leg}.level.{n}', mw @ bones[n].head_local, size * 0.1)
            e.rotation_mode = 'QUATERNION'
            t = pb[n].constraints.new('COPY_ROTATION')
            t.name, t.target, t.influence = LEVEL, e, 0.0
        t = pb[low].constraints.new('DAMPED_TRACK')
        t.target, t.track_axis = c['paw'], 'TRACK_Y'
        t = pb[dig].constraints.new('DAMPED_TRACK')
        t.target, t.track_axis = c['toe'], 'TRACK_Y'
        controls[leg] = c
    fit_pole_angles(rig, controls)
    return controls


LEVEL = 'level'
LEVEL_FEET = True  # the gaits and the standing clips keep every foot flat from side to side (level_feet)


def level_feet(rig, controls, on=1.0, yaw=0.0):
    """Keep every foot flat from side to side whatever its leg does: the hand (foot) and digit bones
    take their rest orientation, pitched about the body's side axis by as much as their targets are,
    and no more. A foot otherwise inherits the shin's sideways lean: the legs come in under the body
    in a walk, and the dragon walked with its hind feet rolled 11 degrees onto their outer edges
    and its front feet 10 onto their inner ones (Tonio: the feet are rotated sideways). `on` fades
    it out (a body going over takes its feet with it), `yaw` is the way the body faces, in degrees.
    Call it once the targets are set; reset_pose turns it off again."""
    import math
    from mathutils import Matrix
    mw = rig.matrix_world
    facing = Matrix.Rotation(math.radians(yaw), 3, 'Z')
    for c in controls.values():
        for key, a, b, n in (('level.low', 'joint', 'paw', c['bones'][2]), ('level.dig', 'paw', 'toe', c['bones'][3])):
            if key not in c:
                continue
            r, d = c['rest'][b] - c['rest'][a], facing.transposed() @ (c[b].location - c[a].location)
            pitch = math.atan2(r.y * d.z - r.z * d.y, r.y * d.y + r.z * d.z)
            q = (facing @ Matrix.Rotation(pitch, 3, 'X') @ (mw @ rig.data.bones[n].matrix_local).to_3x3()).to_quaternion()
            c[key].rotation_quaternion = q
            rig.pose.bones[n].constraints[LEVEL].influence = on


def on_track(tr, *points):
    """A foot's targets (joint, paw, toe) moved in toward the middle so the paw stands at `tr` of its
    own distance from it. All three move by the same amount: scaled one by one, a foot whose toes
    point outward was turned in."""
    dx = points[1].x * (tr - 1)
    return tuple(p + Vector((dx, 0, 0)) for p in points)


def square_stance(controls, rig=None):
    """Stand each pair of legs square: their rest controls (joint, paw, toe, knee, pole), which
    every clip starts from and steps about, moved to the mirror average of the two. A mesh made
    mid-stride (the stag's hind hooves 35 cm apart fore and aft, the giraffe's 60) otherwise
    idled mid-stride and walked each foot about its own spot with its own slant, a leg posed
    reaching back still reaching back at every step (Tonio: the left leg extends like crazy, the
    right does not). With `rig`, each leg's pole angle is fitted again to the squared stance:
    fitted to the mesh's own pose, the manticore's left foreleg bent outward with its wrist
    folded under its paw while the right bent back (rig_audit GAIT: lift 0.24 against 0.44).
    Returns how far each left leg's controls moved, at most."""
    moved = {}
    for leg, c in controls.items():
        if len(leg) < 2 or leg[1] != 'L':
            continue
        twin = leg[0] + 'R' + leg[2:]
        if twin not in controls:
            continue
        a, b = c['rest'], controls[twin]['rest']
        for k in ('joint', 'paw', 'toe', 'knee', 'pole'):
            if k not in a or k not in b:
                continue
            m = Vector(((abs(a[k].x) + abs(b[k].x)) / 2, (a[k].y + b[k].y) / 2, (a[k].z + b[k].z) / 2))
            moved[leg] = round(max(moved.get(leg, 0.0), (a[k] - m).length), 3)
            a[k], b[k] = m, Vector((-m.x, m.y, m.z))
        for cc in (c, controls[twin]):
            for k in ('joint', 'paw', 'toe', 'pole'):
                if k in cc and k in cc['rest']:
                    cc[k].location = cc['rest'][k]
    if rig is not None:
        fit_pole_angles(rig, controls)
    return moved


SQUARE_CHAINS = {'F': ('upper_arm', 'forearm', 'hand', 'finger'), 'H': ('thigh', 'shin', 'foot', 'toe')}


def square_bind(rig, body, others=(), chains=SQUARE_CHAINS):
    """Give each pair of legs one mirrored rest pose, and the mesh with it. square_stance squares
    only where the clips put the feet; the skin stays bound where the mesh's legs stood. A mesh
    made mid-stride binds one leg swept back and its twin forward (the giraffe's right upper arm
    17 degrees further back than its left), so the same reach turns one leg much further from its
    bind than the other: the trot's reach forward pulled the giraffe's right forearm out of its
    chest into a stalk, with a tear behind the elbow (Tonio: right foreleg horribly distorted),
    while the left kept its shape.

    Every bone of each pair, from the girdle down, is turned by the least rotation to the pair's
    mirror-average direction (with one set of lengths a pair, rk.even_legs, the chains then
    mirror); the skinned `body` is set in that pose and the pose becomes the rest pose. `others`
    (levels of detail not skinned yet) are posed by a copy of the body's weights, taken off again
    after. Run it after the weights and before helpers and controls (it applies the pose with no
    constraints on the rig). Returns how far each bone turned, in degrees, the larger of a pair."""
    import math
    pb = rig.pose.bones
    b = rig.data.bones
    reset_pose(rig)
    bpy.context.view_layer.update()
    turned = {}
    # a foot stands flat in the mesh, and stays so: its bones turn from their own rest, not from
    # where the turned leg carried them (which tipped the dragon's feet 6 to 11 degrees)
    feet = {n for chain in chains.values() for n in chain[2:]}
    for kind, chain in chains.items():
        for base in chain:
            if not all(f'{base}.{s}' in b for s in 'LR'):
                continue
            dl = (b[f'{base}.L'].tail_local - b[f'{base}.L'].head_local).normalized()
            dr = (b[f'{base}.R'].tail_local - b[f'{base}.R'].head_local).normalized()
            avg = Vector(((dl.x - dr.x) / 2, (dl.y + dr.y) / 2, (dl.z + dr.z) / 2)).normalized()
            for s, want in (('L', avg), ('R', Vector((-avg.x, avg.y, avg.z)))):
                bpy.context.view_layer.update()
                p = pb[f'{base}.{s}']
                now = b[f'{base}.{s}'].matrix_local.to_3x3() if base in feet else p.matrix.to_3x3()
                cur = (now @ Vector((0, 1, 0))).normalized()
                q = cur.rotation_difference(want)
                M = (q.to_matrix() @ now).to_4x4()
                M.translation = p.head
                p.matrix = M
                turned[base] = round(max(turned.get(base, 0.0), math.degrees(cur.angle(want))), 1)
    bpy.context.view_layer.update()
    temp = []
    hidden = {o.name: o.hide_viewport for o in others}
    for o in others:
        o.hide_viewport = False
        if not any(m.type == 'ARMATURE' for m in o.modifiers):
            transfer_skin(body, o, rig)
            temp.append(o)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    for o in [body, *others]:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        n = len(o.data.vertices)
        if len(me.vertices) != n:
            ev.to_mesh_clear()
            raise RuntimeError(f'square_bind: {o.name} evaluates to {len(me.vertices)} vertices, not {n}')
        co = [0.0] * (3 * n)
        me.vertices.foreach_get('co', co)
        ev.to_mesh_clear()
        o.data.vertices.foreach_set('co', co)
        o.data.update()
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in temp:
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']:
            o.modifiers.remove(m)
        o.vertex_groups.clear()
        o.parent = None
    for o in others:
        o.hide_viewport = hidden[o.name]
    reset_pose(rig)
    bpy.context.view_layer.update()
    return turned


def find_controls(rig, legs=QUADRUPED_LEGS):
    """The controls leg_controls made, found again by name in a saved file."""
    o = bpy.data.objects
    mw = rig.matrix_world
    b = rig.data.bones
    C = {}
    for leg, (up, mid, low, dig, pole_dir, fold) in legs.items():
        knee = mw @ b[mid].head_local
        size = (mw @ b[mid].tail_local - knee).length
        C[leg] = {'joint': o[f'{leg}.joint'], 'paw': o[f'{leg}.paw'], 'toe': o[f'{leg}.toe'], 'pole': o[f'{leg}.pole'],
                  'rest': {'joint': mw @ b[mid].tail_local, 'paw': mw @ b[low].tail_local, 'toe': mw @ b[dig].tail_local,
                           'knee': knee, 'pole': knee + Vector((0, pole_dir * 2.5 * size, 0))},
                  'bones': (up, mid, low, dig), 'fold': fold, 'length': (mw @ b[up].head_local - mw @ b[low].tail_local).length}
    return C


def fit_pole_angles(rig, controls):
    """With every target at rest, the leg must stay in its rest pose. Try pole angles every
    15 degrees, then every degree about the best, and keep the one that moves the knee least
    (15-degree steps alone left the two legs of a pair bending in planes up to 15 degrees
    apart)."""
    import math
    for leg, c in controls.items():
        ik = rig.pose.bones[c['bones'][1]].constraints['IK']
        best = None
        for deg in list(range(-180, 180, 15)) + ['fine']:
            for d in ([deg] if deg != 'fine' else range(best[1] - 14, best[1] + 15)):
                ik.pole_angle = math.radians(d)
                bpy.context.view_layer.update()
                knee = rig.matrix_world @ rig.pose.bones[c['bones'][1]].head
                err = (knee - c['rest']['knee']).length
                if best is None or err < best[0]:
                    best = (err, d)
        ik.pole_angle = math.radians(best[1])
        c['pole_angle'] = best[1]
        c['pole_error'] = best[0]
    bpy.context.view_layer.update()


# ---------------------------------------------------------------- gaits

GAITS = {
    # fr: Froude number v^2 / (g * leg). duty: fraction of the cycle a foot is down. Keep
    # it low enough: a foot in the air covers a whole stride, at about body speed /
    # (1 - duty), so feet held down too long have to be snatched forward (Tonio: "they
    # keep their feet grounded too long, so when they step they have to move too fast").
    # Walk 0.65 had the forepaw peak at 6.3x body speed; 0.55, 4.9x. Tonio then: a walk's
    # paw is down half the time, keep its peak under 3x: duty 0.5 and a flat-topped swing
    # (swing_ramp, see swing_profile), little reach. swing_ramp: the share of the swing
    # the paw's speed takes to rise (and to fall); default 0.3. The paw's ball is what
    # reads, and it rides on the wrist: a big fold peaking early unfolds through the
    # swing's fast middle and adds half the body's speed, so the walk folds 65 degrees,
    # peaking mid-swing (the dog's paws then peak at 2.8-2.9x, the cat's forepaw 3.2x).
    # phases: when each foot touches down, as a fraction of the cycle (hind left first).
    # lift: swing height (fraction of leg). fold: degrees the paw folds in swing (front,
    # hind). roll: degrees the paw rolls up over its toes before lifting. (A foot leaves
    # and meets the ground moving exactly with it: see foot_state.)
    # vault: + the body rides highest over a planted leg (walk), - it sinks (trot, run).
    # surge: how far the body runs ahead and falls behind the steady rate (fraction of
    # stride), and how many times a cycle. girdle: roll and twist of hips and shoulders
    # (degrees). flex: the back's bend in a gallop. tail, head: degrees.
    'walk': dict(fr=0.25, duty=0.5, swing_ramp=0.15, phases={'HL': 0.0, 'FL': 0.25, 'HR': 0.5, 'FR': 0.75},
                 lift=(0.2, 0.14), fold=(65, 35), roll=25, vault=0.022,
                 fold_skew={'front': 1.1, 'hind': 0.9},
                 reach={'front': (0.02, 0.03), 'hind': (0.02, 0.02)},
                 surge=(0.02, 2), girdle=(6, 6), flex=0, scapula=12, tail=10, head=4, carriage=6, crouch=0.03, track=0.7, track_hind=0.6, sway=0.03,
                 cushion=0.03, head_follow=0.4, head_lag=0.1, ears=8, tail_lift=1.1,
                 front_keys=dict(retract=0.0, elbow_back=2, out=0.08, elbow=55, fold=40, digit=35, clear=0.02)),
    # sneak: stalking. Slow, short careful lifts (duty 0.6: at 0.8, three feet down most
    # of the time, each paw was snatched forward at 12x body speed), the
    # body crouched low on bent legs (`crouch`: fraction of leg length), the head low,
    # forward and steady, locked on something; the tail held low (`tail_down` degrees).
    'sneak': dict(fr=0.05, duty=0.55, swing_ramp=0.2, phases={'HL': 0.0, 'FL': 0.25, 'HR': 0.5, 'FR': 0.75},
                  lift=(0.1, 0.08), fold=(50, 25), roll=12, vault=0.004,
                  fold_skew={'front': 1.1, 'hind': 0.9},
                  reach={'front': (0.03, 0.1), 'hind': (0.04, 0.04)},
                  surge=(0.01, 2), girdle=(2, 4), flex=0, scapula=14, tail=2, head=0.5,
                  carriage=34, crouch=0.14, tail_down=18, track=0.9, track_hind=0.75, elbows_out=0.5, cushion=0.015, head_follow=0.85, head_lag=0.04, ears=1.5,
                  front_keys=dict(retract=0.0, elbow_back=2, out=0.06, elbow=45, fold=35, digit=25, clear=0.015)),
    # a cat stalks lower and flatter than a dog: belly near the ground, the shoulder blades
    # standing up above the back, the head level with them
    'sneak_cat': dict(fr=0.04, duty=0.55, swing_ramp=0.2, phases={'HL': 0.0, 'FL': 0.25, 'HR': 0.5, 'FR': 0.75},
                      lift=(0.12, 0.09), fold=(55, 25), roll=12, vault=0.003,
                      fold_skew={'front': 1.1, 'hind': 0.9},
                      reach={'front': (0.03, 0.12), 'hind': (0.04, 0.05)},
                      surge=(0.008, 2), girdle=(2.5, 4), flex=0, scapula=18, tail=2, head=0.3,
                      carriage=20, crouch=0.18, tail_down=10, track=0.9, track_hind=0.75, elbows_out=0.7, cushion=0.015, head_follow=0.9, head_lag=0.03, ears=1.5,
                      front_keys=dict(retract=0.0, elbow_back=2, out=0.06, elbow=45, fold=35, digit=25, clear=0.015)),
    # carriage: degrees the neck lowers (and reaches forward), the head kept level. A
    # trotting or galloping dog carries its head low and forward, level with its back
    # (Muybridge 706, 710); the show-stance head of a reference sheet is a standing pose.
    'trot': dict(fr=1.2, duty=0.4, swing_ramp=0.3, phases={'HL': 0.0, 'FR': 0.0, 'HR': 0.5, 'FL': 0.5},
                 lift=(0.18, 0.16), fold=(90, 45), roll=30, vault=-0.035,
                 fold_skew={'front': 0.65, 'hind': 1.0},
                 reach={'front': (0.12, 0.22), 'hind': (0.18, 0.12)},
                 surge=(0.025, 2), girdle=(3.5, 4), flex=2, scapula=16, tail=6, head=3, track=0.7, track_hind=0.6, crouch=0.05, sway=0.015,
                 carriage=30, cushion=0.04, head_follow=0.45, head_lag=0.09, ears=10, tail_lift=1.0, jaw=3,
                 front_keys=dict(retract=0.0, elbow_back=3, out=0.08, elbow=65, fold=55, digit=40, clear=0.025)),
    # the run is a rotary gallop with two flights: the hind legs launch the body into an
    # extended flight (back long, legs stretched), it lands on the forelegs, which throw
    # it into a gathered flight (back curved, hind legs swinging forward under the
    # chest), and it lands on the hind legs again. `flight` gives the hips' and chest's
    # heights (fraction of leg) and the back's curve (+1 curled, -1 stretched) as keys.
    'run': dict(fr=10.0, duty=0.2, swing_ramp=0.3, phases={'HL': 0.0, 'HR': 0.07, 'FL': 0.45, 'FR': 0.52},
                lift=(0.22, 0.2), fold=(100, 50), roll=35, vault=0,
                # (v17, from a licensed reference run: the back bends 94 degrees over the
                # stride, ours bent 48; neck 30, ours 11; ears 66, ours 2)
                surge=(0.06, 1), girdle=(1.5, 2), flex=40, scapula=30, tail=16, head=10, track=0.55, crouch=0.03,
                carriage=32, cushion=0.05, head_follow=0.8, head_lag=0.05, ears=18, ear_lag=0.1, jaw=7,
                # the foreleg folds tight at once and is carried folded, opening only in
                # the last few frames before it lands
                front_keys=dict(retract=0.4, retract_at=0.18, arm_hold=(0.68, 0.3), elbow=55, elbow_at=0.25, elbow_hold=(0.62, 0.6),
                                fold=75, digit=45, hold_at=0.55, open_at=0.88, clear=0.03),
                fold_skew={'front': 0.6, 'hind': 1.5},
                reach={'front': (0.2, 0.55), 'hind': (0.5, 0.4)},
                # (x1.6 from the first numbers: Tonio wanted more rise in the run, airborne
                # much of the time; duty 0.2 leaves it off the ground about 45% of the cycle)
                flight={
                    'hips': [(0, -0.024), (0.14, -0.064), (0.33, 0.032), (0.4, 0.112), (0.6, 0.096), (0.8, 0.056), (0.93, 0.008), (1, -0.024)],
                    'chest': [(0, 0.056), (0.15, 0.048), (0.33, 0.032), (0.46, -0.016), (0.62, -0.096), (0.8, 0.032), (0.9, 0.08), (1, 0.056)],
                    'curve': [(0, 0.7), (0.15, 0.1), (0.38, -1), (0.52, -0.6), (0.72, 0.3), (0.9, 1), (1, 0.7)],
                }),
}
G = 9.81
TEMPO = 1.2  # every clip 20% slower than the physical numbers
# TAIL CARRIAGE: degrees the first tail bone is lifted in every clip that stands (a dog
# whose model hangs its tail can carry it further out; negative droops it); the clips that
# lay the tail on the floor are left alone. TAIL CURVE: degrees each later tail bone bends
# up from the one before, so the tail is carried in a curve: a cat modelled with its tail
# straight out (a T-pose) read as a rod; the reference carries it in a J, down from the
# rump and back toward level. Set per creature, before baking (env RIGKIT_TAIL_CARRIAGE,
# RIGKIT_TAIL_CURVE).
TAIL_CARRIAGE = float(__import__('os').environ.get('RIGKIT_TAIL_CARRIAGE', 0))
TAIL_CURVE = float(__import__('os').environ.get('RIGKIT_TAIL_CURVE', 0))
# TAIL SPREAD: how many bones the carriage is shared over, tapering (3 gives 3:2:1). On one
# bone a big droop is a hinge where the tail meets the rump: the cat's 45 degrees read as
# "a rigid joint" (env RIGKIT_TAIL_SPREAD).
TAIL_SPREAD = max(1, int(__import__('os').environ.get('RIGKIT_TAIL_SPREAD', 1)))


def tail_lifts(rig):
    """Degrees to lift each tail bone after every frame's pose, from TAIL_CARRIAGE and TAIL_CURVE."""
    names = sorted((b.name for b in rig.data.bones if b.name.startswith('tail.')), key=lambda n: int(n.split('.')[1]))
    share = [TAIL_SPREAD - k for k in range(TAIL_SPREAD)]
    share = [x / sum(share) for x in share]
    lifts = {n: (TAIL_CARRIAGE * share[k] if k < TAIL_SPREAD else 0) + (TAIL_CURVE if k else 0)
             for k, n in enumerate(names)}
    return {n: d for n, d in lifts.items() if d}
CARRIAGE_SKIP = {'sit', 'sleep', 'lie_down', 'get_up', 'die'}
# TAIL ROOT: how much of a tail's sway its root bone takes, against the tip's 1. The clips
# give the root 0.3 (a dog's tail whips from the middle); a cat swings its tail from the root,
# and at 0.3 its first half read as stiff. Changing it keeps the mean, so the tail swings as
# far in all. Unset leaves every clip as it was (env RIGKIT_TAIL_ROOT).
TAIL_ROOT = float(__import__('os').environ['RIGKIT_TAIL_ROOT']) if __import__('os').environ.get('RIGKIT_TAIL_ROOT') else None


def tail_share(f, root):
    """The share of a tail's sway at `f` (0 at the root, 1 at the tip) for a clip whose
    root takes `root`; TAIL_ROOT, if set, moves it toward the root at the same mean."""
    share = root + (1 - root) * f
    if TAIL_ROOT is None:
        return share
    return (root + (1 - root) / 2) * (TAIL_ROOT + (1 - TAIL_ROOT) * f) / (TAIL_ROOT + (1 - TAIL_ROOT) / 2)


def gait_timing(kind, leg_length, fps=30):
    """Speed (m/s), stride (m), cycle (s) and frames for a gait, from leg length.

    Animals of different size move alike at the same Froude number (Alexander), and
    relative stride length is about 2.3 * Fr^0.3. So a rat's walk and a horse's walk
    come out of the same numbers. The cycle is rounded to whole frames."""
    g = GAITS[kind]
    v = (g['fr'] * G * leg_length) ** 0.5
    stride = 2.3 * g['fr'] ** 0.3 * leg_length
    # TEMPO slows every cycle (the stride stays, so the speed drops with it): the
    # physical numbers read a little hurried (Tonio: try 20% slower)
    # (the floor of 8 frames comes first and the slowing after it: the other way round, a
    # small animal's run, already at the floor, did not slow at all)
    frames = round(max(8, stride / v * fps) * TEMPO)
    cycle = frames / fps
    return {'speed': stride / cycle, 'stride': stride, 'cycle': cycle, 'frames': frames}


def smooth(u):
    return u * u * u * (u * (u * 6 - 15) + 10)


def warp(u, peak):
    """Time warp for a sin² bump that peaks at `peak` instead of the middle:
    u + k·u·(1 - u), monotonic for |k| < 1. Its slope is finite everywhere. A power
    (u ** skew) has an infinite second derivative at u = 0, which was a 20-50 g spike
    in the paw at every lift-off: the snap."""
    k = max(-0.95, min(0.95, (0.5 - peak) / max(1e-6, peak * (1 - peak))))
    return u + k * u * (1 - u)


def swing_profile(u, r):
    """The share of a swing's ground covered by u (0..1): the speed rises over the first
    `r`, holds, and falls over the last `r` (sin² ramps, so the speed has no corner),
    still at both ends. The peak is 1 / (1 - r) of the mean: a bell (r = 0.5) peaks at
    2x, a smoothstep at 1.5x, r = 0.25 at 1.33x. A swing with a flat top keeps the paw
    moving instead of easing it the whole way (Tonio: under 3x body speed in a walk)."""
    import math
    r = max(1e-3, min(0.5, r))
    A = 1 / (1 - r)

    def rise(x):  # the integral of sin²(pi s / 2r) from 0 to x
        return x / 2 - r / (2 * math.pi) * math.sin(math.pi * x / r)
    if u <= r:
        return A * rise(u)
    if u >= 1 - r:
        return 1 - A * rise(1 - u)
    return A * (r / 2 + (u - r))


def hermite(p0, p1, m0, m1, u):
    u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1


def rot_x(v, deg):
    import math
    a = math.radians(deg)
    return Vector((v.x, v.y * math.cos(a) - v.z * math.sin(a), v.y * math.sin(a) + v.z * math.cos(a)))


def key_curve(keys, s, d0=None, d1=None):
    """A smooth curve through key values ((s, v) pairs, s from 0 to 1), the way an
    animator's curves run between key poses: cubic Hermite pieces, each key's slope the
    harmonic mean of its neighbours' (Fritsch-Butland: a key that is a peak is held
    there, flat, and nothing swings past a key), and at the ends the slopes given (a
    leg's, as the stance hands it over), held to three times the first or last piece's
    own slope."""
    ss = [k[0] for k in keys]
    vs = [k[1] for k in keys]
    n = len(keys)
    sec = [(vs[i + 1] - vs[i]) / max(1e-9, ss[i + 1] - ss[i]) for i in range(n - 1)]
    m = [0.0] * n
    for i in range(1, n - 1):
        a, b = sec[i - 1], sec[i]
        m[i] = 0.0 if a * b <= 0 else 2 * a * b / (a + b)

    def held(d, ref):
        if d is None:
            return ref
        lim = 3 * max(abs(ref), 1e-3)
        return max(-lim, min(lim, d))
    m[0] = held(d0, sec[0])
    m[-1] = held(d1, sec[-1])
    i = next((k for k in range(n - 1) if s <= ss[k + 1]), n - 2)
    h = max(1e-9, ss[i + 1] - ss[i])
    u = max(0.0, min(1.0, (s - ss[i]) / h))
    return hermite(vs[i], vs[i + 1], m[i] * h, m[i + 1] * h, u)


def side_angle(a, b):
    """The segment a to b in the side view: degrees from straight down, + with its tip
    forward (the creature faces -Y)."""
    import math
    return math.degrees(math.atan2(-(b.y - a.y), -(b.z - a.z)))


def side_step(p, length, deg, x):
    """The point `length` from p along a side-view angle (see side_angle), at x."""
    import math
    a = math.radians(deg)
    return Vector((x, p.y - length * math.sin(a), p.z - length * math.cos(a)))


def world_rotation(pb, axis, deg, add=False):
    """Set (or with add, compose) a pose bone's rotation of `deg` about a world axis,
    through its rest orientation, which is right for the modest turns clips use."""
    import math
    from mathutils import Quaternion
    pb.rotation_mode = 'QUATERNION'
    a = (pb.bone.matrix_local.inverted().to_3x3() @ Vector(axis)).normalized()
    q = Quaternion(a, math.radians(deg))
    pb.rotation_quaternion = (pb.rotation_quaternion @ q) if add else q


def local_rotation(pb, axis, deg, add=True):
    """Turn a pose bone about one of its own axes. Bending a chain sideways is a turn
    about each bone's local Z (its up, with the rolls rk.build_* gives): about the
    world's vertical it is a twist along any bone that points upward, like a neck."""
    import math
    from mathutils import Quaternion
    pb.rotation_mode = 'QUATERNION'
    q = Quaternion(Vector(axis), math.radians(deg))
    pb.rotation_quaternion = (pb.rotation_quaternion @ q) if add else q


def world_offset(pb, offset):
    pb.location = pb.bone.matrix_local.inverted().to_3x3() @ Vector(offset)


def reset_pose(rig):
    for pb in rig.pose.bones:
        lv = pb.constraints.get(LEVEL)
        if lv is not None and lv.influence:
            lv.influence = 0.0
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)


def keys(t, points):
    """A smooth curve through (time, value) keys, eased between them. Make the last key's
    value equal the first's and the loop closes."""
    if t <= points[0][0]:
        return points[0][1]
    for (t0, v0), (t1, v1) in zip(points, points[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0)) if t1 > t0 else v1
    return points[-1][1]


def loop(t, points):
    """A looping curve through (time, value) keys that flows through them (periodic
    Catmull-Rom): the last key repeats the first. `keys` eases to a stop at every key,
    which is right for a look that holds and wrong for a body in motion: the gallop's
    hips and back stopped eight times a stride."""
    pts = points[:-1] if abs(points[-1][0] - points[0][0] - 1) < 1e-9 else points
    n = len(pts)
    t = t % 1.0
    for i in range(n):
        t0 = pts[i][0]
        t1 = pts[(i + 1) % n][0] + (1 if i + 1 == n else 0)
        if t0 <= t < t1 or (i == n - 1 and t < pts[0][0]):
            tt = t + (1 if t < t0 else 0)
            tm = pts[i - 1][0] - (1 if i == 0 else 0)
            t2 = pts[(i + 2) % n][0] + (1 if i + 2 >= n else 0)
            p_m, p0, p1, p2 = pts[i - 1][1], pts[i][1], pts[(i + 1) % n][1], pts[(i + 2) % n][1]
            u = (tt - t0) / (t1 - t0)
            # tangents scaled to the uneven key spacing
            m0 = (p1 - p_m) / (t1 - tm) * (t1 - t0)
            m1 = (p2 - p0) / (t2 - t0) * (t1 - t0)
            return hermite(p0, p1, m0, m1, u)
    return pts[0][1]


def foot_state(c, g, phi, sweep, cycle_speed, front, centre=0.0):
    """Where a leg's three points are at phase phi (0 = touch-down), in the body's frame.

    Down: the paw stays put on the ground (so in the body's frame it slides back) and,
    near the end, rolls up over its toes. Up: the joint follows a curve that leaves the
    ground moving exactly as it was moving on it, swings forward, reaches a little and
    draws back to land at the ground's speed; the paw folds under and opens again.

    Every curve is continuous in position AND speed through both contacts: a speed that
    jumps reads as a snap, however smooth the path looks in a still. `centre` moves the
    stance forward or back of the paw's rest spot (see stance_centre). Returns
    (joint, paw, toe, dy) where dy is the joint's slide from the stance's centre
    (+ = back)."""
    import math
    r = c['rest']
    L = c['length']
    duty = g['duty']
    fold = g['fold'][0 if front else 1] * c['fold']
    roll_max = g['roll']
    push = 0.22  # the last part of stance, rolling over the toes
    S = cycle_speed
    # the roll over the toes eases in (no jolt as it starts) and is still turning when the
    # foot leaves the ground; the swing takes that turn on, so the paw flows from push-off
    # into the fold instead of stopping between them. The rate is set in the swing's time
    # (1.5 x the roll per swing: it carries on about 10% past the roll, then settles): set
    # in the stance's, a gallop's push-off (17 ms) flung the paw through 150 degrees.
    k = 1 - duty  # phase per unit of swing
    w_phi = math.radians(1.5 * roll_max / k)  # radians per unit of phase at lift-off
    spin = min(3.0, math.degrees(w_phi) * push * duty / max(1e-6, roll_max))
    def roll_at(u):
        w = (u - (1 - push)) / push
        return roll_max * (spin - 3) * w ** 4 + roll_max * (4 - spin) * w ** 3 if w > 0 else 0.0
    if phi < duty:
        u = phi / duty
        dy = centre - sweep / 2 + sweep * u
        toe = r['toe'] + Vector((0, dy, 0))
        roll = roll_at(u)
        paw = toe + rot_x(r['paw'] - r['toe'], roll)
        joint = toe + rot_x(r['joint'] - r['toe'], roll)
        # the cushion: as the foot takes the weight the wrist or hock gives a little and
        # comes back up, so a landing settles instead of stopping dead
        cush = 0.3
        if u < cush:
            joint = joint + Vector((0, 0.3 * g.get('cushion', 0.0) * L * math.sin(math.pi * u / cush) ** 2,
                                    -g.get('cushion', 0.0) * L * math.sin(math.pi * u / cush) ** 2))
        # the slide is measured at the joint in both phases: measured at the toe here and
        # at the joint in the swing, it jumped by the toe roll's offset at every lift-off,
        # and the hips, shoulders and head, which turn with it, jerked
        return joint, paw, toe, joint.y - r['joint'].y - centre
    u = (phi - duty) / (1 - duty)
    toe0 = r['toe'] + Vector((0, centre + sweep / 2, 0))
    off = rot_x(r['joint'] - r['toe'], roll_max)
    j0 = toe0 + off
    j1 = r['joint'] + Vector((0, centre - sweep / 2, 0))
    # speeds at lift-off, per unit of swing: the slide back, plus the roll turning the
    # joint about the toe (perpendicular to the toe-to-joint line)
    w_phi = math.radians(roll_max * spin / (push * duty))  # radians per unit of phase
    perp = Vector((0, -off.z, off.y))
    mz0 = k * w_phi * perp.z
    # it leaves and lands moving with the ground (no skid, no stop): in the body's frame
    # the ground slides back at k*S per unit of swing, and the paw's own travel over the
    # ground (D, a stride) follows swing_profile, flat-topped; the roll's turn at
    # lift-off rides on top and dies away (u(1-u)^2: slope 1 at 0, nothing at 1)
    D = j1.y - j0.y - k * S
    y = j0.y + k * S * u + D * swing_profile(u, g.get('swing_ramp', 0.3)) + k * w_phi * perp.y * u * (1 - u) ** 2
    # reach: a leg first sweeps on back as it leaves the ground (a gallop's hind legs
    # stretch out behind), then reaches forward past where it will land and draws back
    # onto it (forelegs stretched out ahead; hind legs swung under the chest). sin² bumps,
    # which start and end with no slope (a sine's slope at its ends landed the foot moving)
    early, late = g.get('reach', {}).get('front' if front else 'hind', (0.0, 0.0))
    y += 2.6 * L * 0.58 * (early * math.sin(math.pi * warp(u, 0.35)) ** 2 - late * math.sin(math.pi * warp(u, 0.65)) ** 2)
    lift = g['lift'][0 if front else 1] if isinstance(g['lift'], tuple) else g['lift']
    z = hermite(j0.z, j1.z, mz0, 0.0, u) + lift * L * math.sin(math.pi * warp(u, 0.44)) ** 2
    joint = Vector((j0.x, y, z))
    # the paw angle: carries on turning as it was at push-off and settles flat for the
    # landing (a Hermite from the roll), plus the fold, peaking where fold_skew puts it
    skew = g.get('fold_skew', {}).get('front' if front else 'hind', 1.0)
    beta = hermite(roll_max, 0.0, math.degrees(w_phi) * k, 0.0, u) + fold * math.sin(math.pi * warp(u, 0.5 ** (1 / skew))) ** 2
    paw = joint + rot_x(r['paw'] - r['joint'], beta)
    toe = paw + rot_x(r['toe'] - r['paw'], beta + 0.25 * fold * math.sin(math.pi * u) ** 2)
    return joint, paw, toe, y - r['joint'].y - centre


def pair_centre(rig, controls, leg, sweep, drop):
    """stance_centre for a leg with a twin (FL and FR, HL and HR), worked out from the pair's
    middle: both legs are centred on the same spot fore and aft (each as a shift from its own
    rest spot). A mesh made mid-stride (the stag's hind hooves 35 cm apart, the giraffe's 60)
    otherwise walked each foot about its own rest spot, the stride baked into every step, and
    the leg already reaching back had its stance pushed further back as out of reach (Tonio:
    the left leg extends like crazy, the right does not)."""
    twin = leg[0] + {'L': 'R', 'R': 'L'}.get(leg[1], leg[1]) + leg[2:]
    c = controls[leg]
    if twin == leg or twin not in controls:
        return stance_centre(rig, c, sweep, drop)
    pair = (c, controls[twin])
    mid = sum(x['rest']['joint'].y for x in pair) / 2
    # each leg's centre in absolute terms, judged from the middle, then the two averaged
    at = [x['rest']['joint'].y + stance_centre(rig, x, sweep, drop, offset=mid - x['rest']['joint'].y) for x in pair]
    return sum(at) / 2 - c['rest']['joint'].y


def stance_centre(rig, c, sweep, drop, reach=0.9, offset=0.0):
    """Where along the ground a leg's stance should be centred, as a shift from the
    paw's rest spot (+ = back), judged from `offset` along from it (pair_centre: the middle
    of the leg's pair). A rest pose is a show stance: a cat's hind paws stand
    under its belly, a German Shepherd's forelegs are nearly straight, so a stance
    centred on the rest spot asked the leg to land further ahead than it reaches, and
    the paw hovered as it came down. Left alone where the whole stance is in reach;
    otherwise moved the least that fits, and when it cannot fit, centred with the excess
    pushed back, where the heel lifts to take it (soft_reach). `drop` is how far the
    body is lowered in the gait."""
    b = rig.data.bones
    up, mid = c['bones'][:2]
    Lc = b[up].length + b[mid].length
    hip = rig.matrix_world @ b[up].head_local
    L = c['length']
    ok = [i / 100 * L for i in range(-150, 151)
          if (c['rest']['joint'] + Vector((0, offset + i / 100 * L, drop)) - hip).length <= reach * Lc]
    if not ok:
        return offset
    lo, hi = min(ok), max(ok)
    if hi - lo >= sweep:
        return offset + max(lo + sweep / 2, min(hi - sweep / 2, 0.0))
    return offset + (lo + hi) / 2 + 0.3 * (sweep - (hi - lo))


FRONT_DEBUG = {}
_BOUNDS_PASS = False


def front_bounds(rig, controls, kind, timing):
    """Where each shoulder joint is at its foreleg's lift-off and touch-down (and just
    before and after, for the speeds): the swing's end poses are the stance's at those
    moments, measured from where the shoulder was then. Measured from where it is now,
    they drifted as the shoulder rode up and forward through the swing (14 degrees at
    the upper arm), and the keys between them drifted with them."""
    global _BOUNDS_PASS
    g = GAITS[kind]
    key = (kind, timing['frames'], round(timing['stride'], 6))
    if all(key in c.get('front_H', {}) for leg, c in controls.items() if leg[0] == 'F'):
        return
    duty = g['duty']
    eps = 0.01 * duty
    marks = {'lift': duty - 1e-6, 'lift_b': duty - eps, 'contact': 0.0, 'contact_b': eps}
    _BOUNDS_PASS = True
    try:
        found = {}
        for leg in controls:
            if leg[0] != 'F':
                continue
            for name, ph in marks.items():
                pose_gait(rig, controls, kind, (g['phases'][leg] + ph) % 1.0, timing)
                bpy.context.view_layer.update()
                found.setdefault(leg, {})[name] = rig.matrix_world @ rig.pose.bones[controls[leg]['bones'][0]].head
        for leg, h in found.items():
            controls[leg].setdefault('front_H', {})[key] = h
    finally:
        _BOUNDS_PASS = False
    return key


def front_angles(H, J, P, T, l1, l2):
    """A foreleg's side-view angles (upper arm, forearm, hand, finger; see side_angle)
    for its targets: two-bone IK in the plane, the elbow behind the line from the
    shoulder to the wrist."""
    import math
    dy, dz = J.y - H.y, J.z - H.z
    d = max(1e-6, math.hypot(dy, dz))
    line = math.degrees(math.atan2(-dy, -dz))
    ca = max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))
    th = line - math.degrees(math.acos(ca))
    E = side_step(H, l1, th, H.x)
    return th, side_angle(E, J), side_angle(J, P), side_angle(P, T)


def front_swing(rig, controls, g, legs, sweep, S, centres, key):
    """The forelegs' swing from KEY POSES in joint angles, not a path for the paw.

    A path for the wrist, solved by IK every frame, moves the leg as one piece: the
    forearm rose forward with the paw still folded under it (a dressage horse's
    passage) and every joint opened together just before landing, a kick (Tonio: "the
    way the dog's paw snaps back as it steps looks more like a horse doing dressage
    than a dog"). A foreleg folds from the top down and opens from the top down, each
    joint a little behind the one above it, so the paw comes last both ways:
    lift-off, the elbow goes back and up (the shoulder closes) while the forearm hangs
    and the paw curls back; then the upper arm swings forward, the forearm follows past
    where it will land and draws back, and the paw opens last, just before it lands.

    So the swing is keyed as an animator would key it: the shoulder, elbow, wrist and
    toes each get a few key angles (g['front_keys']: retract, elbow, fold, digit) and a
    smooth curve between them (key_curve), starting and ending at the stance's own
    pose and speed, so the leg leaves and lands moving as it was. The angles are turned
    back into the three targets (forward kinematics), so the same IK reproduces them,
    and the paw is lifted only where it would brush the ground."""
    p = g['front_keys']
    bpy.context.view_layer.update()
    pb = rig.pose.bones
    b = rig.data.bones
    mw = rig.matrix_world
    duty = g['duty']
    k = 1 - duty
    tr = g.get('track', 1.0)
    for leg, c in controls.items():
        if leg[0] != 'F' or legs[leg]['phi'] < duty:
            continue
        s = (legs[leg]['phi'] - duty) / k
        up, mid, low, dig = c['bones']
        H = mw @ pb[up].head
        r = c['rest']
        lh = (r['paw'] - r['joint']).length
        lf = (r['toe'] - r['paw']).length

        def state(ph):
            j, pw, to, _ = foot_state(c, g, ph % 1.0, sweep, S, True, centres[leg])
            return on_track(tr, j, pw, to)
        J = legs[leg]['joint']
        # the chain's lengths in the side view: the wrist sits a little in or out of the
        # shoulder, shared along the chain
        L1, L2 = b[up].length * mw.to_scale()[0], b[mid].length * mw.to_scale()[0]
        dx = J.x - H.x
        l1 = (L1 * L1 - (dx * L1 / (L1 + L2)) ** 2) ** 0.5
        l2 = (L2 * L2 - (dx * L2 / (L1 + L2)) ** 2) ** 0.5

        Hb = c['front_H'][key]

        def joints(pts, at):
            th, tf, tm, tt = front_angles(at, *pts, l1, l2)
            return th, tf - th, tm - tf, tt - tm  # upper arm; elbow, wrist, toes
        eps = 0.01 * duty
        A0, A0b = joints(state(duty - 1e-6), Hb['lift']), joints(state(duty - eps), Hb['lift_b'])
        A1, A1b = joints(state(0.0), Hb['contact']), joints(state(eps), Hb['contact_b'])
        d0 = [(a - b_) / eps * k for a, b_ in zip(A0, A0b)]  # per unit of swing
        d1 = [(b_ - a) / eps * k for a, b_ in zip(A1, A1b)]
        (h0, e0, w0, t0), (h1, e1, w1, t1) = A0, A1
        ra = p.get('retract_at', 0.3)
        F, D = p['fold'], p['digit']
        hk = [(0, h0), (ra, h0 - p['retract'] * (h1 - h0))]
        # arm_hold (s, share): the upper arm stays back, having covered only `share` of its
        # swing by s, and comes through with the leg as it opens. Swung forward while the
        # leg was still folded tight, a gallop's forearm pointed up and lifted the paw to
        # the chin (47 cm; the reference's stays under 18).
        if p.get('arm_hold'):
            hs, hf = p['arm_hold']
            hk.append((hs, h0 + hf * (h1 - h0)))
        h = key_curve(hk + [(1, h1)], s, d0[0], d1[0])
        # elbow_back: the most the upper arm swings back past where it was at lift-off,
        # in degrees. Swung further back (retract), the upper arm rose past level and
        # lifted the elbow into the chest: the dog's 15 cm, to the shoulder's height,
        # the cat's over its shoulder (Tonio: the elbow in the dog's chest, a cavity in
        # the cat's)
        if p.get('elbow_back') is not None:
            back = 1 if h0 > h1 else -1  # which way is back, from lift-off to landing
            if (h - h0) * back > p['elbow_back']:
                h = h0 + back * p['elbow_back']
        # hold_at: when the paw is folded deepest; open_at: when it is nearly open. A walk
        # opens from 0.6 to 0.88 of the swing; a gallop carries the leg folded tight and
        # opens it in the last few frames (a licensed reference run: elbow 145-158 degrees
        # for two thirds of the swing, the leg straight one frame before landing).
        # elbow_hold: (s, share) the elbow kept folded (`share` of `elbow`) until s. Held
        # too tight, a gallop's forearm pointed above level and the paw rode up in front
        # of the chest; the reference's forearm never rises past level.
        ho, op = p.get('hold_at', 0.6), p.get('open_at', 0.88)
        ek = [(0, e0), (p.get('elbow_at', 0.4), max(e0, e1) + p['elbow'])]
        if p.get('elbow_hold'):
            es, ef = p['elbow_hold'] if isinstance(p['elbow_hold'], tuple) else (p['elbow_hold'], 0.85)
            ek.append((es, max(e0, e1) + ef * p['elbow']))
        e = key_curve(ek + [(1, e1)], s, d0[1], d1[1])
        w = key_curve([(0, w0), (0.2, w1 - 0.7 * F), (ho, w1 - F), (op, w1 - 0.1 * F), (1, w1)], s, d0[2], d1[2])
        t = key_curve([(0, t0), (0.2, t1 - 0.8 * D), (ho, t1 - D), (op - 0.03, t1 - 0.15 * D), (1, t1)], s, d0[3], d1[3])
        E = side_step(H, l1, h, H.x + dx * L1 / (L1 + L2))
        J2 = side_step(E, l2, h + e, J.x)
        P2 = side_step(J2, lh, h + e + w, legs[leg]['paw'].x)
        T2 = side_step(P2, lf, h + e + w + t, legs[leg]['toe'].x)
        # clear the ground: the paw rises just enough, most in mid-swing
        import math
        ground = min(v.z for v in state(0.0)[1:])
        need = ground + p.get('clear', 0.02) * c['length'] * math.sin(math.pi * s) - min(P2.z, T2.z)
        if need > 0:
            lift = Vector((0, 0, need))
            J2, P2, T2 = J2 + lift, P2 + lift, T2 + lift
        # out: elbows out as it swings: the elbow's guide, the wrist and the paw move out
        # by `out` of the leg's length at mid-swing, so the leg passes beside the chest
        # instead of folding inside the walk's narrow track
        so = p.get('out', 0.0)
        if so:
            sgn = 1 if leg[1] == 'L' else -1
            o = sgn * so * c['length'] * math.sin(math.pi * s) ** 0.8
            J2, P2, T2 = J2 + Vector((0.7 * o, 0, 0)), P2 + Vector((o, 0, 0)), T2 + Vector((o, 0, 0))
            if 'pole' in c:
                c['pole'].location = c['pole'].location + Vector((o, 0, 0))
        legs[leg]['joint'], legs[leg]['paw'], legs[leg]['toe'] = J2, P2, T2
        c['joint'].location, c['paw'].location, c['toe'].location = J2, P2, T2
        FRONT_DEBUG[leg] = dict(s=s, h=h, e=e, w=w, t=t, A0=A0, A1=A1, H=H.copy(), E=E, l=(l1, l2, L1, L2), need=need)


def chest_height(g, t):
    """The chest's height over a gait cycle (fraction of leg length), without posing:
    the gallop's keys, else the forelegs' carry."""
    import math
    if 'flight' in g:
        return loop(t, g['flight']['chest'])
    h = 0.0
    for leg in ('FL', 'FR'):
        phi = (t - g['phases'][leg]) % 1.0
        h += math.sin(math.pi * phi / g['duty']) ** 2 if phi < g['duty'] else 0.0
    return g['vault'] * (h - 0.6)


_BOUNCE = {}


def bounce(g, t):
    """The chest's vertical acceleration over the cycle, scaled to -1..1 (+ = pushed up,
    as the forefeet land). Ears and other loose parts are thrown by it, a beat late."""
    key = id(g)
    if key not in _BOUNCE:
        n = 48
        hs = [chest_height(g, i / n) for i in range(n)]
        acc = [hs[(i + 1) % n] - 2 * hs[i] + hs[i - 1] for i in range(n)]
        # smooth it once round: a key's corner is not a throw
        acc = [(acc[i - 1] + 2 * acc[i] + acc[(i + 1) % n]) / 4 for i in range(n)]
        top = max(1e-9, max(abs(a) for a in acc))
        _BOUNCE[key] = [a / top for a in acc]
    acc = _BOUNCE[key]
    n = len(acc)
    x = (t % 1.0) * n
    i = int(x) % n
    f = x - int(x)
    return acc[i] * (1 - f) + acc[(i + 1) % n] * f


def pose_gait(rig, controls, kind, t, timing):
    """Pose the rig at time t (0..1 of the cycle) of a gait.

    The clip is made in place: the engine carries the creature forward at the gait's
    speed. Planted feet stay put on the ground, and the body moves the way a body does
    over them: it runs a little ahead of the steady rate and falls a little behind,
    rides up and down over the legs, and the hips and shoulders roll and twist with the
    legs that carry them. That breathing about the steady rate is what keeps it from
    looking mechanical."""
    import math
    g = GAITS[kind]
    if g.get('front_keys') and not _BOUNDS_PASS:
        front_bounds(rig, controls, kind, timing)
    reset_pose(rig)
    poles_rest(controls)
    # crouched, the elbows go out to the sides (and the shoulder blades up), not back into
    # the belly: the knee guides move out by `elbows_out` of the leg
    if g.get('elbows_out'):
        Lg = sum(c['length'] for c in controls.values()) / len(controls)
        for leg, c in controls.items():
            if leg[0] == 'F' and 'pole' in c:
                c['pole'].location = c['pole'].location + Vector(((1 if leg[1] == 'L' else -1) * g['elbows_out'] * Lg, 0, 0))
    pb = rig.pose.bones
    S = timing['stride']
    sweep = S * g['duty']
    legs = {}
    L = sum(c['length'] for c in controls.values()) / len(controls)
    centres = {}
    for leg, c in controls.items():
        key = (kind, round(sweep, 6))
        cache = c.setdefault('centres', {})
        if key not in cache:
            cache[key] = pair_centre(rig, controls, leg, sweep, g.get('crouch', 0.0) * L)
        centres[leg] = cache[key]
    for leg, c in controls.items():
        front = leg[0] == 'F'
        phi = (t - g['phases'][leg]) % 1.0
        joint, paw, toe, dy = foot_state(c, g, phi, sweep, S, front, centres[leg])
        # the feet land nearer the centreline than the hips and shoulders are wide, the hind
        # feet most (a show stance stands them square; walking, they come in), and at speed
        # nearly under it (Muybridge 710, rear views)
        tr = g.get('track_hind' if not front else 'track', g.get('track', 1.0))
        joint, paw, toe = on_track(tr, joint, paw, toe)
        down = phi < g['duty']
        # how much this leg is carrying: rises and falls over its stance
        carry = math.sin(math.pi * phi / g['duty']) ** 2 if down else 0.0
        # how planted the foot counts for soft_reach: down, and eased across each contact
        us = (phi - g['duty']) / (1 - g['duty'])
        plant = 1.0 if down else (1 - smooth(min(1.0, us / 0.2)) if us < 0.5 else smooth(max(0.0, (us - 0.8) / 0.2)))
        legs[leg] = {'joint': joint, 'paw': paw, 'toe': toe, 'dy': dy, 'carry': carry, 'plant': plant, 'phi': phi}
    # the body: surge about the steady rate, height over the legs, roll and twist
    amp, times = g['surge']
    surge = amp * S * math.sin(2 * math.pi * times * t)
    L = sum(c['length'] for c in controls.values()) / len(controls)
    if 'flight' in g:
        hip_h = loop(t, g['flight']['hips']) * L
        chest_h = loop(t, g['flight']['chest']) * L
        curve = loop(t, g['flight']['curve'])
    else:
        hip_h = g['vault'] * L * (legs['HL']['carry'] + legs['HR']['carry'] - 0.6)
        chest_h = g['vault'] * L * (legs['FL']['carry'] + legs['FR']['carry'] - 0.6)
        curve = math.sin(2 * math.pi * t) if g['flex'] else 0.0
    rollA, yawA = g['girdle']
    hip_roll = rollA * (legs['HR']['carry'] - legs['HL']['carry'])
    chest_roll = rollA * (legs['FR']['carry'] - legs['FL']['carry'])
    hip_yaw = yawA * (legs['HL']['dy'] - legs['HR']['dy']) / max(sweep, 1e-6)
    chest_yaw = yawA * (legs['FL']['dy'] - legs['FR']['dy']) / max(sweep, 1e-6)
    crouch = g.get('crouch', 0.0) * L
    hip_h -= crouch
    chest_h -= crouch
    # the feet are planted in the frame the engine carries at a steady speed; only the
    # body surges ahead of it and falls behind
    for leg, c in controls.items():
        c['joint'].location = legs[leg]['joint']
        c['paw'].location = legs[leg]['paw']
        c['toe'].location = legs[leg]['toe']
    # the weight shifts over the legs carrying it: the hips toward a loaded hind leg, the
    # shoulders toward a loaded foreleg (Muybridge 704, rear views). Walking on four square
    # legs with the body held on the centreline read as a table walking.
    sw = g.get('sway', 0.0) * L
    hip_sway = sw * (legs['HL']['carry'] - legs['HR']['carry'])
    chest_sway = sw * (legs['FL']['carry'] - legs['FR']['carry'])
    world_offset(pb['pelvis'], (hip_sway, -surge, hip_h))
    world_rotation(pb['pelvis'], (0, 1, 0), hip_roll)
    world_rotation(pb['pelvis'], (0, 0, 1), hip_yaw, add=True)
    # the back carries the difference between the hips and the shoulders
    span = max(1e-6, (rig.data.bones['chest'].head_local - rig.data.bones['pelvis'].head_local).length)
    pitch = math.degrees(math.atan2(chest_h - hip_h, span))
    back = ['spine.1', 'spine.2', 'spine.3', 'chest']
    # curling bows the back up in the middle with both ends level: the first bone turns
    # up by a, the rest turn down by 2a/3 each, so the segments point +a, +a/3, -a/3, -a
    # and their rises cancel. (Turning only the first half up and the second half down
    # raised the whole front: the dog reared.) The neck takes the chest's tilt back out.
    # Stretching is the reverse but shallower: a long back, barely hollow, not a hammock.
    bow = curve if curve > 0 else 0.45 * curve
    a = g['flex'] * bow
    turns = (a, -2 * a / 3, -2 * a / 3, -2 * a / 3)
    for i, n in enumerate(back):
        w = 1 / len(back)
        world_rotation(pb[n], (0, 0, 1), (chest_yaw - hip_yaw + math.degrees(math.atan2(chest_sway - hip_sway, span))) * w)
        world_rotation(pb[n], (0, 1, 0), (chest_roll - hip_roll) * w, add=True)
        # nose up is a negative turn about +X here
        world_rotation(pb[n], (1, 0, 0), -pitch * w - turns[i], add=True)
    # the pelvis tucks under as the back curls; it is the parent of everything, so the
    # first bone of the back takes the tuck back out again, or the whole front rears up
    tuck = 0.6 * a
    world_rotation(pb['pelvis'], (1, 0, 0), -tuck, add=True)
    world_rotation(pb['spine.1'], (1, 0, 0), tuck, add=True)
    # the head is carried by the body, not stabilised like a turret: it swings with the
    # shoulders a beat behind, rolls a little with them, and nods as the forefeet take
    # the weight. In a run it reaches forward and down as the back stretches and lifts
    # as it curls.
    # The head is carried by the spine and neck, which pull it off line; the animal turns
    # it back only partly and a beat late (`head_follow` of the motion, `head_lag` of the
    # cycle behind). A mammal lets its head drift and its eyes take up the rest; correcting
    # at once made a "gyrostabilized turret". A stalker locks on (high follow, short lag),
    # and so does a gallop (Muybridge 710), but even they lag a little. (Birds are the
    # other extreme: the head held still in space, caught up in quick jerks.)
    follow, lag = g.get('head_follow', 0.45), g.get('head_lag', 0.1)
    late = (t - lag) % 1.0
    ls = {}
    for leg, c in controls.items():
        phi_l = (late - g['phases'][leg]) % 1.0
        ls[leg] = (foot_state(c, g, phi_l, sweep, S, leg[0] == 'F', centres[leg])[3],
                   math.sin(math.pi * phi_l / g['duty']) ** 2 if phi_l < g['duty'] else 0.0)
    yaw_late = yawA * (ls['FL'][0] - ls['FR'][0]) / max(sweep, 1e-6)
    roll_late = rollA * (ls['FR'][1] - ls['FL'][1])
    if 'flight' in g:
        pitch_late = math.degrees(math.atan2(loop(late, g['flight']['chest']) * L - loop(late, g['flight']['hips']) * L, span))
        c_late = loop(late, g['flight']['curve'])
        a_late = g['flex'] * (c_late if c_late > 0 else 0.45 * c_late)
    else:
        pitch_late = math.degrees(math.atan2(g['vault'] * L * (ls['FL'][1] + ls['FR'][1] - ls['HL'][1] - ls['HR'][1]), span))
        a_late = 0.0
    world_rotation(pb['neck.1'], (0, 0, 1), -follow * yaw_late)
    world_rotation(pb['neck.1'], (0, 1, 0), -follow * roll_late, add=True)
    fore = ls['FL'][1] + ls['FR'][1]  # the weight landing on the forefeet, felt a beat late
    if 'flight' not in g:
        nod = g['head'] * (fore - 0.6)
    else:
        # at a gallop the neck reaches on as the back stretches and lifts as it curls
        nod = -g['head'] * curve
    world_rotation(pb['neck.1'], (1, 0, 0), follow * pitch_late + 0.6 * nod - a_late * 0.8 * follow, add=True)
    world_rotation(pb['neck.2'], (1, 0, 0), 0.4 * nod)
    world_rotation(pb['head'], (1, 0, 0), -0.2 * nod)
    # carriage: the neck lowers and reaches forward with speed; the head is turned back up
    # by as much, so it stays level (nose down is a positive turn about +X here)
    carry_deg = g.get('carriage', 0)
    world_rotation(pb['neck.1'], (1, 0, 0), 0.6 * carry_deg, add=True)
    world_rotation(pb['neck.2'], (1, 0, 0), 0.4 * carry_deg, add=True)
    world_rotation(pb['head'], (1, 0, 0), -0.85 * carry_deg, add=True)
    # the ears are thrown by the body's bounce, a beat late: back (tips toward the tail) as
    # the forefeet land and push the head up, forward as it falls, and the tips a beat
    # after the bases, so a wave runs up the ear (a licensed reference: the ears swing
    # 66 degrees in its run, tips two frames behind; ours had swung 2)
    ears, elag = g.get('ears', 0.6 * g['head']), g.get('ear_lag', 0.12)
    for side in 'LR':
        e = f'ear.{side}.1'
        if e in pb:
            world_rotation(pb[e], (1, 0, 0), -ears * bounce(g, t - elag))
        e2 = f'ear.{side}.2'
        if e2 in pb:
            world_rotation(pb[e2], (1, 0, 0), -0.7 * ears * bounce(g, t - 2 * elag), add=True)
    # panting at speed: the jaw hangs a little open, opening more as the forefeet land
    if g.get('jaw') and 'jaw' in pb:
        world_rotation(pb['jaw'], (1, 0, 0), g['jaw'] * (0.6 + 0.4 * bounce(g, t - 0.05)), add=True)
    # shoulder blades swing with the forelegs
    for side in 'LR':
        dy = legs[f'F{side}']['dy']
        world_rotation(pb[f'shoulder.{side}'], (1, 0, 0), g['scapula'] * max(-1, min(1, 2 * dy / max(sweep, 1e-6))))
    # the tail follows the hips, later the further out
    tails = [b.name for b in rig.data.bones if b.name.startswith('tail.')]
    for k, n in enumerate(tails):
        f = k / max(1, len(tails) - 1)
        lag = 0.07 * (k + 1)
        sway = g['tail'] * tail_share(f, 0.3) * math.sin(2 * math.pi * (t - g['phases']['HL'] - lag))
        # up and down with the body's rise and fall, later down the tail, so a wave runs
        # out to the tip (the reference's tip rose and fell 25 cm in a walk; ours 3 cm)
        lift = g.get('tail_lift', 0.5) * g['tail'] * tail_share(f, 0.3) * math.sin(2 * math.pi * (times * t - lag))
        if 'flight' in g:
            # a galloping tail rides on the pelvis and trails it: it hangs down as the back
            # gathers and the pelvis tucks under, and swings up as the back stretches,
            # a beat behind the back and later down the tail, so it whips (the reference
            # run: the root from 72 degrees down to 52 up). Lifting it as the back
            # gathered cancelled the pelvis's own tuck: ours had barely moved (9 degrees).
            sway *= 0.2
            lag = 0.12 + 0.05 * k
            lift = -g['tail'] * (1.6 if k == 0 else 0.7) * loop((t - lag) % 1.0, g['flight']['curve'])
        world_rotation(pb[n], (0, 0, 1), sway - (hip_yaw * 0.8 if k == 0 else 0))
        world_rotation(pb[n], (1, 0, 0), lift + (g.get('tail_down', 0) if k == 0 else 0), add=True)
    if g.get('front_keys') and not _BOUNDS_PASS:
        front_swing(rig, controls, g, legs, sweep, S, centres, (kind, timing['frames'], round(timing['stride'], 6)))
    soft_reach(rig, controls, planted={leg: v['plant'] for leg, v in legs.items()})
    if LEVEL_FEET:
        level_feet(rig, controls)


def soft_reach(rig, controls, start=0.92, cap=0.99, planted=None):
    """Keep each leg within reach, softly. Asked to reach further than it can, two-bone
    IK locks the leg straight, the paw floats off its target, and when the target comes
    back in range the knee snaps bent again: a 100 g pop at the knee. The gaits ask for
    that all the time (the stride's ends, the reach in swing: up to 1.4 times the leg in
    a trot, 2 in a gallop).

    Past `start` of the chain's length the joint (wrist, hock) is held to a distance
    from the hip or shoulder that eases toward `cap` and never gets there (tanh: no
    kink in speed or acceleration where it starts). It moves on the circle at its own
    distance from the paw, nearest where it was: the foot pivots about its planted
    ball and the heel or wrist lifts, as a real one does when the leg is stretched out
    behind. Only when even that cannot reach does the paw itself come in.

    In the air there is nothing to pivot about, so the whole foot comes in together.
    `planted` gives each leg's weight between the two (1 down, 0 up; eased across each
    contact in pose_gait); without it every foot counts as down."""
    import math
    bpy.context.view_layer.update()
    pb = rig.pose.bones
    b = rig.data.bones
    w = cap - start
    for leg, c in controls.items():
        up, mid, low = c['bones'][:3]
        Lc = b[up].length + b[mid].length
        hip = rig.matrix_world @ pb[up].head
        j, p = c['joint'].location.copy(), c['paw'].location.copy()
        r = (j - hip).length / Lc
        if r <= start:
            continue
        D = (start + w * math.tanh((r - start) / w)) * Lc
        t0 = c['toe'].location.copy()
        # in the air: the whole foot comes in with the joint, unchanged in shape
        shift = hip + (j - hip) * (D / (j - hip).length) - j
        air = (j + shift, p + shift, t0 + shift)
        # planted: the foot pivots about the ball; if even that cannot reach, the paw
        # comes in along the line from the hip
        foot = (j - p).length
        hp = p - hip
        dp = hp.length
        n = hp / dp
        if dp >= D + foot:
            p2 = hip + n * (D + foot)
            down = (hip + n * D, p2, t0 + (p2 - p))
        else:
            a_ = (D * D - foot * foot + dp * dp) / (2 * dp)
            # (not sqrt: its slope is infinite where the paw can just reach, and the
            # wrist jumped there mid-stance; x / sqrt(x + e) runs from 0 with a finite slope)
            x_ = D * D - a_ * a_
            h = x_ / math.sqrt(x_ + (0.05 * D) ** 2) if x_ > 0 else 0.0
            centre = hip + n * a_
            v = (j - centre) - n * (j - centre).dot(n)
            if v.length < 1e-9:
                v = Vector((0, 0, 1)) - n * n.z
            down = (centre + v.normalized() * h, p, t0)
        wp = 1.0 if planted is None else planted.get(leg, 1.0)
        c['joint'].location, c['paw'].location, c['toe'].location = (dv.lerp(av, 1 - wp) for dv, av in zip(down, air))


def stand_still(controls):
    for c in controls.values():
        for k in ('joint', 'paw', 'toe'):
            c[k].location = c['rest'][k]
    poles_rest(controls)


def pose_idle(rig, controls, t, timing=None):
    """Standing, breathing: the quiet idle. Two slow breaths, a little weight shift, the
    tail and ears barely moving. Loop it under anything that stands still."""
    import math
    reset_pose(rig)
    stand_still(controls)
    pb = rig.pose.bones
    breath = math.sin(2 * math.pi * 2 * t)  # in, out, twice a loop
    world_rotation(pb['spine.2'], (1, 0, 0), 1.0 * breath)
    world_rotation(pb['spine.3'], (1, 0, 0), 0.8 * breath)
    world_rotation(pb['chest'], (1, 0, 0), -1.3 * breath)
    pb['chest'].scale = (1 + 0.012 * (breath + 1) / 2,) * 3
    world_offset(pb['pelvis'], (0.003 * math.sin(2 * math.pi * t), 0, 0.0015 * breath))
    world_rotation(pb['neck.1'], (1, 0, 0), 0.8 * math.sin(2 * math.pi * (2 * t - 0.15)))
    world_rotation(pb['head'], (1, 0, 0), -0.6 * math.sin(2 * math.pi * (2 * t - 0.2)))
    for side, ph in (('L', 0.0), ('R', 0.37)):
        e = f'ear.{side}.1'
        if e in pb:
            world_rotation(pb[e], (0, 1, 0), 2.5 * math.sin(2 * math.pi * (t + ph)))
    tails = [b.name for b in rig.data.bones if b.name.startswith('tail.')]
    for k, n in enumerate(tails):
        f = k / max(1, len(tails) - 1)
        world_rotation(pb[n], (0, 0, 1), 4.5 * tail_share(f, 1 / 3) * math.sin(2 * math.pi * (t - 0.06 * k)))
    if LEVEL_FEET:
        level_feet(rig, controls)


def pose_idle_look(rig, controls, t, timing=None):
    """Standing, looking round: the head turns to one side and holds, the ears follow
    a moment later, it looks the other way, then back. Breathing goes on underneath."""
    import math
    pose_idle(rig, controls, (t * 1.5) % 1.0)  # breathe on, a little faster than the loop
    pb = rig.pose.bones
    yaw = keys(t, [(0, 0), (0.08, 0), (0.22, 28), (0.42, 28), (0.56, -22), (0.74, -22), (0.9, 0), (1, 0)])
    tilt = keys(t, [(0, 0), (0.1, 0), (0.24, 6), (0.4, 6), (0.58, -4), (0.72, -4), (0.9, 0), (1, 0)])
    up = keys(t, [(0, 0), (0.24, 4), (0.4, 2), (0.58, 5), (0.72, 3), (0.9, 0), (1, 0)])
    # the neck takes most of the turn, the head the rest, a moment behind
    yaw_late = keys((t - 0.03) % 1.0, [(0, 0), (0.08, 0), (0.22, 28), (0.42, 28), (0.56, -22), (0.74, -22), (0.9, 0), (1, 0)])
    world_rotation(pb['neck.1'], (0, 0, 1), 0.35 * yaw, add=True)
    world_rotation(pb['neck.2'], (0, 0, 1), 0.4 * yaw)
    world_rotation(pb['neck.2'], (1, 0, 0), up, add=True)
    world_rotation(pb['head'], (0, 0, 1), 0.25 * yaw_late, add=True)
    world_rotation(pb['head'], (0, 1, 0), tilt, add=True)
    world_rotation(pb['chest'], (0, 0, 1), 0.1 * yaw, add=True)
    # ears turn toward where it looks, a little after the head
    ear = keys((t - 0.05) % 1.0, [(0, 0), (0.1, 0), (0.25, 1), (0.42, 1), (0.58, -1), (0.74, -1), (0.9, 0), (1, 0)])
    for side, s in (('L', 1), ('R', -1)):
        e = f'ear.{side}.1'
        if e in pb:
            world_rotation(pb[e], (0, 0, 1), 14 * ear, add=True)
            world_rotation(pb[e], (1, 0, 0), -6 * abs(ear), add=True)
    # a small weight shift toward the side it looks at
    world_offset(pb['pelvis'], (0.006 * keys(t, [(0, 0), (0.25, 1), (0.42, 1), (0.6, -1), (0.74, -1), (0.92, 0), (1, 0)]), 0, 0))


def bake_clip(rig, controls, name, frames, pose, fps=30, loop=True, **props):
    """Bake one clip: `pose(rig, controls, t)` is called for t in [0, 1], constraints and
    all, and the visual result is keyed into a new action called `name`. A looping clip's
    last frame repeats its first, so the loop closes; `loop=False` is a clip played once
    (a transition), marked `once: 1` in its extras. Extra keyword arguments are stored
    on the action (speed, say) and exported as glTF extras."""
    if not loop:
        props['once'] = 1
    scene = bpy.context.scene
    scene.render.fps = fps
    scene.frame_start, scene.frame_end = 1, frames + 1
    # Nothing may be playing on the rig while it bakes. The frame handler poses the rig,
    # then Blender evaluates the rig's assigned action, so the clip baked last (left
    # assigned) overwrote every later bake: all but the first few clips came out frozen.
    if rig.animation_data is None:
        rig.animation_data_create()
    rig.animation_data.action = None
    for tr in rig.animation_data.nla_tracks:
        tr.mute = True

    # per tail bone, what the pose left and what the lift made it: a pose that leaves a bone
    # alone gets its own value back first, so the lift never piles up frame on frame
    carried = {}
    lifts = {} if name in CARRIAGE_SKIP else tail_lifts(rig)

    # Blender prints an exception raised in a frame handler and carries on, so a pose that
    # throws baked a frozen or half-posed clip and the rig still came out "ok": the first one is
    # kept and raised once the bake is done
    failed = []

    def handler(sc, *args):
        try:
            for n, (q, lifted) in carried.items():
                pb = rig.pose.bones[n]
                if pb.rotation_quaternion == lifted:
                    pb.rotation_quaternion = q
            pose(rig, controls, (sc.frame_current - 1) / frames)
            for n, deg in lifts.items():
                pb = rig.pose.bones[n]
                q = pb.rotation_quaternion.copy()
                world_rotation(pb, (1, 0, 0), deg, add=True)
                carried[n] = (q, pb.rotation_quaternion.copy())
        except Exception:
            if not failed:
                import traceback
                failed.append(traceback.format_exc())
            raise

    bpy.app.handlers.frame_change_pre.append(handler)
    try:
        bpy.context.view_layer.objects.active = rig
        for o in bpy.context.selected_objects:
            o.select_set(False)
        rig.select_set(True)
        bpy.ops.object.mode_set(mode='POSE')
        bpy.ops.pose.select_all(action='SELECT')
        bpy.ops.nla.bake(frame_start=1, frame_end=frames + 1, step=1, only_selected=False,
                         visual_keying=True, clear_constraints=False, clear_parents=False,
                         use_current_action=False, bake_types={'POSE'})
        bpy.ops.object.mode_set(mode='OBJECT')
    finally:
        bpy.app.handlers.frame_change_pre.remove(handler)
    if failed:
        raise RuntimeError(f'clip {name}: the pose raised while baking\n{failed[0]}')
    action = rig.animation_data.action
    action.name = name
    action.use_fake_user = True
    action.use_frame_range = True
    action.frame_start, action.frame_end = 1, frames + 1
    action.use_cyclic = loop
    for k, v in props.items():
        action[k] = v
    rig.animation_data.action = None  # kept by its fake user; never left playing
    return action


def glb_motion(path):
    """For each animation in a GLB, how much its channels move: the largest change of any
    value across the clip. A clip that comes out frozen reads 0 (the check that the
    sequential-bake bug slipped past for days)."""
    import json, struct
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(data[20:20 + n])
    bin_start = 20 + n + 8
    out = {}
    for a in g.get('animations', []):
        most = 0.0
        for s in a['samplers']:
            acc = g['accessors'][s['output']]
            bv = g['bufferViews'][acc['bufferView']]
            comps = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[acc['type']]
            count = acc['count']
            off = bin_start + bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
            vals = struct.unpack_from('<' + 'f' * (count * comps), data, off)
            for c in range(comps):
                col = vals[c::comps]
                most = max(most, max(col) - min(col))
        out[a['name']] = most
    return out


def strip_controls(rig, controls):
    """Remove the constraints and the control empties: baked clips no longer need them,
    and glTF carries neither."""
    for pb in rig.pose.bones:
        for c in list(pb.constraints):
            pb.constraints.remove(c)
    for c in controls.values():
        for k in ('joint', 'paw', 'toe', 'pole', 'level.low', 'level.dig'):
            if c.get(k) is not None and c[k].name in bpy.data.objects:
                bpy.data.objects.remove(c[k], do_unlink=True)
    reset_pose(rig)


# bones a person posing the creature seldom needs: a wing's feather fans (they follow the arm's
# folding) and the limbs' half-turn helpers. tosijs-3d's pose editor draws them small and faint
MINOR_BONES = re.compile(r'^((pri|sec|ter)\.\d+\.|\w+_half\.)[LR]$')


# of those, the ones that go with the bone they hang from as the clip `fold` shows (the feathers)
FOLLOW_BONES = re.compile(r'^(pri|sec|ter)\.\d+\.[LR]$')
# and the wing's own arm (the bones the feathers hang from, and the one past them)
WING_ARM = re.compile(r'^(upper_arm|forearm|hand|finger)\.[LR]$')
QUAD_WING_ARM = re.compile(r'^wing\.\d+\.[LR]$')


def mark_minor(rig, clips=()):
    """`pose: minor` on each of MINOR_BONES, exported as the joint node's glTF extras, and
    `follow: fold` on the feathers when `clips` (names) has a fold: posing the arm by hand, the
    editor turns each feather as far as that clip does for the same bend. `roll: fold` on the
    wing's arm: pointed by hand, it rolls as the clip does, so the wing lies down as it folds.
    (tools/mark_minor.ts does the same to a GLB already exported.)"""
    names = [b.name for b in rig.data.bones]
    arm = QUAD_WING_ARM if any(QUAD_WING_ARM.match(n) for n in names) else WING_ARM
    wings = 'fold' in clips and any(FOLLOW_BONES.match(n) for n in names)
    for b in rig.data.bones:
        if MINOR_BONES.match(b.name):
            b['pose'] = 'minor'
        if wings and FOLLOW_BONES.match(b.name):
            b['follow'] = 'fold'
        if wings and arm.match(b.name):
            b['roll'] = 'fold'


def export_glb(path, rig, meshes, actions, jpeg=False):
    """A skinned GLB: the meshes, the deforming bones, one glTF animation per action."""
    mark_minor(rig, [a.name for a in actions])
    if rig.animation_data is None:
        rig.animation_data_create()
    # each action gets its own NLA track: the exporter's ACTIONS mode exports the
    # actions an armature can play, and a track is how Blender 5 lists them
    rig.animation_data.action = None
    for a in actions:
        tr = rig.animation_data.nla_tracks.new()
        tr.name = a.name
        st = tr.strips.new(a.name, int(a.frame_range[0]), a)
        tr.mute = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in [rig, *meshes]:
        o.hide_set(False)  # a hidden object is silently left out of the export
        o.hide_viewport = False
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_def_bones=True, export_skins=True, export_extras=True,
                              export_force_sampling=True, export_optimize_animation_size=False,
                              export_tangents=True,
                              # baked colour and normal maps as JPEG: a 512 pair as PNG tripled a 1.5k level's file
                              **({'export_image_format': 'JPEG', 'export_jpeg_quality': 88} if jpeg else {}))
    # the exporter drops the actions' custom properties: write them as animation extras
    extras = {a.name: {k: (float(a[k]) if isinstance(a[k], (int, float)) else str(a[k])) for k in a.keys()
                       if not k.startswith('_')} for a in actions}
    glb_set_extras(path, {k: v for k, v in extras.items() if v})
    return path


def glb_summary(path):
    """What a GLB holds, read straight from its JSON: meshes, joints, animations."""
    import json, struct
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(data[20:20 + n])
    anims = []
    for a in g.get('animations', []):
        acc = g['accessors'][a['samplers'][0]['input']]
        anims.append((a['name'], round(acc['max'][0] - acc['min'][0], 3), len(a['channels']), a.get('extras', {})))
    return {
        'meshes': [m['name'] for m in g.get('meshes', [])],
        'joints': len(g['skins'][0]['joints']) if g.get('skins') else 0,
        'animations': anims,
        'images': len(g.get('images', [])),
    }


def glb_set_extras(path, per_animation):
    """Write extras onto a GLB's animations after export: {name: {key: value}}. The
    exporter drops action custom properties in NLA_TRACKS mode, and the engine needs
    each clip's speed. Rewrites the JSON chunk in place, keeping 4-byte alignment."""
    import json, struct
    data = bytearray(open(path, 'rb').read())
    n = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(bytes(data[20:20 + n]))
    for a in g.get('animations', []):
        extra = per_animation.get(a.get('name'))
        if extra:
            a.setdefault('extras', {}).update(extra)
    js = json.dumps(g, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    rest = bytes(data[20 + n:])
    out = bytearray(b'glTF') + struct.pack('<II', 2, 12 + 8 + len(js) + len(rest))
    out += struct.pack('<I', len(js)) + b'JSON' + js + rest
    open(path, 'wb').write(out)
    return path


def glb_add_weights(path, per_animation, fps=30):
    """Write morph-target weight tracks into a GLB's animations after export:
    {animation name: [[w0, w1, ...] per frame, from its first frame]}, onto the node that
    holds the skinned mesh. Blender's exporter, sampling a shape-key NLA track beside the
    armature's, kept only each track's last value (a fold clip held its corrective at 1
    throughout, the unfold at 0), so the weights are written here, as the extras are. Keyed
    at frame/fps, as the exporter keys the bones (an animation's first frame, 1, at 1/fps),
    linear. Appends to the BIN chunk and rewrites the JSON, keeping 4-byte alignment."""
    import json, struct
    data = bytes(open(path, 'rb').read())
    n = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(data[20:20 + n])
    bin_len = struct.unpack_from('<I', data, 20 + n)[0]
    blob = bytearray(data[20 + n + 8:20 + n + 8 + bin_len])
    node = next(i for i, nd in enumerate(g['nodes']) if 'mesh' in nd and 'skin' in nd)
    for a in g.get('animations', []):
        frames = per_animation.get(a.get('name'))
        if not frames:
            continue
        a['channels'] = [c for c in a['channels'] if c['target']['path'] != 'weights']
        k = len(frames[0])
        times = [(i + 1) / fps for i in range(len(frames))]
        def add(values, kind, count, minmax=False):
            blob.extend(b'\0' * (-len(blob) % 4))
            off = len(blob)
            blob.extend(struct.pack('<' + 'f' * len(values), *values))
            g['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': 4 * len(values)})
            acc = {'bufferView': len(g['bufferViews']) - 1, 'componentType': 5126, 'count': count, 'type': kind}
            if minmax:
                acc['min'], acc['max'] = [min(values)], [max(values)]
            g['accessors'].append(acc)
            return len(g['accessors']) - 1
        t = add(times, 'SCALAR', len(times), minmax=True)
        o = add([w for f in frames for w in f], 'SCALAR', len(frames) * k)
        a['samplers'].append({'input': t, 'output': o, 'interpolation': 'LINEAR'})
        a['channels'].append({'sampler': len(a['samplers']) - 1, 'target': {'node': node, 'path': 'weights'}})
    blob.extend(b'\0' * (-len(blob) % 4))
    g['buffers'][0]['byteLength'] = len(blob)
    js = json.dumps(g, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    out = bytearray(b'glTF') + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(blob))
    out += struct.pack('<I', len(js)) + b'JSON' + js
    out += struct.pack('<I', len(blob)) + b'BIN\0' + blob
    open(path, 'wb').write(out)
    return path


def placement(path, height=None, length=None):
    """The scale and offset `prepare` gives a file, without keeping it: so another level
    of detail of the same model can be placed exactly where this one was."""
    obj = import_mesh(path, '_placement')
    lo, hi = bounds(obj)
    size = hi - lo
    s = height / size.z if height else (length / size.y if length else 1.0)
    centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    bpy.data.objects.remove(obj, do_unlink=True)
    return s, centre


def place(obj, scale, centre):
    for v in obj.data.vertices:
        v.co = (v.co - centre) * scale
    obj.data.update()


def unfuse_midline(obj, band=0.12, eps=0.0005):
    """Cut faces near the ground that cross the midline (x = 0) and close each side's hole.
    A reduction can fuse feet that stand almost touching: the cat's 3k joined its front
    paws with eight faces, so they walked joined together. `band` is the share of the
    height, from the bottom, that counts as feet. Returns the faces cut."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(obj.data)
    m = obj.matrix_world
    zs = [(m @ v.co).z for v in bm.verts]
    lo, hi = min(zs), max(zs)
    cut = [f for f in bm.faces
           if max((m @ v.co).z for v in f.verts) < lo + band * (hi - lo)
           and min((m @ v.co).x for v in f.verts) < -eps and max((m @ v.co).x for v in f.verts) > eps]
    if cut:
        bmesh.ops.delete(bm, geom=cut, context='FACES_ONLY')
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
        edges = [e for e in bm.edges if e.is_boundary]
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(obj.data); obj.data.update()
    bm.free()
    return len(cut)


# ---------------------------------------------------------------- parts from the rig

LIMB_PREFIXES = {
    'upper_arm': 'F', 'forearm': 'F', 'hand': 'F', 'finger': 'F',
    'thigh': 'H', 'shin': 'H', 'foot': 'H', 'toe': 'H',
    'wing': 'W', 'ter': 'W', 'sec': 'W', 'pri': 'W',
    'ear': 'E', 'claw': 'C', 'leg': 'L', 'tail': 'T',
}


def part_of(name):
    """The part a bone belongs to: a limb (its kind and side, e.g. 'H.L' a hind leg, 'W.R' a
    wing, 'L3.L' a third leg, 'T' the tail) or 'body' (spine, neck, head, jaw, shoulder blades,
    helpers). Shoulder blades and the half-turn helpers are body: they carry the junction."""
    bits = name.split('.')
    kind = LIMB_PREFIXES.get(bits[0])
    if not kind or name.endswith('_half') or bits[0] == 'shoulder':
        return 'body'
    if kind == 'T':
        return 'T'
    # the side is anywhere after the kind: thigh.L, pri.1.L, an arthropod's leg.0.L.coxa or claw.L.1
    side = next((b for b in bits[1:] if b in ('L', 'R')), '')
    if kind == 'L' and len(bits) > 1:
        return f'L{bits[1]}.{side}'
    if bits[0] == 'wing' and len(bits) > 1 and bits[1] == '0':
        return 'body'  # wing.0 runs from the shoulder blade into the body
    return f'{kind}.{side}'


def label_parts(obj, rig, junction=False, scaled=True):
    """Each vertex's part: the part of its nearest deforming bone (by distance to the bone's
    segment, at rest). With `junction`, each limb's first bone counts as body: where a thigh
    meets the groin, or the tail's root the rump, the parts really are joined, and cutting
    there left patched holes (the stag). With `scaled`, distance is measured in each bone's
    own thickness (the median distance of the vertices nearest it): a fat abdomen's sides lie
    nearer a hind leg's bone than the abdomen's, which runs down its middle (the tarantula's
    went to its back legs). A thigh or upper arm is body only over its upper half: below that,
    toward the knee or elbow, the skin between two legs is a web the remesh fused (the giraffe's
    inner thighs down to its stifles), and left uncut it stretched 22 times its length as the
    legs swung apart (rig_audit STRETCH). Returns a list parallel to the vertices."""
    from mathutils.geometry import intersect_point_line
    mw = rig.matrix_world
    bones = rig.data.bones

    def part(n, p):
        bits = n.split('.')
        if junction and bits[0] in ('thigh', 'upper_arm'):
            h, t = mw @ bones[n].head_local, mw @ bones[n].tail_local
            return 'body' if intersect_point_line(p, h, t)[1] < 0.5 else part_of(n)
        # an arthropod's leg joins the body at its coxa; its femur is free (the tarantula's palps
        # and front legs fuse along their femurs)
        if junction and (n == 'tail.1' or
                         bits[0] in ('ear', 'claw', 'wing') and '1' in bits[1:] or
                         bits[0] == 'leg' and bits[-1] == 'coxa'):
            return 'body'
        return part_of(n)
    pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    return [part(n, p) for n, p in zip(nearest_bones(obj, rig, scaled), pts)]


def nearest_bones(obj, rig, scaled=True):
    """Each vertex's nearest deforming bone at rest, by distance to the bone's segment; with
    `scaled`, in the bone's own thickness (see label_parts). A list of bone names parallel to
    the vertices."""
    from mathutils.geometry import intersect_point_line
    mw = rig.matrix_world
    segs = [(b.name, mw @ b.head_local, mw @ b.tail_local) for b in rig.data.bones if b.use_deform]
    pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    dist = []
    for p in pts:
        row = []
        for pt, h, t in segs:
            q, f = intersect_point_line(p, h, t)
            row.append((p - h.lerp(t, max(0.0, min(1.0, f)))).length)
        dist.append(row)
    near = [min(range(len(segs)), key=row.__getitem__) for row in dist]
    scale = [1.0] * len(segs)
    if scaled:
        mine = [[] for _ in segs]
        for row, k in zip(dist, near):
            mine[k].append(row[k])
        allr = sorted(d for m in mine for d in m)
        floor = allr[len(allr) // 10] if allr else 1e-6
        # a bone with few vertices (a coxa inside the body) is no thinner than a tenth of all
        scale = [max(floor, sorted(m)[len(m) // 2]) if m else floor for m in mine]
        near = [min(range(len(segs)), key=lambda k: row[k] / scale[k]) for row in dist]
    return [segs[k][0] for k in near]


def unfuse_parts(obj, rig, labels=None):
    """Cut the faces that join two different limbs and close each side: a remesh fuses parts
    standing close together (a stag's hind hooves, a giraffe's tail tuft against its hocks, a
    tarantula's palps against its front legs), and the rig then tore the skin between them
    (Tonio: 'weird conjoining'). A face between a limb and the body is a junction and stays.
    The generalisation of unfuse_midline. Returns the faces cut."""
    import bmesh
    labels = labels or label_parts(obj, rig, junction=True)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    cut = []
    for f in bm.faces:
        parts = {labels[v.index] for v in f.verts} - {'body'}
        if len(parts) > 1:
            cut.append(f)
    if cut:
        bmesh.ops.delete(bm, geom=cut, context='FACES_ONLY')
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
        edges = [e for e in bm.edges if e.is_boundary]
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return len(cut)


def part_weights(obj, rig, labels=None):
    """A vertex takes weights only from its own part's bones and the body's: a limb vertex
    weighted to the other leg, or the tail to a hock, moved with the wrong limb and was left
    behind or dragged (Tonio: 'vertices being left behind'). A vertex left with no weight goes
    to its own part's nearest bone. The generalisation of birdkit.wing_weights. Returns how
    many vertices changed."""
    from mathutils.geometry import intersect_point_line
    labels = labels or label_parts(obj, rig)
    mw = rig.matrix_world
    bpart = {b.name: part_of(b.name) for b in rig.data.bones if b.use_deform}
    segs = {b.name: (mw @ b.head_local, mw @ b.tail_local) for b in rig.data.bones if b.use_deform}
    vg = obj.vertex_groups
    idx = {g.index: g.name for g in vg}
    changed = 0
    for v, part in zip(obj.data.vertices, labels):
        ws = {idx[g.group]: g.weight for g in v.groups if g.weight > 0 and idx[g.group] in bpart}
        ok = {n: w for n, w in ws.items() if bpart[n] in (part, 'body')}
        if part == 'body':
            # a body vertex keeps the limbs' first bones (the junction) but no deeper ones
            ok = {n: w for n, w in ws.items() if bpart[n] == 'body' or n.split('.')[0] in ('upper_arm', 'thigh', 'tail', 'ear', 'wing', 'claw') or (n.startswith('leg.') and 'coxa' in n)}
        if len(ok) == len(ws) and ok:
            continue
        if not ok:
            own = [n for n, pt in bpart.items() if pt == part] or list(bpart)
            p = obj.matrix_world @ v.co
            def d(n):
                h, t = segs[n]
                q, f = intersect_point_line(p, h, t)
                f = max(0.0, min(1.0, f))
                return (p - h.lerp(t, f)).length
            ok = {min(own, key=d): 1.0}
        tot = sum(ok.values())
        for n in ws:
            if n not in ok:
                vg[n].remove([v.index])
        for n, w in ok.items():
            vg[n].add([v.index], w / tot, 'REPLACE')
        changed += 1
    return changed


def groin_skin(obj, rig, share=0.7, front=None):
    """The skin between a pair of legs, near the middle, hangs from the body: a remesh fuses
    the inner thighs into a web (the giraffe's down to its stifles), bone heat gives each side
    of it to its own leg, and as the legs swing apart the edges across the middle stretched 22
    times their length (rig_audit STRETCH). Between the hips (the shoulders for the forelegs)
    and below them, a vertex within `share` of the knee's (elbow's) distance from the middle
    keeps its legs' weight by a smoothstep of that distance, the rest going to the pelvis
    (chest): all body at the middle, all leg at the knee's line. Cutting the web instead filled
    it again (one hole spanning both legs, closed whole). Every edge of the region fades (across,
    down to the knee's line, above the girdle, fore and aft): a hard edge was a step in the
    weights, and the edges across it stretched 5 times (the cat). Nothing below the wrists
    (hocks), fading in up to halfway to the elbows (knees): a cat's front paws stand closer
    together than its elbows, and the chest took them (rig_audit FEET: 95% of the paw on its own
    leg); stopping at the elbows instead left the tiger's web between its forearms split down
    the middle, 19 times the stretch. `front` is the forelegs' own share (default `share`; 0 for
    none). Returns how many vertices changed."""
    def ss(t):
        t = max(0.0, min(1.0, t))
        return t * t * (3 - 2 * t)
    mw = rig.matrix_world
    vg = obj.vertex_groups
    idx = {g.index: g.name for g in vg}
    girdles = (('pelvis', ('thigh', 'shin', 'foot', 'toe')), ('chest', ('upper_arm', 'forearm', 'hand', 'finger')))
    changed = 0
    for body_bone, limb in girdles:
        tops = [rig.data.bones.get(f'{limb[0]}.{s}') for s in 'LR']
        sh = share if body_bone == 'pelvis' or front is None else front
        if body_bone not in vg or not all(tops) or sh <= 0:
            continue
        heads = [mw @ b.head_local for b in tops]
        knees = [mw @ b.tail_local for b in tops]
        x0 = sh * sum(abs(k.x) for k in knees) / 2
        top_z = sum(h.z for h in heads) / 2
        knee_z = sum(k.z for k in knees) / 2
        wrists = [rig.data.bones.get(f'{limb[2]}.{s}') for s in 'LR']
        low_z = sum((mw @ b.head_local).z for b in wrists) / 2 if all(wrists) else knee_z - 0.5 * (top_z - knee_z)
        reach = sum((h - k).length for h, k in zip(heads, knees)) / 2
        yc = sum(h.y + k.y for h, k in zip(heads, knees)) / 4
        names = {f'{b}.{s}' for b in limb for s in 'LR'}
        span = max(knee_z - low_z, 1e-6)
        for v in obj.data.vertices:
            p = obj.matrix_world @ v.co
            if abs(p.x) >= x0 or p.z <= low_z or p.z >= top_z + 0.25 * reach or abs(p.y - yc) >= 0.7 * reach:
                continue
            # the body's share: all of it at the middle, none at the knee's line across, the
            # wrists' height below (fading in halfway up to the elbows), a quarter leg above the
            # girdle, 0.4 to 0.7 legs fore and aft
            body = ((1 - ss(abs(p.x) / x0)) * ss((p.z - low_z) / (0.5 * span)) *
                    (1 - ss((p.z - top_z) / (0.25 * reach))) * (1 - ss((abs(p.y - yc) - 0.4 * reach) / (0.3 * reach))))
            if body <= 1e-4:
                continue
            keep = 1 - body
            ws = {idx[g.group]: g.weight for g in v.groups if g.weight > 0}
            legw = sum(w for n, w in ws.items() if n in names)
            if legw <= 0:
                continue
            for n, w in ws.items():
                if n in names:
                    vg[n].add([v.index], w * keep, 'REPLACE')
            vg[body_bone].add([v.index], ws.get(body_bone, 0.0) + legw * (1 - keep), 'REPLACE')
            changed += 1
    return changed


def toe_skin(obj, rig, band=0.3, chains=(('hand', 'finger'), ('foot', 'toe'))):
    """Every toe bends with the toe bone. A foot has one bone for all its toes, hinged at the ball
    across the whole foot, but bone heat shares the foot out by nearness: a toe spread to the side
    can be nearer the foot's bone than the toe bone, and it then stays flat while the others bend
    down (the dragon's two outer right toes, 8 to 25% on the toe bone where its left foot's had
    60%; Tonio: "the right front claw is deformed"). Ahead of the hinge line (level, straight
    across the body through the ball), the toe bone takes at least a smoothstep of the foot's
    weight there: half on the line, all of it `band` toe lengths ahead. It only ever adds to the
    toe bone's share, so a foot already bound right is left alone. Returns how many vertices
    changed, per toe bone."""
    vg = obj.vertex_groups
    idx = {g.index: g.name for g in vg}
    mw = rig.matrix_world
    changed = {}
    for low, dig in chains:
        for s in 'LR':
            L, D = f'{low}.{s}', f'{dig}.{s}'
            if D not in rig.data.bones or L not in vg or D not in vg:
                continue
            b = rig.data.bones[D]
            ball, tip = mw @ b.head_local, mw @ b.tail_local
            r = band * (tip - ball).length
            if ball.y - tip.y < r:
                continue  # a toe pointing down or back (a pterosaur's, a bird's hallux) has no such line
            n = 0
            for v in obj.data.vertices:
                ws = {idx[g.group]: g.weight for g in v.groups}
                foot = ws.get(L, 0.0) + ws.get(D, 0.0)
                t = max(0.0, min(1.0, (ball.y - (obj.matrix_world @ v.co).y + r) / (2 * r)))
                want = foot * t * t * (3 - 2 * t)
                if ws.get(L, 0.0) <= 1e-4 or want <= ws.get(D, 0.0) + 1e-3:
                    continue
                vg[D].add([v.index], want, 'REPLACE')
                vg[L].add([v.index], foot - want, 'REPLACE')
                n += 1
            changed[D] = n
    return changed


def rump_skin(obj, rig, cap=0.35, smooth_repeat=2):
    """Skin behind the hip joint and above the knee rides mostly on the pelvis: a thigh weight
    there is capped at `cap` and the rest goes to the pelvis (falling off toward the hip, so
    the junction stays smooth). Bone heat gave the buttock to the thigh, and a hind leg
    swinging back dragged it into a sheet (the bear, the stag, the elephant). Returns how many
    vertices changed."""
    mw = rig.matrix_world
    vg = obj.vertex_groups
    if 'pelvis' not in vg:
        return 0
    changed = 0
    for side in 'LR':
        th = rig.data.bones.get(f'thigh.{side}')
        if not th or f'thigh.{side}' not in vg:
            continue
        hip, knee = mw @ th.head_local, mw @ th.tail_local
        reach = (hip - knee).length
        g = vg[f'thigh.{side}']
        for v in obj.data.vertices:
            p = obj.matrix_world @ v.co
            if p.y <= hip.y or p.z < knee.z or (p.x > 0) != (hip.x > 0) and abs(p.x) > 0.02 * reach:
                continue
            w = next((x.weight for x in v.groups if x.group == g.index), 0.0)
            # the cap tightens with distance behind the hip: none at the hip, `cap` a third of
            # the thigh's length behind it
            f = min(1.0, (p.y - hip.y) / (0.33 * reach))
            lim = 1.0 - f * (1.0 - cap)
            if w <= lim:
                continue
            g.add([v.index], lim, 'REPLACE')
            pv = next((x.weight for x in v.groups if x.group == vg['pelvis'].index), 0.0)
            vg['pelvis'].add([v.index], pv + (w - lim), 'REPLACE')
            changed += 1
    if changed and smooth_repeat:
        smooth_weights(obj, repeat=smooth_repeat, factor=0.4)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    return changed


def smooth_collapses(body, rig, actions, factor=0.5, repeat=8, rings=2, frames=16, crushed=0.3, seen=3):
    """Smooth the weights where the skin collapses: the vertices of faces whose area falls under
    `crushed` of rest in at least `seen` of `frames` samples of any of `actions`, plus `rings`
    rings of neighbours, get Blender's vertex-weight smooth across all groups (limited to 4,
    normalised). Weights do not change baked clips, so this runs after baking. On the v2 cat
    (walk, trot, run) it cut the walk's collapsing vertices from 231 to 88 and made every
    measure better (crushed 1.40 to 1.35%, stretched 1.03 to 0.96%, folded 0.14 to 0.09%).
    Returns how many vertices were smoothed."""
    import bmesh
    from collections import Counter
    me = body.data
    me.calc_loop_triangles()
    tris = [tuple(t.vertices) for t in me.loop_triangles]

    def coords():
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        e = body.evaluated_get(dg); m = e.to_mesh()
        c = [v.co.copy() for v in m.vertices]
        e.to_mesh_clear()
        return c

    def area(c, t):
        return ((c[t[1]] - c[t[0]]).cross(c[t[2]] - c[t[0]])).length / 2

    if rig.animation_data is None:
        rig.animation_data_create()
    muted = [(tr, tr.mute) for tr in rig.animation_data.nla_tracks]
    for tr, _ in muted:
        tr.mute = True
    held = rig.data.pose_position
    rig.data.pose_position = 'REST'
    rest = [area(coords(), t) for t in tris]
    rig.data.pose_position = 'POSE'
    sel = set()
    for act in actions:
        rig.animation_data.action = act
        if hasattr(rig.animation_data, 'action_slot') and act.slots:
            rig.animation_data.action_slot = act.slots[0]
        f0, f1 = act.frame_range
        bad = Counter()
        for i in range(frames):
            bpy.context.scene.frame_set(int(f0 + (f1 - f0) * i / frames))
            c = coords()
            for k, t in enumerate(tris):
                if rest[k] > 0 and area(c, t) < crushed * rest[k]:
                    for v in t:
                        bad[v] += 1
        sel |= {v for v, n in bad.items() if n >= seen}
    rig.animation_data.action = None
    rig.data.pose_position = held
    for tr, m in muted:
        tr.mute = m
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    for _ in range(rings):
        sel |= {e.other_vert(bm.verts[v]).index for v in list(sel) for e in bm.verts[v].link_edges}
    bm.free()
    for v in me.vertices:
        v.select = v.index in sel
    for o in bpy.context.view_layer.objects:
        o.select_set(o == body)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    me.use_paint_mask_vertex = True
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=factor, repeat=repeat)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    me.use_paint_mask_vertex = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return len(sel)


def transfer_skin(source, target, rig, max_influences=4):
    """Give `target` (another level of detail of the same body, placed the same) the
    source's weights by nearest-surface interpolation, and bind it to the rig. The copy is
    made at REST: the transfer reads the source as evaluated, so a baked file saved in a
    clip's pose gave the target the weights of wherever the posed body was (a cat's tail,
    drooped 45 degrees by its carriage, left the level 3k tail nearest the rump)."""
    pose_position = rig.data.pose_position
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    for g in source.vertex_groups:
        if g.name not in target.vertex_groups:
            target.vertex_groups.new(name=g.name)
    m = target.modifiers.new('weights', 'DATA_TRANSFER')
    m.object = source
    m.use_vert_data = True
    m.data_types_verts = {'VGROUP_WEIGHTS'}
    m.vert_mapping = 'POLYINTERP_NEAREST'
    m.layers_vgroup_select_src = 'ALL'
    m.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.select_all(action='DESELECT')
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=m.name)
    rig.data.pose_position = pose_position
    target.parent = rig
    a = target.modifiers.new('rig', 'ARMATURE')
    a.object = rig
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=max_influences)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    return weight_report(target)


# ---------------------------------------------------------------- poses away from standing

def rotate_body_about(rig, pivot, axis, deg):
    """Turn the whole body (the pelvis and everything under it) by `deg` about a world
    `axis` through `pivot`: a sit pivots the body about the shoulders, a lie-down lowers
    it. Composes with what the pelvis already has."""
    import math
    from mathutils import Matrix
    pb = rig.pose.bones['pelvis']
    R = Matrix.Rotation(math.radians(deg), 3, Vector(axis))
    head = rig.data.bones['pelvis'].head_local
    cur = head + (pb.bone.matrix_local.to_3x3() @ pb.location)
    new = Vector(pivot) + R @ (cur - Vector(pivot))
    world_offset(pb, (new - head))
    world_rotation(pb, axis, deg, add=True)


def bone_frame(rig, name):
    """A pose bone's current world matrix (after constraints), its head and tail."""
    bpy.context.view_layer.update()
    pb = rig.pose.bones[name]
    m = rig.matrix_world @ pb.matrix
    return m, rig.matrix_world @ pb.head, rig.matrix_world @ pb.tail


def layer_breath(rig, t, rate=2, amp=1.0):
    """Breathing on top of any pose: the back and ribcage swell and settle `rate` times
    over the loop."""
    import math
    pb = rig.pose.bones
    b = math.sin(2 * math.pi * rate * t)
    world_rotation(pb['spine.2'], (1, 0, 0), 1.0 * amp * b, add=True)
    world_rotation(pb['spine.3'], (1, 0, 0), 0.8 * amp * b, add=True)
    world_rotation(pb['chest'], (1, 0, 0), -1.3 * amp * b, add=True)
    s = 1 + 0.012 * amp * (b + 1) / 2
    pb['chest'].scale = (s, s, s)
    return b


def layer_look(rig, t, size=1.0, keys_yaw=None):
    """A slow look round on top of any pose: the neck leads, the head follows a moment
    later, the ears turn after it."""
    pb = rig.pose.bones
    k = keys_yaw or [(0, 0), (0.08, 0), (0.22, 28), (0.42, 28), (0.56, -22), (0.74, -22), (0.9, 0), (1, 0)]
    yaw = size * keys(t, k)
    late = size * keys((t - 0.03) % 1.0, k)
    world_rotation(pb['neck.2'], (0, 0, 1), 0.55 * yaw, add=True)
    world_rotation(pb['head'], (0, 0, 1), 0.45 * late, add=True)
    ear = keys((t - 0.05) % 1.0, [(p[0], (p[1] / 28 if p[1] else 0)) for p in k])
    for side in 'LR':
        e = f'ear.{side}.1'
        if e in pb:
            world_rotation(pb[e], (0, 0, 1), 14 * ear * size, add=True)


SIT_HOCK_OUT, SIT_TOE_OUT = 1.3, 0.08  # the sit's hind feet: hock at this share of the hip's width; toes out by this share of the foot


def pose_sit(rig, controls, t, timing=None):
    """Sitting, alive: the body pivots up about the shoulders until the rump is down,
    the forelegs stay straight under the chest, the hind legs fold with the hocks flat
    on the ground. The head stays level. Breathing, a slow look round, an ear flick and
    the odd sweep of the tail go on top."""
    import math
    reset_pose(rig)
    stand_still(controls)
    pb = rig.pose.bones
    bones = rig.data.bones
    # pivot about the shoulder joints, so the forelegs keep their reach to the ground
    # (pivoting about the middle of the chest lifted the shoulders and the forepaws hung
    # in the air), and tip up just far enough to bring the hip joint near the ground
    pivot = (bones['upper_arm.L'].head_local + bones['upper_arm.R'].head_local) / 2
    hip = (bones['thigh.L'].head_local + bones['thigh.R'].head_local) / 2
    d = hip - pivot
    sit_hip = 0.28 * hip.z  # the hip joint stays this high: the rump is under it
    theta = math.degrees(math.atan2(d.z, d.y) + math.asin(max(-1, min(1, (pivot.z - sit_hip) / Vector((0, d.y, d.z)).length))))
    rotate_body_about(rig, pivot, (1, 0, 0), -theta)
    # the head looks ahead, not at the sky: the neck takes most of it back, the head the rest
    world_rotation(pb['neck.1'], (1, 0, 0), 0.55 * theta)
    world_rotation(pb['neck.2'], (1, 0, 0), 0.2 * theta)
    world_rotation(pb['head'], (1, 0, 0), 0.25 * theta)
    # hind feet flat on the ground: hock behind, under the hip; paw and toes ahead of it
    for side, sx in (('L', 1), ('R', -1)):
        c = controls[f'H{side}']
        r = c['rest']
        _, hip, _ = bone_frame(rig, f'thigh.{side}')
        meta = (r['joint'] - r['paw']).length
        toe = (r['toe'] - r['paw']).length
        # the hock a little outside the hip and the paw beside the forepaw, toes a little out:
        # a sitting dog's hind feet stand wider than its hips, where the front view sees them
        # (Tonio: tucked inside the hips, 0.85 of their width, they were badly placed; far
        # wider, with the knees left in, the dog sat frog-legged)
        hock = Vector((hip.x * SIT_HOCK_OUT, hip.y + 0.15 * meta, r['paw'].z))
        c['joint'].location = hock
        c['paw'].location = hock + Vector((SIT_TOE_OUT * sx * meta, -meta, 0))
        if 'pole' in c:  # the knee goes out with the foot
            c['pole'].location = c['pole'].location + Vector((sx * (SIT_HOCK_OUT - 0.85) * abs(hip.x) * 2, 0, 0))
        c['toe'].location = c['paw'].location + Vector((0, -toe, -0.3 * r['paw'].z))
    # the tail on the ground, curving round to one side
    tails = [b.name for b in bones if b.name.startswith('tail.')]
    sweep = math.exp(-((t - 0.7) / 0.05) ** 2) * math.sin(2 * math.pi * 6 * (t - 0.7))
    for k, n in enumerate(tails):
        world_rotation(pb[n], (1, 0, 0), 22 if k == 0 else 6)
        world_rotation(pb[n], (0, 0, 1), 9 + 10 * sweep, add=True)
    layer_breath(rig, t)
    layer_look(rig, t, size=0.9)
    floor_chain(rig, tails)
    flick = math.exp(-((t - 0.33) / 0.02) ** 2)
    if 'ear.R.1' in pb:
        world_rotation(pb['ear.R.1'], (0, 1, 0), -18 * flick, add=True)


TORSO = ('pelvis', 'spine.1', 'spine.2', 'spine.3', 'chest')


def lowest_of(rig, groups):
    """The lowest z of the deformed mesh among vertices that belong mostly to `groups`."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    low = None
    for o in (o for o in rig.children if o.type == 'MESH'):
        names = {g.index: g.name for g in o.vertex_groups}
        ev = o.evaluated_get(dg)
        mw = ev.matrix_world
        for v, ve in zip(o.data.vertices, ev.data.vertices):
            if v.groups and names.get(max(v.groups, key=lambda g: g.weight).group) in groups:
                z = (mw @ ve.co).z
                low = z if low is None or z < low else low
    return low


def floor_chain(rig, chain, floor=0.0, tries=4):
    """Lift a chain of bones (a tail, root first) just enough that each bone's skin stays
    on or above `floor`: turned up about the horizontal across it, at its own root, the
    bones after it following. A tail laid on the ground and swept went 17 cm under it
    (Tonio: the tail should not be underground)."""
    import math
    from mathutils import Vector
    pb = rig.pose.bones
    low = lowest_of(rig, tuple(chain))
    if low is None or low >= floor - 0.002:
        return 0
    # once a bone has been lifted, the ones after it follow the floor both ways: lifting a
    # bone raises everything after it, and left there a tail meant to lie on the ground
    # stood up behind the dog like a flag
    lifted = 0
    follow = False
    for n in chain:
        for _ in range(tries + (2 if follow else 0)):
            lo = lowest_of(rig, (n,))
            if lo is None:
                break
            if lo >= floor - 0.002 and not (follow and lo > floor + 0.004):
                break
            bpy.context.view_layer.update()
            m = rig.matrix_world @ pb[n].matrix
            head, tail = m.translation, rig.matrix_world @ pb[n].tail
            d = (tail - head)
            axis = d.cross(Vector((0, 0, 1)))
            if axis.length < 1e-6:
                break
            reach = max(d.length, 1e-3)
            deg = math.degrees(math.atan2(floor - lo, reach))
            deg = deg * 1.15 + 0.5 if deg > 0 else deg * 0.9
            world_rotation(pb[n], tuple(axis.normalized()), deg, add=True)
            lifted += 1
            follow = True
    return lifted


def floor_head(rig, floor=0.0, tries=10):
    """Lift the head off the floor by raising the neck, as the lying poses rest it."""
    import math
    low = lowest_of(rig, ('head', 'jaw'))
    n = 0
    while low is not None and low < floor - 0.003 and n < tries:
        step = math.degrees(math.atan2(floor - low, 0.4 * c_len(rig))) + 0.5
        for b, w_ in (('neck.1', 0.6), ('neck.2', 0.4)):
            world_rotation(rig.pose.bones[b], (1, 0, 0), -w_ * step, add=True)
        new = lowest_of(rig, ('head', 'jaw'))
        if new is not None and new <= low:  # that way pushed it further in: the other way
            for b, w_ in (('neck.1', 0.6), ('neck.2', 0.4)):
                world_rotation(rig.pose.bones[b], (1, 0, 0), 2 * w_ * step, add=True)
            new = lowest_of(rig, ('head', 'jaw'))
        low = new
        n += 1
    return n


def settle_on_ground(rig, clearance=0.0, groups=TORSO):
    """Shift the body so the lowest point of the deformed mesh, among vertices that
    belong mostly to `groups`, touches z = 0. For poses lying down, whose contact cannot
    be worked out from bones alone. The torso, not the whole mesh: a head or a leg that
    dips below the floor would otherwise hold the body up off it."""
    meshes = [o for o in rig.children if o.type == 'MESH']
    if not meshes:
        return 0.0
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    low = None
    for o in meshes:
        names = {g.index: g.name for g in o.vertex_groups}
        ev = o.evaluated_get(dg)
        mw = ev.matrix_world
        for v, ve in zip(o.data.vertices, ev.data.vertices):
            if not v.groups:
                continue
            top = max(v.groups, key=lambda g: g.weight)
            if names.get(top.group) in groups:
                z = (mw @ ve.co).z
                low = z if low is None or z < low else low
    if low is None:
        return 0.0
    pb = rig.pose.bones['pelvis']
    pb.location = pb.location + pb.bone.matrix_local.inverted().to_3x3() @ Vector((0, 0, clearance - low))
    return low


# ---------------------------------------------------------------- lying down, and back up

AXIAL = ('pelvis', 'spine.1', 'spine.2', 'spine.3', 'chest', 'neck.1', 'neck.2', 'head')
HEAD_GROUP = ('neck.1', 'neck.2', 'head')


def tail_bones(rig):
    return [b.name for b in rig.data.bones if b.name.startswith('tail.')]


def body_rotation(H, P, R):
    """A part of the body turned H degrees about the vertical (+ = toward its left),
    pitched P about the side-to-side axis (+ = nose down) and rolled R about its length
    (+ = left side up): roll first, then pitch, then turn."""
    import math
    from mathutils import Matrix
    return (Matrix.Rotation(math.radians(H), 3, 'Z') @ Matrix.Rotation(math.radians(P), 3, 'X')
            @ Matrix.Rotation(math.radians(-R), 3, 'Y'))


def pose_axial(rig, spec, pelvis_head=None):
    """Pose the back, neck, head and tail from WORLD-space turns: `spec` maps a bone to
    (H, P, R) (body_rotation), applied to its rest orientation; a bone left out keeps its
    place relative to its parent. Turning about the world's axes, whatever the parent
    did, is what makes a curl lie flat: bent about each bone's own up, the first curl
    bent the back in a plane tilted with the rolled hips, the chest and neck climbed off
    the ground and the head had to be forced nose-down to reach it. A head given (0, 0,
    0) keeps its rest orientation (level), however the neck under it moves.
    `pelvis_head` places the pelvis's head (armature space; the rig is at the origin)."""
    pb = rig.pose.bones
    rest = {b.name: b.matrix_local.to_3x3() for b in rig.data.bones}
    world = {}
    for name in AXIAL + tuple(tail_bones(rig)):
        bone = rig.data.bones[name]
        parent = bone.parent.name if bone.parent else None
        if name in spec:
            M = body_rotation(*spec[name]) @ rest[name]
        elif parent in world:
            M = world[parent] @ rest[parent].transposed() @ rest[name]
        else:
            M = rest[name]
        world[name] = M
        if parent in world:
            B = rest[name].transposed() @ rest[parent] @ world[parent].transposed() @ M
        else:
            B = rest[name].transposed() @ M
        pb[name].rotation_mode = 'QUATERNION'
        pb[name].rotation_quaternion = B.to_quaternion()
    if pelvis_head is not None:
        world_offset(pb['pelvis'], Vector(pelvis_head) - rig.data.bones['pelvis'].head_local)


def pelvis_head(rig):
    pb = rig.pose.bones['pelvis']
    return pb.bone.head_local + pb.bone.matrix_local.to_3x3() @ pb.location


def girdles(rig):
    """The 4x4s carrying points fixed to the hips (pelvis) and the shoulders (chest) from
    their rest places to their posed ones."""
    bpy.context.view_layer.update()
    return {g: rig.pose.bones[g].matrix @ rig.data.bones[g].matrix_local.inverted() for g in ('pelvis', 'chest')}


def girdle_of(leg):
    return 'chest' if leg[0] == 'F' else 'pelvis'


def poles_follow(rig, controls, G=None):
    """Each knee's guide rides with its hips or shoulders. Left where it stood, a body
    rolled onto its side bends its knees toward guides that are now beside or above it,
    and the legs twist."""
    G = G or girdles(rig)
    for leg, c in controls.items():
        if 'pole' in c and 'pole' in c['rest']:
            c['pole'].location = G[girdle_of(leg)] @ c['rest']['pole']


def poles_rest(controls):
    for c in controls.values():
        if 'pole' in c and 'pole' in c['rest']:
            c['pole'].location = c['rest']['pole']


def _floor(c):
    """How high a lying leg's three points sit off the ground: a paw on its pads, the
    joint (wrist, hock) on the thickness of the leg."""
    r = c['rest']
    return {'joint': max(r['paw'].z, 0.5 * r['joint'].z), 'paw': r['paw'].z, 'toe': r['toe'].z}


def _clamp_legs(controls, legs):
    out = {}
    for leg, c in controls.items():
        f = _floor(c)
        out[leg] = {k: Vector((v.x, v.y, max(v.z, f[k]))) for k, v in legs[leg].items()}
    return out


def _set_legs(controls, legs):
    for leg, c in controls.items():
        for k in ('joint', 'paw', 'toe'):
            c[k].location = legs[leg][k]


def _carry(legs, G_from, G_to):
    return {leg: {k: G_to[girdle_of(leg)] @ G_from[girdle_of(leg)].inverted() @ v for k, v in pts.items()}
            for leg, pts in legs.items()}


def _settled(rig, controls, spec, pelvis, legs, clearance=0.0):
    """Pose a key, lower or raise it onto the ground (the torso touching it), and return
    the key with its girdles."""
    pose_axial(rig, spec, pelvis)
    _set_legs(controls, legs)
    settle_on_ground(rig, clearance)
    return pelvis_head(rig)


def sink_depth(rig, share=0.15):
    """How far a lying body settles into the floor: `share` of the torso's depth at the
    chest. A rigid body resting on its single lowest point floats and looks held up (Tonio:
    not relaxed); a body lying down is soft and flattens where it meets the ground, and
    sunk a little the floor hides that it can't. At 12% the floor met the body below its
    widest part, and a curled body sat on a rounded keel, broad on top (Tonio: it should be
    flatter underneath, look at it edge on); 20% reaches it."""
    key = (rig.name, 'sink')
    if key not in _LYING:
        body = next(o for o in rig.children if o.type == 'MESH')
        m = midline_profile(Surface(body), rig.data.bones['chest'].head_local.y)
        _LYING[key] = share * ((m[1] - m[0]) if m else 0.0)
    return _LYING[key]


def head_in_body(rig):
    """The share of the head's vertices that sit inside the torso, judged by distance to
    the posed back's bones against the torso's own radius round each (measured at rest).
    A tight curl can turn the head through the chest."""
    key = (rig.name, 'radii')
    body = next(o for o in rig.children if o.type == 'MESH')
    names = {g.index: g.name for g in body.vertex_groups}
    b = rig.data.bones

    def seg_dist(p, a, c):
        ab = c - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-12, ab.dot(ab))))
        return (a + ab * t - p).length

    def top(v):
        return names[max(v.groups, key=lambda g: g.weight).group] if v.groups else None
    if key not in _LYING:
        radii = {}
        for n in TORSO:
            ds = sorted(seg_dist(body.matrix_world @ v.co, b[n].head_local, b[n].tail_local) for v in body.data.vertices if top(v) == n)
            radii[n] = ds[len(ds) // 2] if ds else 0.0
        _LYING[key] = radii
    radii = _LYING[key]
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    pb = rig.pose.bones
    segs = [(pb[n].head, pb[n].tail, radii[n]) for n in TORSO]
    head = [ev.matrix_world @ ve.co for v, ve in zip(body.data.vertices, ev.data.vertices) if top(v) in ('head', 'jaw')]
    inside = sum(1 for p in head if any(seg_dist(p, a, c) < 0.75 * r for a, c, r in segs))
    return inside / max(1, len(head))


def _key(rig, controls, spec, pelvis, legs, plant, sink=0.0):
    pose_axial(rig, spec, pelvis)
    G = girdles(rig)
    legs = _clamp_legs(controls, legs)
    return {'spec': {k: tuple(v) for k, v in spec.items()}, 'pelvis': Vector(pelvis), 'legs': legs, 'sink': sink,
            'local': {leg: {k: G[girdle_of(leg)].inverted() @ v for k, v in pts.items()} for leg, pts in legs.items()},
            'girdle': plant}


def _mix_key(a, b, f):
    """A key `f` of the way from key a to key b (every field interpolated)."""
    lerp = lambda x, y: x + (y - x) * f
    names = set(a['spec']) | set(b['spec'])
    z = (0.0, 0.0, 0.0)
    return {'spec': {n: tuple(lerp(p_, q_) for p_, q_ in zip(a['spec'].get(n, z), b['spec'].get(n, z))) for n in names},
            'pelvis': a['pelvis'].lerp(b['pelvis'], f), 'sink': lerp(a.get('sink', 0.0), b.get('sink', 0.0)),
            'legs': {leg: {k: v.lerp(b['legs'][leg][k], f) for k, v in pts.items()} for leg, pts in a['legs'].items()},
            'local': {leg: {k: v.lerp(b['local'][leg][k], f) for k, v in pts.items()} for leg, pts in a['local'].items()},
            'girdle': lerp(a['girdle'], b['girdle'])}


def _stack(rig, controls, legs, side):
    """Lying on its side, the upper hind leg falls onto the lower one. Carried round with
    the rolled hips it stood up in the air instead."""
    top, bottom = ('HL', 'HR') if side > 0 else ('HR', 'HL')
    b = rig.data.bones
    width = (b['thigh.L'].head_local - b['thigh.R'].head_local).length
    legs = _clamp_legs(controls, legs)
    out = dict(legs)
    out[top] = {k: v + Vector((0, -0.04 * width, (0.6 if k == 'joint' else 0.5) * width)) for k, v in legs[bottom].items()}
    return out


def _tail_flat(rig, curve=8.0, side=1, base=0.0, root_z=None, radius=0.0):
    """Tail bones lying along the ground, curving to one side (`curve` degrees a bone,
    from `base`). From a root `root_z` high it comes down over as many bones as it takes
    to lie on the ground at its own thickness (`radius`): a fixed droop on the first bone
    left a short-boned tail floating flat in the air, a ring standing off the floor."""
    import math
    spec = {}
    fall = (root_z - radius) if root_z is not None else 0.0
    tails = tail_bones(rig)
    pts = [rig.data.bones[tails[0]].head_local] + [rig.data.bones[n].tail_local for n in tails]
    for k, n in enumerate(tails):
        bone = rig.data.bones[n]
        # the tail's own direction here, along a chord over three bones: a fitted tail can
        # zigzag (the cat's fur fooled the trace) while the skin runs smooth, and turning a
        # bone that points up at rest to lie flat tips its stretch of skin down
        a, c = pts[max(0, k - 1)], pts[min(len(pts) - 1, k + 2)]
        d = (c - a).normalized()
        e = math.degrees(math.asin(max(-1, min(1, d.z))))
        if fall > 1e-4:
            target = -min(55.0, math.degrees(math.asin(min(1.0, fall / bone.length))))
            fall -= bone.length * math.sin(math.radians(-target))
        else:
            target = 0.0
        spec[n] = (base - side * curve * (k + 1), target - e, 0.0)
    return spec


def _tail_down(rig, controls, spec, pel, **kw):
    """Lay the tail on the ground from where its root is in this pose."""
    tails = tail_bones(rig)
    if not tails:
        return spec
    pose_axial(rig, spec, pel)
    bpy.context.view_layer.update()
    root = rig.pose.bones[tails[0]].head.z
    hind = controls.get('HL') or next(iter(controls.values()))
    radius = max(hind['rest']['paw'].z, 0.035 * hind['length'])
    spec = dict(spec)
    spec.update(_tail_flat(rig, root_z=root, radius=radius, **kw))
    return spec


CURL_TURNS = {'pelvis': -45, 'spine.1': -15, 'spine.2': 20, 'spine.3': 52, 'chest': 80, 'neck.1': 128, 'neck.2': 172, 'head': 200}
# the head in the curl: pitch (degrees, + nose down), roll onto the cheek, a further turn
# into the ring (tuck), and how much of the head may press into the body (press). Nose
# down and turned in: the eyes are open (no lids), and a face lying out of the ring
# looking up showed them (Tonio); from above only the crown and ears show now. A tighter
# tuck (40 degrees, press 0.08) buried the dog's muzzle in its own hind leg.
CURL_HEAD = dict(pitch={'neck.1': 8, 'neck.2': 12, 'head': 0}, roll=85, tuck=25.0, press=0.03)
# (the neck along the floor and the head resting on its cheek: "a dog often sleeps with its
# head and neck flat on the ground", Tonio; the cheek down hides one eye, the turn into
# the ring the other)


def circle_radius(rig):
    """The circle a dog or cat walks before lying down: turning in its own spot, about
    half its body (nose to tail root) across the radius."""
    b = rig.data.bones
    return 0.5 * (b['head'].tail_local - b['pelvis'].tail_local).length


def circle_turns(rig, R, side=1, look=15.0, follow=1.0):
    """Each axial bone's heading when the body follows a circle of radius R: every bone
    turns by `follow` of its own length over R from the one before, forward from the hips
    along the back and neck, back from them along the tail; the head looks a little
    further in. With `follow` 1 the hips and shoulders both ride on the circle, over the
    feet; the circle's size sets how much the body bends.)"""
    import math
    b = rig.data.bones
    turns = {'pelvis': 0.0}
    acc = 0.0
    for n in AXIAL[1:]:
        acc += follow * math.degrees(b[n].length / R)
        turns[n] = side * acc
    turns['head'] += side * look
    acc = 0.0
    for n in tail_bones(rig):
        acc += follow * math.degrees(b[n].length / R)
        turns[n] = -side * acc
    return turns


def _with_turns(spec, turns, scale=1.0):
    out = dict(spec)
    for n, h_ in turns.items():
        H, P, R = out.get(n, (0.0, 0.0, 0.0))
        out[n] = (H + scale * h_, P, R)
    return out


def lying_keys(rig, controls, side=1):
    """The key poses between standing and curled up asleep, measured on this rig:
    stand, sit, down (lying on the chest and belly, forearms flat ahead, hind legs
    folded under), rolled (onto one hip, the hind legs fallen to the side) and curl (the
    back, neck and tail bent round in a ring in the ground's plane, the legs inside it,
    the head down on the ground). `side` 1 rolls onto the right hip and curls to the
    left, the legs inside the ring. Cached per rig."""
    import math
    key = (rig.name, side)
    if key in _LYING:
        return _LYING[key]
    b = rig.data.bones
    pb = rig.pose.bones
    reset_pose(rig)
    stand_still(controls)
    rest_legs = {leg: {k: c['rest'][k].copy() for k in ('joint', 'paw', 'toe')} for leg, c in controls.items()}
    rest_pelvis = b['pelvis'].head_local.copy()
    K = {'stand': _key(rig, controls, {}, rest_pelvis, rest_legs, 0.0)}

    # sit: the body pivots up about the shoulder joints until the hips are near the
    # ground (as pose_sit), the head kept level; hind legs folded, hocks flat
    pivot = (b['upper_arm.L'].head_local + b['upper_arm.R'].head_local) / 2
    hip = (b['thigh.L'].head_local + b['thigh.R'].head_local) / 2
    d = hip - pivot
    theta = math.degrees(math.atan2(d.z, d.y) + math.asin(max(-1, min(1, (pivot.z - 0.28 * hip.z) / Vector((0, d.y, d.z)).length))))
    from mathutils import Matrix
    spec = {n: (0.0, -theta, 0.0) for n in AXIAL[:5]}
    spec.update({'neck.1': (0.0, -0.45 * theta, 0.0), 'neck.2': (0.0, -0.25 * theta, 0.0), 'head': (0.0, 0.0, 0.0)})
    spec.update({n: (-side * 9.0 * (k + 1), -theta + 22 + 6 * k, 0.0) for k, n in enumerate(tail_bones(rig))})
    pel = pivot + Matrix.Rotation(math.radians(-theta), 3, 'X') @ (rest_pelvis - pivot)
    pose_axial(rig, spec, pel)
    bpy.context.view_layer.update()
    legs = {leg: dict(v) for leg, v in rest_legs.items()}
    for s_, sx in (('L', 1), ('R', -1)):
        c = controls[f'H{s_}']
        r = c['rest']
        hp = pb[f'thigh.{s_}'].head.copy()
        meta = (r['joint'] - r['paw']).length
        toe = (r['toe'] - r['paw']).length
        hock = Vector((hp.x * 0.85, hp.y + 0.15 * meta, r['paw'].z))  # under the hip, not outside it
        paw = hock + Vector((-0.04 * sx * meta, -meta, 0))
        legs[f'H{s_}'] = {'joint': hock, 'paw': paw, 'toe': paw + Vector((0, -toe, -0.3 * r['paw'].z))}
    K['sit'] = _key(rig, controls, spec, pel, legs, 0.0)

    # down: level, lowered onto the chest and belly; the neck a little lower, the head
    # level; the tail along the ground
    spec = {'neck.1': (0.0, 10.0, 0.0), 'neck.2': (0.0, 4.0, 0.0), 'head': (0.0, 0.0, 0.0)}
    spec.update(_tail_flat(rig, side=side))
    sink = sink_depth(rig)
    pel = _settled(rig, controls, spec, rest_pelvis, rest_legs, -sink)
    spec = _tail_down(rig, controls, spec, pel, side=side)
    pose_axial(rig, spec, pel)
    bpy.context.view_layer.update()
    legs = {}
    for s_, sx in (('L', 1), ('R', -1)):
        # forelegs: the elbow down on the ground behind the shoulder, the forearm flat
        # ahead, the paw flat
        c = controls[f'F{s_}']
        up, mid, low, dig = c['bones']
        l1, l2, lh, lf = (b[n].length for n in (up, mid, low, dig))
        f = _floor(c)
        sh = pb[up].head.copy()
        dz = sh.z - f['joint']
        back = math.sqrt(max(0.0, l1 * l1 - dz * dz))
        elbow = Vector((sh.x, sh.y + back, f['joint']))
        wrist = elbow + Vector((0, -0.97 * l2, 0))
        paw = Vector((wrist.x, wrist.y - lh, f['paw']))
        legs[f'F{s_}'] = {'joint': wrist, 'paw': paw, 'toe': Vector((paw.x, paw.y - lf, f['toe']))}
        # hind legs folded under: the hock on the ground beside and a little behind the
        # hip, the foot flat forward along the belly, the stifle forward
        c = controls[f'H{s_}']
        up, mid, low, dig = c['bones']
        lt, ls, lm, lo = (b[n].length for n in (up, mid, low, dig))
        f = _floor(c)
        hp = pb[up].head.copy()
        hock = Vector((hp.x + sx * 0.25 * abs(hp.x), hp.y + 0.12 * (lt + ls), f['joint']))
        reach = (hock - hp).length
        if reach > 0.95 * (lt + ls):
            hock = hp + (hock - hp) * (0.95 * (lt + ls) / reach)
        paw = Vector((hock.x, hock.y - lm, f['paw']))
        legs[f'H{s_}'] = {'joint': hock, 'paw': paw, 'toe': Vector((paw.x, paw.y - lo, f['toe']))}
    K['down'] = _key(rig, controls, spec, pel, legs, 0.0, sink)
    G_down = girdles(rig)
    # the circle's bend, standing and lying on the chest: where a curl-up comes from
    # (the same bend, head look and tail as the circle walk's, so it hands over cleanly)
    body_bend = circle_turns(rig, circle_radius(rig), side, look=8.0)
    for name, base, legs0, G0, pl in (('bend', K['stand'], K['stand']['legs'], None, 0.0), ('down_bend', K['down'], K['down']['legs'], G_down, 0.0)):
        sp = _with_turns(base['spec'], body_bend)
        reset_pose(rig)
        pose_axial(rig, base['spec'], base['pelvis'])
        G_from = girdles(rig)
        pose_axial(rig, sp, base['pelvis'])
        K[name] = _key(rig, controls, sp, base['pelvis'], _carry(legs0, G_from, girdles(rig)), pl, base.get('sink', 0.0))
    pose_axial(rig, spec, pel)

    # rolled onto the hip: the hips most, less up the back, the chest only a little,
    # the head upright; the legs carried round with their girdles
    # The WHOLE body onto its side. A dog's or cat's chest is a deep narrow keel: with only
    # the hips rolled (72 at the pelvis, 18 at the chest) the chest stayed upright, keel
    # down, and the curl bulged underneath with a flat back on top (Tonio, edge on: "flatter
    # on top, which is nuts"). Rolling less made it worse. Lying on its side the keel is
    # sideways: low and wide on the floor, the ribcage domed on top.
    rolls = {'pelvis': 80, 'spine.1': 78, 'spine.2': 75, 'spine.3': 72, 'chest': 68, 'neck.1': 60, 'neck.2': 55, 'head': 0}
    spec = _with_turns(K['down']['spec'], {n: 0.6 * side * v for n, v in CURL_TURNS.items()})
    for n, r_ in rolls.items():
        H, P, R = spec.get(n, (0.0, 0.0, 0.0))
        spec[n] = (H, P, side * r_)
    pose_axial(rig, spec, pel)
    legs = _carry(K['down']['legs'], G_down, girdles(rig))
    pel = _settled(rig, controls, spec, pel, _clamp_legs(controls, legs), -sink)
    spec = _tail_down(rig, controls, spec, pel, curve=18.0, side=side, base=side * -25.0)
    pose_axial(rig, spec, pel)
    legs = _stack(rig, controls, _carry(K['down']['legs'], G_down, girdles(rig)), side)
    K['rolled'] = _key(rig, controls, spec, pel, legs, 1.0, sink)
    G_rolled = girdles(rig)

    # curl: the ring, turning about the vertical from the tail's tip to the nose; the head
    # lying on its cheek, nose a little down, and lowered onto the ground
    # (tighter than a first try, whose nose stopped short of the hind legs: tucked up,
    # nose to tail, is how a sleeping dog or cat lies)
    turns = dict(CURL_TURNS)
    turns['head'] += CURL_HEAD['tuck']
    pitch = CURL_HEAD['pitch']
    spec = dict(K['rolled']['spec'])
    for n, h_ in turns.items():
        H, P, R = spec.get(n, (0.0, 0.0, 0.0))
        spec[n] = (side * h_, pitch.get(n, P), R if n != 'head' else side * CURL_HEAD['roll'])
    spec.update(_tail_flat(rig, curve=34.0, side=side, base=side * -50.0))
    pose_axial(rig, spec, pel)
    legs = _carry(K['rolled']['legs'], G_rolled, girdles(rig))
    pel = _settled(rig, controls, spec, pel, _clamp_legs(controls, legs), -sink)
    spec = _tail_down(rig, controls, spec, pel, curve=34.0, side=side, base=side * -50.0)
    # the head down until it rests on the ground (a little into it, like the body): lower
    # the neck, measure, again (the chest stays up on the breastbone, so the neck may have
    # far to go: enough steps)
    def rest_head(spec):
        rest_z = -0.3 * sink
        for _ in range(14):
            pose_axial(rig, spec, pel)
            low = lowest_of(rig, ('head', 'jaw'))
            if low is None or abs(low - rest_z) < 0.004:
                break
            step = max(-25, min(25, math.degrees(math.atan2(low - rest_z, 0.4 * c_len(rig)))))
            for n, w_ in (('neck.1', 0.6), ('neck.2', 0.4)):
                H, P, R = spec[n]
                spec[n] = (H, P + w_ * step, R)
        return spec
    spec = rest_head(spec)
    # never through its own chest: turn the head back out until it lies against the body
    for _ in range(8):
        if head_in_body(rig) < CURL_HEAD['press']:
            break
        for n, d_ in (('head', 14), ('neck.2', 9), ('neck.1', 4)):
            H, P, R = spec[n]
            spec[n] = (H - side * d_, P, R)
        spec = rest_head(spec)
    pose_axial(rig, spec, pel)
    G_curl = girdles(rig)
    legs = _carry(K['rolled']['legs'], G_rolled, G_curl)
    # forelegs tucked, not stretched out ahead: the elbow under the shoulder, the forearm
    # folded back under the chest, the paw curled (written in the chest's rest frame and
    # carried with it)
    for s_ in 'LR':
        c = controls[f'F{s_}']
        up, mid, low, dig = c['bones']
        l1, l2, lh, lf = (b[n].length for n in (up, mid, low, dig))
        sh0 = b[up].head_local
        wrist = sh0 + Vector((0, -0.25 * l2, -0.9 * l1))
        paw = wrist + Vector((0, 0.55 * lh, -0.55 * lh))
        toe = paw + Vector((0, 0.7 * lf, -0.2 * lf))
        legs[f'F{s_}'] = {k: G_curl['chest'] @ v for k, v in (('joint', wrist), ('paw', paw), ('toe', toe))}
    K['curl'] = _key(rig, controls, spec, pel, legs, 1.0, sink)
    # the start of falling over onto the hip: a little of the way, so the roll begins
    # slowly and then drops (a body tipping over speeds up as it goes)
    K['tip'] = _mix_key(K['down_bend'], K['rolled'], 0.18)
    reset_pose(rig)
    stand_still(controls)
    _LYING[key] = K
    return K


_LYING = {}


def mono(t, ts, vs):
    """Monotone cubic through (ts, vs): flows through the keys without stopping at each
    and never overshoots one (a paw stays out of the floor), still at the two ends."""
    n = len(ts)
    if t <= ts[0]:
        return vs[0]
    if t >= ts[-1]:
        return vs[-1]
    d = [(vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i]) for i in range(n - 1)]
    m = [0.0] * n
    for i in range(1, n - 1):
        if d[i - 1] * d[i] > 0:
            m[i] = (d[i - 1] + d[i]) / 2
            lim = 3 * min(abs(d[i - 1]), abs(d[i]))
            m[i] = max(-lim, min(lim, m[i]))
    for i in range(n - 1):
        if t <= ts[i + 1]:
            h = ts[i + 1] - ts[i]
            return hermite(vs[i], vs[i + 1], m[i] * h, m[i + 1] * h, (t - ts[i]) / h)
    return vs[-1]


def pose_through(rig, controls, K, seq, t, lag=None, turn=0.0, pivot=None):
    """Pose the rig at `t` seconds along `seq`, a list of (seconds, key name), through
    the keys of lying_keys. Every angle and position flows through the keys (mono); the
    legs are interpolated on the ground while the body is upright (planted paws stay
    planted) and with their hips and shoulders once it rolls (they swing round with the
    body), blended between. `lag` gives a group of bones its own time offset: the head
    comes down last and goes up first. `turn` (degrees) carries the whole pose round the
    vertical through `pivot`, as a body still walking a circle is carried."""
    import math
    from mathutils import Matrix
    lag = lag or {}
    Rz = Matrix.Rotation(math.radians(turn), 3, 'Z')
    pv = Vector(pivot) if pivot is not None else Vector((0, 0, 0))
    ts = [s for s, _ in seq]
    keys = [K[n] for _, n in seq]
    names = set()
    for k in keys:
        names.update(k['spec'])
    spec = {}
    for n in names:
        tt = t - lag.get('head', 0.0) if n in HEAD_GROUP else t - lag.get('tail', 0.0) if n.startswith('tail.') else t
        spec[n] = tuple(mono(tt, ts, [k['spec'].get(n, (0.0, 0.0, 0.0))[i] for k in keys]) for i in range(3))
    pel = Vector(tuple(mono(t, ts, [k['pelvis'][i] for k in keys]) for i in range(3)))
    if turn:
        spec = {n: (H + turn, P, R) for n, (H, P, R) in spec.items()}
        for n in list(AXIAL) + list(tail_bones(rig)):  # bones a key leaves out turn too
            if n in rig.pose.bones:
                spec.setdefault(n, (turn, 0.0, 0.0))
        pel = pv + Rz @ (pel - pv)
    pose_axial(rig, spec, pel)
    G = girdles(rig)
    wg = mono(t, ts, [k['girdle'] for k in keys])
    legs = {}
    for leg in controls:
        legs[leg] = {}
        for p in ('joint', 'paw', 'toe'):
            world = Vector(tuple(mono(t, ts, [k['legs'][leg][p][i] for k in keys]) for i in range(3)))
            if turn:
                world = pv + Rz @ (world - pv)
            local = Vector(tuple(mono(t, ts, [k['local'][leg][p][i] for k in keys]) for i in range(3)))
            legs[leg][p] = world.lerp(G[girdle_of(leg)] @ local, wg)
    _set_legs(controls, _clamp_legs(controls, legs))
    poles_follow(rig, controls, G)
    # never through the floor on the way: lift the body if the torso dips below it
    allowed = mono(t, ts, [k.get('sink', 0.0) for k in keys])  # lying keys settle into the floor
    low = lowest_of(rig, TORSO)
    if low is not None and low < -allowed - 0.002:
        pose_axial(rig, spec, pel + Vector((0, 0, -allowed - low)))
        poles_follow(rig, controls)
    if LEVEL_FEET:  # flat while they stand; a lying body's legs fall as they fall
        level_feet(rig, controls, on=max(0.0, min(1.0, 1 - wg)), yaw=turn)
    return spec


def _asleep(rig, t, side, amp=1.0):
    """What a sleeper does on top of the pose: slow breaths, an ear that twitches once,
    the tail's tip stirring."""
    import math
    pb = rig.pose.bones
    layer_breath(rig, t, rate=2, amp=1.4 * amp)
    twitch = math.exp(-((t - 0.55) / 0.015) ** 2)
    e = 'ear.L.1' if side > 0 else 'ear.R.1'
    if e in pb:
        world_rotation(pb[e], (0, 1, 0), 15 * twitch * amp, add=True)
    tails = tail_bones(rig)
    if tails:
        stir = math.exp(-((t - 0.3) / 0.06) ** 2) * math.sin(2 * math.pi * 3 * (t - 0.3))
        world_rotation(pb[tails[-1]], (0, 0, 1), 12 * stir * amp, add=True)


def pose_curl(rig, controls, t, timing=None, side=1):
    """Curled up asleep (the `curl` key of lying_keys): the back and neck bent round in a
    ring on the ground, the hips rolled onto one side with the hind legs fallen inside
    the ring, the forelegs inside it too, the head down on the ground, the tail wrapped
    round. Slow breathing, one ear twitch, the tail tip stirs. Loops."""
    reset_pose(rig)
    K = lying_keys(rig, controls, side)
    pose_through(rig, controls, K, [(0.0, 'curl')], 0.0)
    _asleep(rig, t, side)


def snapshot(rig, controls):
    """Everything a pose sets: each bone's rotation and location, each leg's targets and
    knee guide. For blending two poses."""
    pb = rig.pose.bones
    return {'bones': {p.name: (p.location.copy(), p.rotation_quaternion.copy()) for p in pb},
            'legs': {leg: {k: c[k].location.copy() for k in ('joint', 'paw', 'toe', 'pole') if k in c} for leg, c in controls.items()},
            'level': {(leg, k): (pb[n].constraints[LEVEL].influence, c[k].rotation_quaternion.copy())
                      for leg, c in controls.items() for k, n in (('level.low', c['bones'][2]), ('level.dig', c['bones'][3])) if k in c}}


def apply_blend(rig, controls, A, B, w):
    """Set the pose `w` of the way from snapshot A to snapshot B. `w` may be a function of
    a bone's name (or a leg's, FL..HR) for a blend that moves one end of the body first."""
    pb = rig.pose.bones
    wf = w if callable(w) else (lambda _n: w)
    for n, (la, qa) in A['bones'].items():
        lb, qb = B['bones'][n]
        if qa.dot(qb) < 0:  # a full turn comes back as the negated quaternion: go the short way
            qb = -qb
        pb[n].rotation_mode = 'QUATERNION'
        pb[n].location = la.lerp(lb, wf(n))
        pb[n].rotation_quaternion = qa.slerp(qb, wf(n))
    for leg, c in controls.items():
        for k, v in A['legs'][leg].items():
            c[k].location = v.lerp(B['legs'][leg][k], wf(leg))
        for k, n in (('level.low', c['bones'][2]), ('level.dig', c['bones'][3])):
            if k in c:
                (ia, qa), (ib, qb) = A['level'][leg, k], B['level'][leg, k]
                # the pose that has none (influence 0) says nothing about which way is level
                c[k].rotation_quaternion = qa if not ib else qb if not ia else qa.slerp(qb, wf(leg))
                pb[n].constraints[LEVEL].influence = ia + (ib - ia) * wf(leg)


FRONT_PARTS = ('chest', 'neck', 'head', 'jaw', 'ear', 'eye', 'shoulder', 'scapula', 'upper_arm', 'forearm', 'hand', 'finger', 'FL', 'FR')
HIND_PARTS = ('pelvis', 'spine.1', 'hip', 'thigh', 'shin', 'foot', 'toe', 'tail', 'HL', 'HR')


def body_end(name):
    """'front', 'hind' or 'mid' for a bone or leg name (for blends that lead with one end)."""
    if any(k in name for k in FRONT_PARTS):
        return 'front'
    if any(k in name for k in HIND_PARTS):
        return 'hind'
    return 'mid'


def pose_circle(rig, controls, tau, R, side=1, kind='walk', pace=0.8):
    """Walking round a circle of radius R (to the left for side 1), `tau` seconds in: the
    straight walk bent onto the circle. A point of the ground a foot stands on maps to
    one point of the circle, so planted feet stay planted (the inner feet take shorter
    steps); the body turns with the path and its back bends with it. `pace` slows the
    walk, cycle and speed together, so the feet still do not skate. Returns the angle
    turned so far (degrees)."""
    import math
    from mathutils import Matrix
    L = sum(c['length'] for c in controls.values()) / len(controls)
    T = gait_timing(kind, L)
    v = T['speed'] * pace
    phase = (tau * pace / T['cycle']) % 1.0
    pose_gait(rig, controls, kind, phase, T)
    d = v * tau  # distance walked
    y0 = rig.data.bones['pelvis'].head_local.y  # the path runs through the hips' rest place
    C = Vector((side * R, y0, 0))

    def bend(p):
        u = d - (p.y - y0)  # how far along the path this point of the ground is
        rot = Matrix.Rotation(side * u / R, 3, 'Z')
        q = C + rot @ (Vector((p.x, y0, 0)) - C)
        return Vector((q.x, q.y, p.z))

    pb = rig.pose.bones
    turns = circle_turns(rig, R, side, look=8.0)
    for n, h_ in turns.items():
        if n == 'pelvis':
            continue
        world_rotation(pb[n], (0, 0, 1), h_ - turns.get(rig.data.bones[n].parent.name, 0.0), add=True)
    bpy.context.view_layer.update()
    # the body: carried round the circle with its hips
    hip = pb['pelvis'].head.copy()
    theta = side * (d - (hip.y - y0)) / R
    M = Matrix.Translation(bend(hip)) @ Matrix.Rotation(theta, 4, 'Z') @ Matrix.Translation(-hip)
    pb['pelvis'].matrix = M @ pb['pelvis'].matrix
    for c in controls.values():
        u = d - (c['paw'].location.y - y0)
        for k in ('level.low', 'level.dig'):
            if k in c:  # a foot held level turns with the path under it
                c[k].rotation_quaternion = Matrix.Rotation(side * u / R, 3, 'Z').to_quaternion() @ c[k].rotation_quaternion
        for k in ('joint', 'paw', 'toe'):
            c[k].location = bend(c[k].location)
    poles_follow(rig, controls)
    return math.degrees(theta)


def circle_seconds(rig, controls, turns=1.0, side=1, pace=0.8):
    """How long the circle walk takes to go round `turns` times."""
    import math
    L = sum(c['length'] for c in controls.values()) / len(controls)
    return turns * 2 * math.pi * circle_radius(rig) / (gait_timing('walk', L)['speed'] * pace)


# lying down: one circle, then down already bent round it, onto a hip, curled up tight
LIE_DOWN_AFTER = [(0.0, 'down_bend'), (0.45, 'tip'), (0.7, 'rolled'), (1.5, 'curl')]
LIE_DOWN_TAIL = 1.9  # seconds from down on the chest to the clip's end: the curl's key at 1.5
# leaves the head, which comes down 0.4 s behind the body, time to arrive (without it the
# clip ended off the sleep loop's first frame and popped)
LIE_DOWN_DIG = 1.5  # seconds of digging, the walk slowing to DIG_PACE of its pace
LIE_DOWN_SINK = 1.6  # seconds going down, still walking the circle (DIG_PACE to SINK_PACE)
DIG_PACE, SINK_PACE = 0.75, 0.6  # brisk: slower (0.6, 0.3) it turned too little while going
# down and read as stopping, then lowering
LIE_DOWN_DIGS = 3  # forepaw strokes, alternating
GET_UP = [(0.0, 'curl'), (0.3, 'curl'), (0.9, 'rolled'), (1.4, 'down'), (2.1, 'sit'), (2.8, 'stand')]
GET_UP_SECONDS = 3.0
SLEEP_SECONDS = 6.0  # one loop of pose_curl before TEMPO; the breaths line up with it


def lie_down_seconds(rig, controls):
    return _lie_down_times(rig, controls)['total']


def _lie_down_times(rig, controls):
    """When things happen in the lie-down (seconds): the walk slows from t1, digs, sinks
    from t2, is down at t3, curled at total. Its own clock keeps turning the body after
    it is down, easing to nothing as it curls, and reaches the circle's end exactly then:
    the heading the lying keys (and the sleep loop) have."""
    Tc = circle_seconds(rig, controls)
    A_, E_ = LIE_DOWN_DIG, LIE_DOWN_SINK
    # the clock's rate: 1 -> DIG_PACE while digging -> SINK_PACE going down -> 0 at the curl
    t1 = Tc - A_ * (1 + DIG_PACE) / 2 - E_ * (DIG_PACE + SINK_PACE) / 2 - LIE_DOWN_TAIL * SINK_PACE / 2
    return {'Tc': Tc, 't1': t1, 't2': t1 + A_, 't3': t1 + A_ + E_, 'total': t1 + A_ + E_ + LIE_DOWN_TAIL}


def _walk_clock(sec, T):
    """The circle walk's own time at `sec`: full pace, then slowing (see _lie_down_times)."""
    t1, A_, E_ = T['t1'], LIE_DOWN_DIG, LIE_DOWN_SINK
    if sec <= t1:
        return sec
    x = min(sec - t1, A_)
    tau = t1 + x - (1 - DIG_PACE) * x * x / (2 * A_)
    if sec > t1 + A_:
        y = min(sec - t1 - A_, E_)
        tau += DIG_PACE * y - (DIG_PACE - SINK_PACE) * y * y / (2 * E_)
    if sec > t1 + A_ + E_:
        z = min(sec - t1 - A_ - E_, LIE_DOWN_TAIL)
        tau += SINK_PACE * z - SINK_PACE * z * z / (2 * LIE_DOWN_TAIL)
    return tau


def _dig(rig, controls, s_, theta, side):
    """The burrow: forepaw strokes while circling, alternating (left first), each a reach
    forward through the air and a pull back along the ground, the head lowered over the
    spot. `s_` 0..1 through the digging, `theta` the body's heading (degrees) from
    pose_circle. Called after pose_circle, on its leg targets."""
    import math
    from mathutils import Matrix
    if not 0.0 < s_ < 1.0:
        return
    edge = min(s_, 1 - s_)  # eased in and out over the first and last 15%
    env = math.sin(math.pi * edge / 0.3) ** 2 if edge < 0.15 else 1.0
    i = min(LIE_DOWN_DIGS - 1, int(s_ * LIE_DOWN_DIGS))
    u = s_ * LIE_DOWN_DIGS - i
    leg = ('FL', 'FR')[i % 2]
    L = controls[leg]['length']
    reach, lift, air = 0.32 * L, 0.16 * L, 0.45
    if u < air:  # forward through the air
        w = smooth(u / air)
        dy, dz = -reach * w, lift * math.sin(math.pi * u / air)
    else:  # back along the ground, pressing
        w = smooth((u - air) / (1 - air))
        dy, dz = -reach * (1 - w), 0.0
    R = Matrix.Rotation(math.radians(theta), 3, 'Z')
    off = R @ Vector((0.0, dy, dz)) * env
    for k in ('joint', 'paw', 'toe'):
        controls[leg][k].location = controls[leg][k].location + off
    poles_follow(rig, controls)
    # the head down over the spot (+ about the body's side axis lowers the nose)
    ax = R @ Vector((1.0, 0.0, 0.0))
    pb = rig.pose.bones
    for n, d in (('neck.1', 14), ('neck.2', 8), ('head', 6)):
        if n in pb:
            world_rotation(pb[n], tuple(ax), d * env, add=True)


def pose_lie_down(rig, controls, t, timing=None, side=1):
    """Standing to curled up asleep, once, in one motion, the way dogs and cats do it: a
    tight circle, the back bent round it; slowing, digging a burrow with the forepaws as it
    turns, head down over the spot; going down while STILL WALKING the circle, hind end
    first, curved the whole way; down on its chest as the circle closes; falling over
    sideways onto its side; curling up tight. Ends on the first frame of the sleep loop
    (pose_curl), breathing in step with it.

    (Tonio: curved as it lies down, never "walking in a curve, then stopping straight,
    lying down, and curling"; it nests on the way down, digging a small burrow; near the
    end it falls over sideways; a simpler but subtler transition.)"""
    import math
    reset_pose(rig)
    K = lying_keys(rig, controls, side)
    T = _lie_down_times(rig, controls)
    sec = t * T['total']
    x = (sec - T['t2']) / (T['t3'] - T['t2'])  # 0..1 going down
    lead = {'hind': smooth(min(1.0, max(0.0, x / 0.7))), 'mid': smooth(min(1.0, max(0.0, (x - 0.15) / 0.7))),
            'front': smooth(min(1.0, max(0.0, (x - 0.3) / 0.7)))}
    # the lying keys are carried round the circle with the walk, so it turns as it goes
    # down and on through falling over (blended into a still pose, the motion died as soon
    # as the pose took over: down in half a second, then lying still)
    R_ = circle_radius(rig)
    L_ = sum(c['length'] for c in controls.values()) / len(controls)
    v_ = gait_timing('walk', L_)['speed'] * 0.8  # pose_circle's pace
    tau = _walk_clock(sec, T)
    turn = side * math.degrees(v_ * (tau - T['Tc']) / R_)
    pivot = (side * R_, rig.data.bones['pelvis'].head_local.y, 0.0)
    if x < 1.0:
        theta = pose_circle(rig, controls, tau, R_, side)
        _dig(rig, controls, (sec - (T['t1'] + 0.2)) / (LIE_DOWN_DIG + 0.3), theta, side)
        bpy.context.view_layer.update()
        A = snapshot(rig, controls)
        # it sets off from standing: the first half second eases from the standing key
        w0 = smooth(min(1.0, sec / 0.6))
        if w0 < 1.0:
            reset_pose(rig)
            pose_through(rig, controls, K, [(0.0, 'stand')], 0.0)
            A = (apply_blend(rig, controls, snapshot(rig, controls), A, w0), snapshot(rig, controls))[1]
    if x > 0.0:
        reset_pose(rig)
        pose_through(rig, controls, K, [(T['t3'] + s_, n) for s_, n in LIE_DOWN_AFTER], sec, lag={'head': 0.4, 'tail': 0.2},
                     turn=turn, pivot=pivot)
        B = snapshot(rig, controls)
    if 0.0 < x < 1.0:
        apply_blend(rig, controls, A, B, lambda n: lead[body_end(n)])
        poles_follow(rig, controls)
    amp = smooth(min(1.0, max(0.0, (sec - T['t3']) / 1.5)))
    layer_breath(rig, (sec - T['total']) / SLEEP_SECONDS, rate=2, amp=1.4 * amp)


def pose_get_up(rig, controls, t, timing=None, side=1):
    """Curled up asleep to standing, once: the head comes up first, the body uncurls and
    rolls up onto its chest, pushes up on the forelegs into a sit, and the hind end rises
    last (a dog gets up front first). Starts on the sleep loop's first frame."""
    reset_pose(rig)
    K = lying_keys(rig, controls, side)
    sec = t * GET_UP_SECONDS
    pose_through(rig, controls, K, GET_UP, sec, lag={'head': -0.3, 'tail': -0.1})
    amp = 1 - smooth(min(1.0, sec / 1.2))
    layer_breath(rig, sec / SLEEP_SECONDS, rate=2, amp=1.4 * amp)


# ---------------------------------------------------------------- attack, take hit, die

def _legs_of(K, name):
    return {leg: dict(v) for leg, v in K[name]['legs'].items()}


def _moved(legs, which, d):
    out = {leg: dict(v) for leg, v in legs.items()}
    for leg in which:
        out[leg] = {k: v + d for k, v in out[leg].items()}
    return out


def action_keys(rig, controls, side=1):
    """Key poses for the one-shot clips, on top of lying_keys (stand, down): written as
    world turns per bone (pose_axial) and the hips' shift from standing, the feet planted
    unless a key moves them. Cached per rig."""
    import math
    key = (rig.name, side, 'action')
    if key in _LYING:
        return _LYING[key]
    K = dict(lying_keys(rig, controls, side))
    b = rig.data.bones
    L = sum(c['length'] for c in controls.values()) / len(controls)
    H0 = K['stand']['pelvis']
    stand = _legs_of(K, 'stand')
    F, Hd = ('FL', 'FR'), ('HL', 'HR')
    s = side

    def key_(spec, shift, legs, plant=0.0):
        reset_pose(rig)
        return _key(rig, controls, spec, H0 + Vector(shift) * L, legs, plant)

    # take hit (from ahead): thrown back onto the haunches, the head jerked up and away,
    # then a small rebound past standing
    K['hit'] = key_({'pelvis': (0, -3, 0), 'spine.1': (0, -4, 0), 'spine.2': (0, -6, 0), 'spine.3': (-3 * s, -9, -3 * s),
                     'chest': (-5 * s, -12, -5 * s), 'neck.1': (-14 * s, -26, 0), 'neck.2': (-20 * s, -18, 0),
                     'head': (-24 * s, -14, -10 * s)}, (0.0, 0.07, -0.05), stand)
    K['hit_back'] = key_({'chest': (2 * s, 4, 1 * s), 'neck.1': (5 * s, 8, 0), 'neck.2': (5 * s, 5, 0), 'head': (6 * s, 4, 3 * s)},
                         (0.0, -0.015, 0.0), stand)

    # attack, a lunge and bite. It was too small to read (Tonio: the attack barely moved;
    # the body went 4 cm back and 13 cm forward), so it is now sized like a dog's: coil
    # back and low, the forepaws planted ahead and the front lower than the rump (a
    # licensed reference's play bow pulls the body back 28 cm and drops the chest 21),
    # the head low and turned up to keep its aim; spring, the hind legs driving the body
    # forward and the forepaws off the ground, reaching; land on them with the head
    # thrust down and forward into the bite; a shake (a layer in pose_attack); hop back.
    K['atk_gather'] = key_({'pelvis': (0, 3, 0), 'spine.2': (0, 3, 0), 'spine.3': (0, 3, 0), 'chest': (0, 5, 0),
                            'neck.1': (0, 22, 0), 'neck.2': (0, 8, 0), 'head': (0, -16, 0)},
                           (0.0, 0.4, -0.15), stand)
    # (the body stretched long, the forelegs reaching well ahead of the shoulders and up,
    # the neck thrust forward level, not raised: a dog going for something, not rearing)
    K['atk_lunge'] = key_({'pelvis': (0, -5, 0), 'spine.2': (0, -5, 0), 'chest': (0, -8, 0), 'neck.1': (0, 10, 0), 'neck.2': (0, 8, 0),
                           'head': (0, -4, 0)}, (0.0, -0.95, 0.09), _moved(stand, F, Vector((0, -1.3 * L, 0.38 * L))))
    # (the hind feet hop in after the forefeet land: left planted, they stretched the
    # body out long behind it, a dog stretching, not one that had sprung)
    K['atk_land'] = key_({'pelvis': (0, 1, 0), 'chest': (0, 5, 0), 'neck.1': (0, 28, 0), 'neck.2': (0, 14, 0), 'head': (0, 10, 0)},
                         (0.0, -1.0, -0.04), _moved(_moved(stand, F, Vector((0, -1.2 * L, 0))), Hd, Vector((0, -0.6 * L, 0))))
    K['atk_back'] = key_({'chest': (0, 2, 0), 'neck.1': (0, 10, 0)}, (0.0, -0.4, 0.0),
                         _moved(_moved(stand, F, Vector((0, -0.55 * L, 0.14 * L))), Hd, Vector((0, -0.3 * L, 0.06 * L))))

    # attack, a swipe (cat), sized like the bite (it moved the body 1 cm and the paw 9 and
    # read as nothing): crouch back and low, the weight over the other three legs, one
    # forepaw raised in front of the chest. Keep the raise under about 0.6 of the leg
    # above where the shoulder is: the crouch lowers the shoulder, so a paw raised from
    # the stand ends near shoulder height, the leg's solve flips and the skin tears open
    # in shards (drawn up to the chin it did; the size goes into the body and the strike);
    # strike it out and down a long way, the chest turning
    # with it and the weight thrown after it; slap it down; a second, quicker strike from
    # half way; draw it back and stand. Ears flat and the tail lashing are layers in
    # pose_attack.
    paw = 'FL' if side > 0 else 'FR'
    K['sw_gather'] = key_({'pelvis': (0, 3, -3 * s), 'spine.3': (0, 3, 0), 'chest': (5 * s, 4, 10 * s), 'neck.1': (0, 18, 0), 'neck.2': (0, 6, 0),
                           'head': (0, -12, 0)}, (-0.04 * s, 0.25, -0.18), _moved(stand, (paw,), Vector((0, -0.35 * L, 0.42 * L))))
    K['sw_strike'] = key_({'pelvis': (0, 0, 2 * s), 'chest': (-8 * s, 6, -8 * s), 'neck.1': (0, 16, 0), 'neck.2': (0, 8, 0), 'head': (0, 0, 0)},
                          (0.02 * s, -0.25, -0.1), _moved(stand, (paw,), Vector((0, -1.05 * L, 0.3 * L))))
    K['sw_follow'] = key_({'chest': (-5 * s, 8, -4 * s), 'neck.1': (0, 18, 0), 'head': (0, 6, 0)}, (0.0, -0.2, -0.12),
                          _moved(stand, (paw,), Vector((0, -0.9 * L, 0))))
    K['sw_cock'] = key_({'pelvis': (0, 2, -2 * s), 'chest': (3 * s, 5, 7 * s), 'neck.1': (0, 17, 0), 'head': (0, -6, 0)}, (-0.02 * s, -0.05, -0.15),
                        _moved(stand, (paw,), Vector((0, -0.5 * L, 0.4 * L))))
    K['sw_strike2'] = key_({'chest': (-7 * s, 7, -7 * s), 'neck.1': (0, 17, 0), 'neck.2': (0, 8, 0), 'head': (0, 2, 0)}, (0.02 * s, -0.22, -0.12),
                           _moved(stand, (paw,), Vector((0, -1.0 * L, 0.25 * L))))
    K['sw_follow2'] = key_({'chest': (-3 * s, 7, -3 * s), 'neck.1': (0, 16, 0), 'head': (0, 5, 0)}, (0.0, -0.18, -0.12),
                           _moved(stand, (paw,), Vector((0, -0.85 * L, 0))))
    K['sw_lift'] = key_({'chest': (0, 3, 0), 'neck.1': (0, 8, 0)}, (0.0, -0.05, -0.04), _moved(stand, (paw,), Vector((0, -0.35 * L, 0.15 * L))))

    # die: staggers (head dropping, the front giving way), drops onto the chest, and rolls
    # onto its side, legs limp, head on the ground
    K['die_stagger'] = key_({'pelvis': (2 * s, 4, 6 * s), 'chest': (5 * s, 14, 8 * s), 'neck.1': (6 * s, 34, 0), 'neck.2': (6 * s, 26, 0),
                             'head': (8 * s, 18, 10 * s)}, (0.02 * s, 0.03, -0.12), stand)
    spec = dict(K['down']['spec'])
    spec.update({'neck.1': (0, 40, 0), 'neck.2': (0, 34, 0), 'head': (0, 20, 10 * s)})
    reset_pose(rig)
    pose_axial(rig, spec, K['down']['pelvis'])
    K['die_drop'] = _key(rig, controls, spec, K['down']['pelvis'], _legs_of(K, 'down'), 0.0, K['down']['sink'])
    # dead: every part rolled onto the side; the legs as they stood, carried round, so
    # they lie out along the ground, the upper ones resting on the lower
    spec = {n: (0.0, 0.0, 84.0 * s) for n in AXIAL}
    spec['neck.1'] = (0.0, 12.0, 84.0 * s)
    spec['neck.2'] = (0.0, 10.0, 86.0 * s)
    spec['head'] = (0.0, 6.0, 88.0 * s)
    reset_pose(rig)
    pose_axial(rig, {}, H0)
    G0 = girdles(rig)
    pel = _settled(rig, controls, spec, K['down']['pelvis'], stand, -sink_depth(rig))
    spec = _tail_down(rig, controls, spec, pel, curve=4.0, side=side)
    pose_axial(rig, spec, pel)
    legs = _clamp_legs(controls, _carry(stand, G0, girdles(rig)))
    top_f, bot_f = ('FL', 'FR') if side > 0 else ('FR', 'FL')
    top_h, bot_h = ('HL', 'HR') if side > 0 else ('HR', 'HL')
    width = {'F': (b['upper_arm.L'].head_local - b['upper_arm.R'].head_local).length,
             'H': (b['thigh.L'].head_local - b['thigh.R'].head_local).length}
    for leg in (bot_f, bot_h):  # the lower legs down on the ground, bent a little
        f = _floor(controls[leg])
        legs[leg] = {k: Vector((v.x, v.y, f[k])) for k, v in legs[leg].items()}
    for top, bot in ((top_f, bot_f), (top_h, bot_h)):
        w_ = width[top[0]]
        legs[top] = {k: v + Vector((0, -0.05 * w_, 0.55 * w_)) for k, v in legs[bot].items()}
    K['dead'] = _key(rig, controls, spec, pel, legs, 1.0, sink_depth(rig))
    reset_pose(rig)
    stand_still(controls)
    _LYING[key] = K
    return K


TAKE_HIT = [(0.0, 'stand'), (0.08, 'hit'), (0.3, 'hit_back'), (0.7, 'stand')]
TAKE_HIT_SECONDS = 0.8
# (a beat held in the coil before it springs; the lunge itself takes a quarter second)
BITE = [(0.0, 'stand'), (0.32, 'atk_gather'), (0.46, 'atk_gather'), (0.62, 'atk_lunge'), (0.74, 'atk_land'), (1.12, 'atk_land'),
        (1.36, 'atk_back'), (1.66, 'stand')]
SWIPE = [(0.0, 'stand'), (0.3, 'sw_gather'), (0.4, 'sw_gather'), (0.5, 'sw_strike'), (0.6, 'sw_follow'), (0.74, 'sw_cock'),
         (0.82, 'sw_strike2'), (0.92, 'sw_follow2'), (1.2, 'sw_lift'), (1.5, 'stand')]
ATTACK_SECONDS = {'bite': 1.8, 'swipe': 1.65}
DIE = [(0.0, 'stand'), (0.3, 'die_stagger'), (0.75, 'die_drop'), (1.25, 'dead')]
DIE_SECONDS = 2.0


def _ears_back(rig, k):
    pb = rig.pose.bones
    for side in 'LR':
        e = f'ear.{side}.1'
        if e in pb:
            world_rotation(pb[e], (1, 0, 0), -45 * k, add=True)


def pose_take_hit(rig, controls, t, timing=None, side=1):
    """Struck from ahead, once: thrown back onto the haunches, head jerked up and away,
    ears flat, a small rebound, standing again. Starts and ends on the standing key."""
    import math
    reset_pose(rig)
    K = action_keys(rig, controls, side)
    sec = t * TAKE_HIT_SECONDS
    pose_through(rig, controls, K, TAKE_HIT, sec, lag={'head': 0.03, 'tail': 0.06})
    # (a bump that is zero at both ends: a bell curve left the ears part way back on frame 1)
    _ears_back(rig, math.sin(math.pi * warp(min(1.0, sec / 0.55), 0.25)) ** 2)


def pose_attack(rig, controls, t, timing=None, side=1, style='bite'):
    """An attack, once, from standing back to standing. `bite` (a dog): gathers back and
    low, lunges with the forepaws hopping ahead and the head thrust out, the jaw snapping
    open and shut, then hops back. `swipe` (a cat): crouches, ears back, raises a forepaw,
    strikes out and down, sets it back. The jaw opens only a little: Meshy's meshes have
    no mouth behind the lips."""
    import math
    reset_pose(rig)
    K = action_keys(rig, controls, side)
    sec = t * ATTACK_SECONDS[style]
    pose_through(rig, controls, K, BITE if style == 'bite' else SWIPE, sec, lag={'head': 0.02, 'tail': 0.08})
    pb = rig.pose.bones
    ears = smooth(min(1.0, max(0.0, (sec - 0.1) / 0.25))) * (1 - smooth(min(1.0, max(0.0, (sec - (ATTACK_SECONDS[style] - 0.4)) / 0.35))))
    if style == 'bite':
        # the jaw opens wide as it flies and snaps shut on the bite
        if 'jaw' in pb:
            world_rotation(pb['jaw'], (1, 0, 0), 10 * math.exp(-((sec - 0.66) / 0.06) ** 2), add=True)
        # then shakes what it holds: the head and neck whip side to side twice, the
        # chest rolling a little against them, dying away
        u = (sec - 0.76) / 0.36
        if 0.0 < u < 1.0:
            sh = math.sin(2 * math.pi * 2 * u) * math.sin(math.pi * u) ** 0.7
            for n, w in (('neck.1', 9), ('neck.2', 8), ('head', 7)):
                if n in pb:
                    world_rotation(pb[n], (0, 0, 1), w * sh, add=True)
            if 'chest' in pb:
                world_rotation(pb['chest'], (0, 1, 0), 4 * sh, add=True)
        # it steps back from the bite (atk_land to stand): the forepaws lift as they go, or
        # they slid back along the ground and the whole thing read as a slide (Tonio, the rat)
        u = (sec - 1.12) / 0.54
        if 0.0 < u < 1.0:
            for leg, c in controls.items():
                h = math.sin(math.pi * u) * (0.18 if leg.startswith('F') else 0.06) * c['length']
                for k in ('joint', 'paw', 'toe'):
                    c[k].location = c[k].location + Vector((0, 0, h * (1.2 if k == 'joint' else 1.0)))
        # the tail goes up, stiff, while it gathers and strikes
        tails = tail_bones(rig)
        if tails:
            world_rotation(pb[tails[0]], (1, 0, 0), 22 * ears, add=True)
        ears *= 0.6  # ears half back: going for it, not afraid
    else:
        # a cat's tail lashes while it fights: a wave out along it, side to side
        tails = tail_bones(rig)
        for k, n in enumerate(tails):
            f = k / max(1, len(tails) - 1)
            world_rotation(pb[n], (0, 0, 1), ears * (4 + 10 * f) * math.sin(2 * math.pi * (2.2 * sec - 0.12 * k)), add=True)
    _ears_back(rig, ears)


def pose_attack_swipe(rig, controls, t, timing=None, side=1):
    pose_attack(rig, controls, t, timing, side, style='swipe')


def pose_die(rig, controls, t, timing=None, side=1):
    """Death, once: staggers with the head dropping, the front gives way, drops onto the
    chest and rolls onto its side, legs limp, and lies still. Starts on the standing key,
    ends lying dead (hold the last frame)."""
    import math
    reset_pose(rig)
    K = action_keys(rig, controls, side)
    sec = t * DIE_SECONDS
    pose_through(rig, controls, K, DIE, sec, lag={'head': 0.12, 'tail': 0.15})
    # a last breath out as it settles, then nothing
    layer_breath(rig, 0.25, rate=1, amp=1.6 * math.exp(-((sec - 1.4) / 0.15) ** 2))
    # the head and tail rest on the floor, not in it (the cat's head went 10 cm under)
    floor_head(rig)
    floor_chain(rig, [b.name for b in rig.data.bones if b.name.startswith('tail.')])


def c_len(rig):
    """The neck and head's length: from the neck's root to the nose."""
    b = rig.data.bones
    return (b['neck.1'].head_local - b['head'].tail_local).length


# ---------------------------------------------------------------- joint rings from the rig

FAN_PREFIXES = ('ter', 'sec', 'pri')


def rig_joints(rig, tol=0.02):
    """The rig's joints: (parent, child) for every deforming bone whose head sits on its
    deforming parent's tail (within `tol` of the child's length). Necks of any length,
    wings and tails come from the skeleton itself; side branches (a wing's feather fans,
    a shoulder blade off the chest) are not joints."""
    out = []
    for b in rig.data.bones:
        p = b.parent
        if not (b.use_deform and p and p.use_deform) or '_half' in b.name:
            continue
        if (b.head_local - p.tail_local).length <= tol * max(b.length, 1e-6):
            out.append((p.name, b.name))
    return out


def joint_rings(obj, rig, delta=0.5, snap=0.3, reach=2.5, joints=None):
    """Tonio's three cuts a joint, placed by the rig: at every joint (rig_joints) a plane
    across the joint (normal to the bisector of the two bones) and one each side at `delta`
    of the limb's radius, each cut only through faces all of whose points belong to the
    joint's two bones (rk.nearest_bones; a wing's feather fans count as their arm bone's, so
    the rings run across the whole wing, its fold lines) within `reach` radii of the joint.
    Points within `snap` of the median edge from a plane go onto it first, so the cut leaves
    no slivers. Triangulates after. Returns the planes cut."""
    import bmesh
    mw = rig.matrix_world
    B = rig.data.bones
    head = lambda n: mw @ B[n].head_local
    tail = lambda n: mw @ B[n].tail_local
    joints = joints if joints is not None else rig_joints(rig)
    names = nearest_bones(obj, rig)
    fans = {}
    for b in B:
        if b.name.split('.')[0] in FAN_PREFIXES and b.parent:
            fans.setdefault(b.parent.name, set()).add(b.name)

    def seg_d(p, h, t):
        d = t - h
        f = max(0.0, min(1.0, (p - h).dot(d) / max(d.length_squared, 1e-12)))
        return (p - h - d * f).length
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.transform(obj.matrix_world)
    label = {v: names[v.index] for v in bm.verts}
    el = sorted(e.calc_length() for e in bm.edges)
    med = el[len(el) // 2]
    cuts = 0
    for b_in, b_out in joints:
        p = head(b_out)
        n = ((head(b_out) - head(b_in)).normalized() + (tail(b_out) - head(b_out)).normalized())
        if n.length < 1e-6:
            continue
        n.normalize()
        own = {b_in, b_out} | fans.get(b_in, set()) | fans.get(b_out, set())
        core = sorted(seg_d(v.co, head(b_out), tail(b_out)) for v, l in label.items() if l == b_out and v.is_valid)
        wide = sorted(seg_d(v.co, head(b_out), tail(b_out)) for v, l in label.items() if l in own and v.is_valid)
        if not core:
            continue
        r = core[len(core) // 2]
        R = reach * max(r, wide[len(wide) // 2] if wide else r)
        for d in (-delta * r, 0.0, delta * r):
            q = p + n * d
            region = [f for f in bm.faces if (f.calc_center_median() - q).length < R and
                      all(label.get(v) in own for v in f.verts)]
            if not region:
                continue
            # a plane only through faces it crosses: a ring, not a slice of everything near
            region = [f for f in region if min((v.co - q).dot(n) for v in f.verts) < 0 < max((v.co - q).dot(n) for v in f.verts)
                      or any(abs((v.co - q).dot(n)) < snap * med for v in f.verts)]
            if not region:
                continue
            vs = {v for f in region for v in f.verts}
            for v in vs:
                off = (v.co - q).dot(n)
                if abs(off) < snap * med:
                    v.co = v.co - n * off
            es = {e for f in region for e in f.edges}
            res = bmesh.ops.bisect_plane(bm, geom=list(region) + list(es) + list(vs), plane_co=q, plane_no=n, dist=1e-6)
            for x in res['geom']:
                if isinstance(x, bmesh.types.BMVert) and x not in label:
                    label[x] = b_out if (x.co - p).dot(n) >= 0 else b_in
            cuts += 1
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.transform(obj.matrix_world.inverted())
    bm.to_mesh(obj.data)
    obj.data.update()
    bm.free()
    return cuts
