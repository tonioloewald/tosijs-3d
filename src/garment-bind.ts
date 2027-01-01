/*#
# garment-bind

Any mesh made around a body, bound to it: each vertex becomes the nearest
point on the body's skin (a body triangle and weights) plus an offset, the
same binding MakeHuman's clothes and [garment-cut](/garment-cut/) use, so
the mesh then fits every body shape and bends with every clip
([proxy-fit](/proxy-fit/)).

This is how a garment modelled by hand comes in: export one from the
character builder (the garment and the body it was made on,
[garment-file](/garment-file/)), shape it in Blender (a collar, pockets, its
own UV unwrap), and import it. Binding needs nothing from the file but the
positions, so it does not matter what an editor did to the vertex order.

```javascript
import { bindGarment, fitProxy } from 'tosijs-3d'

// `body`: the body the garment was modelled on (every base vertex).
const binding = bindGarment(body, pack.triangles, garment.positions)
const fitted = fitProxy(binding, anotherBody)
```

Geometry added in an editor binds like the rest: a collar, a pocket or a
whole new object (every mesh in the file but the body is read). Each vertex
follows its own nearest skin, which is right for cloth; anything hard (a knee
pad, a visor) should be marked rigid ([proxy-rigid](/proxy-rigid/)) or it
bulges with the body under it.

Each vertex goes with the skin nearest to it, so a loose part between two
limbs (a wide sleeve against the side) can follow the wrong one. Close-fitting
clothes, collars and trims bind cleanly.
*/
/*{ "parent": "human-proxy", "order": 30 }*/

import type { ProxyBinding } from './proxy-fit.js'
import type { RigidParts } from './proxy-rigid.js'

/** The closest point to `p` on triangle abc, as barycentric weights. */
export function closestOnTriangle(
  p: ArrayLike<number>,
  a: ArrayLike<number>,
  b: ArrayLike<number>,
  c: ArrayLike<number>
): [number, number, number] {
  const out = new Float64Array(4)
  const abc = [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]]
  nearest(new Float64Array(abc), 0, Float64Array.of(p[0], p[1], p[2]), 0, out)
  return [out[0], out[1], out[2]]
}

/**
 * The closest point to the one at `points[at]` on the triangle whose corners
 * start at `tris[o]`. Its weights go to `out`, then its squared distance.
 *
 * Numbers go in and out through arrays because a call that is not inlined
 * allocates for every fractional number it passes.
 */
function nearest(
  tris: Float64Array,
  o: number,
  points: Float64Array,
  at: number,
  out: Float64Array
): void {
  // Ericson, Real-Time Collision Detection 5.1.5.
  const px = points[at]
  const py = points[at + 1]
  const pz = points[at + 2]
  const ax = tris[o]
  const ay = tris[o + 1]
  const az = tris[o + 2]
  const bx = tris[o + 3]
  const by = tris[o + 4]
  const bz = tris[o + 5]
  const cx = tris[o + 6]
  const cy = tris[o + 7]
  const cz = tris[o + 8]
  const abx = bx - ax
  const aby = by - ay
  const abz = bz - az
  const acx = cx - ax
  const acy = cy - ay
  const acz = cz - az
  const apx = px - ax
  const apy = py - ay
  const apz = pz - az
  const bpx = px - bx
  const bpy = py - by
  const bpz = pz - bz
  const cpx = px - cx
  const cpy = py - cy
  const cpz = pz - cz
  const d1 = abx * apx + aby * apy + abz * apz
  const d2 = acx * apx + acy * apy + acz * apz
  const d3 = abx * bpx + aby * bpy + abz * bpz
  const d4 = acx * bpx + acy * bpy + acz * bpz
  const d5 = abx * cpx + aby * cpy + abz * cpz
  const d6 = acx * cpx + acy * cpy + acz * cpz
  const va = d3 * d6 - d5 * d4
  const vb = d5 * d2 - d1 * d6
  const vc = d1 * d4 - d3 * d2
  let u = 0
  let v = 0
  let w = 0
  if (d1 <= 0 && d2 <= 0) u = 1
  else if (d3 >= 0 && d4 <= d3) v = 1
  else if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    v = d1 / (d1 - d3)
    u = 1 - v
  } else if (d6 >= 0 && d5 <= d6) w = 1
  else if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    w = d2 / (d2 - d6)
    u = 1 - w
  } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    w = (d4 - d3) / (d4 - d3 + (d5 - d6))
    v = 1 - w
  } else {
    const denom = 1 / (va + vb + vc)
    v = vb * denom
    w = vc * denom
    u = 1 - v - w
  }
  const x = ax * u + bx * v + cx * w - px
  const y = ay * u + by * v + cy * w - py
  const z = az * u + bz * v + cz * w - pz
  out[0] = u
  out[1] = v
  out[2] = w
  out[3] = x * x + y * y + z * z
}

/**
 * Skin is looked for in rings of cells this big round the point's own cell.
 * The tree below has no cells; these only decide which of two triangles that
 * are exactly as near is taken, and how far away is too far.
 */
const CELL = 0.04
/** Skin more rings away than this is too far to bind to. */
const REACH = 49
/** At most this many triangles in a leaf of the tree (7 is all that fits). */
const LEAF = 4
/** Numbers per triangle in `Skin.tris`. */
const TRI = 9
/** Branches deeper than this are halved by count, so the depth has a limit. */
const DEEP = 40

/**
 * The body's triangles in a tree of boxes. A branch is split when a search
 * first gets to it: a garment is near only part of the body, and the hands,
 * feet and face it does not cover are where most of the triangles are.
 */
interface Skin {
  positions: Float64Array
  triangles: Uint32Array
  /** Per triangle of the mesh, its box: lowest xyz, highest xyz. */
  span: Float64Array
  /** The triangles that can be bound to, those of a branch together. */
  order: Uint32Array
  /** How many of `order`. */
  count: number
  /** Per place in `order`, once its leaf is made: the corners a, b and c. */
  tris: Float64Array
  /** Branches made so far. The root is 0. */
  made: number
  /** Per branch, where in `order` its triangles start and end. */
  from: Int32Array
  to: Int32Array
  depth: Uint8Array
  /**
   * Per branch, its two children: a branch, or ~(start * 8 + count) for a
   * leaf. Both are 0 until it is split.
   */
  child: Int32Array
  /** Per branch, the boxes of its two children: middle, half the size. */
  box: Float64Array
  /** Per branch, where in `box` its own is. The root's is at the end. */
  own: Int32Array
}

function makeSkin(positions: Float64Array, triangles: Uint32Array): Skin {
  const T = Math.floor(triangles.length / 3)
  const span = new Float64Array(T * 6)
  const order = new Uint32Array(T)
  let count = 0
  for (let t = 0; t < T; t++) {
    const a = triangles[t * 3] * 3
    const b = triangles[t * 3 + 1] * 3
    const c = triangles[t * 3 + 2] * 3
    let sum = 0
    for (let i = 0; i < 3; i++) {
      const x = positions[a + i]
      const y = positions[b + i]
      const z = positions[c + i]
      sum += x + y + z
      span[t * 6 + i] = Math.min(x, y, z)
      span[t * 6 + 3 + i] = Math.max(x, y, z)
    }
    // Leave out triangles with a corner that is missing or not a number.
    order[count] = t
    count += +(sum - sum === 0)
  }
  // A tree with a triangle or more in each leaf has fewer branches than leaves.
  const most = count + 1
  const from = new Int32Array(most)
  const to = new Int32Array(most)
  const own = new Int32Array(most)
  const box = new Float64Array(most * 12 + 6)
  to[0] = count
  own[0] = most * 12
  // First of a few, so that what follows the loop in it has run before the
  // loop is compiled. If not, the first few hundred calls each fall back to
  // slow code.
  bound(span, order, 0, Math.min(count, 100), box, own[0])
  bound(span, order, 0, count, box, own[0])
  return {
    positions,
    triangles,
    span,
    order,
    count,
    tris: new Float64Array(count * TRI),
    made: 1,
    from,
    to,
    depth: new Uint8Array(most),
    child: new Int32Array(most * 2),
    box,
    own,
  }
}

/** Split a branch in two at the middle of its longest side. */
function split(skin: Skin, node: number): void {
  const { span, order, from, to, box } = skin
  const lo = from[node]
  const hi = to[node]
  const own = skin.own[node]
  const x = box[own + 3]
  const y = box[own + 4]
  const z = box[own + 5]
  const axis = x >= y && x >= z ? 0 : y >= z ? 1 : 2
  let mid = halve(span, order, lo, hi, axis, box[own + axis] * 2)
  if (mid === lo || mid === hi || skin.depth[node] >= DEEP) mid = (lo + hi) >> 1
  adopt(skin, node, 0, lo, mid)
  adopt(skin, node, 1, mid, hi)
}

/** Make a child of a branch from the triangles lo to hi. */
function adopt(
  skin: Skin,
  node: number,
  side: number,
  lo: number,
  hi: number
): void {
  const own = node * 12 + side * 6
  bound(skin.span, skin.order, lo, hi, skin.box, own)
  let child = ~(lo * 8 + hi - lo)
  if (hi - lo > LEAF) {
    child = skin.made++
    skin.from[child] = lo
    skin.to[child] = hi
    skin.own[child] = own
    skin.depth[child] = skin.depth[node] + 1
  } else for (let i = lo; i < hi; i++) fill(skin, i)
  skin.child[node * 2 + side] = child
}

/** The box round triangles lo to hi, as its middle and half its size. */
function bound(
  span: Float64Array,
  order: Uint32Array,
  lo: number,
  hi: number,
  box: Float64Array,
  o: number
): void {
  let x0 = Infinity
  let y0 = Infinity
  let z0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  let z1 = -Infinity
  for (let i = lo; i < hi; i++) {
    const s = order[i] * 6
    x0 = Math.min(x0, span[s])
    y0 = Math.min(y0, span[s + 1])
    z0 = Math.min(z0, span[s + 2])
    x1 = Math.max(x1, span[s + 3])
    y1 = Math.max(y1, span[s + 4])
    z1 = Math.max(z1, span[s + 5])
  }
  box[o] = (x0 + x1) / 2
  box[o + 1] = (y0 + y1) / 2
  box[o + 2] = (z0 + z1) / 2
  box[o + 3] = (x1 - x0) / 2
  box[o + 4] = (y1 - y0) / 2
  box[o + 5] = (z1 - z0) / 2
}

/**
 * Put the triangles whose middle (doubled) is below `cut` first; returns where the
 * others start. It has no branch, as each would be a coin toss.
 */
function halve(
  span: Float64Array,
  order: Uint32Array,
  lo: number,
  hi: number,
  axis: number,
  cut: number
): number {
  let mid = lo
  for (let i = lo; i < hi; i++) {
    const t = order[i]
    order[i] = order[mid]
    order[mid] = t
    mid += +(span[t * 6 + axis] + span[t * 6 + axis + 3] < cut)
  }
  return mid
}

/** Copy the corners of the triangle at place i in the order. */
function fill(skin: Skin, i: number): void {
  const { positions, triangles, tris } = skin
  const t = skin.order[i] * 3
  for (let corner = 0; corner < 3; corner++) {
    const from = triangles[t + corner] * 3
    const o = i * TRI + corner * 3
    tris[o] = positions[from]
    tris[o + 1] = positions[from + 1]
    tris[o + 2] = positions[from + 2]
  }
}

/**
 * The place in `skin.order` of the triangle nearest to the point at
 * `points[at]`, or -1. `out` gets the weights and the squared distance.
 */
function find(
  skin: Skin,
  points: Float64Array,
  at: number,
  stack: Int32Array,
  stackD: Float64Array,
  work: Float64Array,
  out: Float64Array
): number {
  const { tris, box, child } = skin
  const px = points[at]
  const py = points[at + 1]
  const pz = points[at + 2]
  let found = -1
  let best = Infinity
  // What could hold something as near: a little more than the best, so that
  // rounding never hides an equal.
  let reach = Infinity
  let depth = 0
  let node = 0
  for (;;) {
    // Down to a leaf, the nearer child first. -1 is a leaf of none.
    while (node >= 0) {
      if (child[node * 2] === 0) split(skin, node)
      const o = node * 12
      const x0 = Math.max(Math.abs(px - box[o]) - box[o + 3], 0)
      const y0 = Math.max(Math.abs(py - box[o + 1]) - box[o + 4], 0)
      const z0 = Math.max(Math.abs(pz - box[o + 2]) - box[o + 5], 0)
      const x1 = Math.max(Math.abs(px - box[o + 6]) - box[o + 9], 0)
      const y1 = Math.max(Math.abs(py - box[o + 7]) - box[o + 10], 0)
      const z1 = Math.max(Math.abs(pz - box[o + 8]) - box[o + 11], 0)
      const d0 = x0 * x0 + y0 * y0 + z0 * z0
      const d1 = x1 * x1 + y1 * y1 + z1 * z1
      const c = node * 2
      node = -1
      if (d0 <= d1) {
        if (d0 <= reach) {
          node = child[c]
          if (d1 <= reach) {
            stack[depth] = child[c + 1]
            stackD[depth++] = d1
          }
        }
      } else if (d1 <= reach) {
        node = child[c + 1]
        if (d0 <= reach) {
          stack[depth] = child[c]
          stackD[depth++] = d0
        }
      }
    }
    const start = ~node >> 3
    const end = start + (~node & 7)
    for (let i = start; i < end; i++) {
      nearest(tris, i * TRI, points, at, work)
      const d = work[3]
      if (
        d < best ||
        (d === best && i !== found && before(skin, i, found, points, at))
      ) {
        found = i
        best = d
        reach = d * 1.000001 + 1e-20
        out[0] = work[0]
        out[1] = work[1]
        out[2] = work[2]
        out[3] = d
      }
    }
    do depth--
    while (depth >= 0 && stackD[depth] > reach)
    if (depth < 0) return found
    node = stack[depth]
  }
}

/**
 * Of two triangles exactly as near (most often two that share the corner or
 * edge that is nearest), whether i is taken before j: the one in the nearer
 * ring of cells, then the one that gets to the lowest cell of that ring, then
 * the one first in the mesh.
 */
function before(
  skin: Skin,
  i: number,
  j: number,
  points: Float64Array,
  at: number
): boolean {
  const { span, order } = skin
  const s = order[i] * 6
  const t = order[j] * 6
  const ringI = ring(span, s, points, at)
  const ringJ = ring(span, t, points, at)
  if (ringI !== ringJ) return ringI < ringJ
  for (let k = 0; k < 3; k++) {
    const edge = Math.floor(points[at + k] / CELL) - ringI
    const a = Math.max(Math.floor(span[s + k] / CELL), edge)
    const b = Math.max(Math.floor(span[t + k] / CELL), edge)
    if (a !== b) return a < b
  }
  return s < t
}

/** How many cells the box at `span[s]` is from the point's own cell. */
function ring(
  span: Float64Array,
  s: number,
  points: Float64Array,
  at: number
): number {
  let far = 0
  for (let k = 0; k < 3; k++) {
    const c = Math.floor(points[at + k] / CELL)
    const under = c - Math.floor(span[s + k + 3] / CELL)
    const over = Math.floor(span[s + k] / CELL) - c
    far = Math.max(far, under, over)
  }
  return far
}

/**
 * `find` for a point whose nearest skin is further than REACH cells: it can
 * still be bound to what the corners of the outermost ring get to. Slow, but
 * no garment is two metres from its body.
 */
function findFar(
  skin: Skin,
  points: Float64Array,
  at: number,
  work: Float64Array,
  out: Float64Array
): number {
  let found = -1
  out[3] = Infinity
  for (let i = 0; i < skin.count; i++) {
    if (ring(skin.span, skin.order[i] * 6, points, at) > REACH) continue
    fill(skin, i)
    nearest(skin.tris, i * TRI, points, at, work)
    if (
      work[3] < out[3] ||
      (work[3] === out[3] && found >= 0 && before(skin, i, found, points, at))
    ) {
      found = i
      out.set(work.subarray(0, 4))
    }
  }
  return found
}

/**
 * Bind `points` (xyz) to the body (`positions`: every base vertex;
 * `triangles`: the body's, in threes). Returns a binding with one row per
 * point and `source` the identity (the points are the drawn vertices).
 * `rigid` (from `rigidGroups`) makes parts keep their shape.
 */
export function bindGarment(
  positions: ArrayLike<number>,
  triangles: ArrayLike<number>,
  points: ArrayLike<number>,
  rigid?: Omit<RigidParts, 'rest'> | null
): ProxyBinding {
  const rows = points.length / 3
  const ref = new Uint32Array(rows * 3)
  const weight = new Float32Array(rows * 3)
  const offset = new Float32Array(rows * 3)
  const source = new Uint32Array(rows)
  // Copies, so that whatever kind of array comes in, the code below is
  // compiled for one kind.
  const skin = makeSkin(new Float64Array(positions), new Uint32Array(triangles))
  const { tris, order } = skin
  const from = new Float64Array(points)
  const stack = new Int32Array(128)
  const stackD = new Float64Array(128)
  const work = new Float64Array(4)
  const near = new Float64Array(4)
  const tooFar = (REACH * CELL) ** 2
  for (let r = 0; r < source.length; r++) {
    source[r] = r
    const o = r * 3
    const x = from[o]
    const y = from[o + 1]
    const z = from[o + 2]
    // Not a number, or infinite: there is no skin near it.
    if (skin.count === 0 || x - x + (y - y) + (z - z) !== 0) continue
    let t = find(skin, from, o, stack, stackD, work, near)
    if (t >= 0 && near[3] > tooFar) t = findFar(skin, from, o, work, near)
    if (t < 0) continue
    const u = near[0]
    const v = near[1]
    const w = near[2]
    const a = t * TRI
    const b = order[t] * 3
    ref[o] = skin.triangles[b]
    ref[o + 1] = skin.triangles[b + 1]
    ref[o + 2] = skin.triangles[b + 2]
    weight[o] = u
    weight[o + 1] = v
    weight[o + 2] = w
    offset[o] = x - (tris[a] * u + tris[a + 3] * v + tris[a + 6] * w)
    offset[o + 1] = y - (tris[a + 1] * u + tris[a + 4] * v + tris[a + 7] * w)
    offset[o + 2] = z - (tris[a + 2] * u + tris[a + 5] * v + tris[a + 8] * w)
  }
  return {
    rows,
    ref,
    weight,
    offset,
    scale: {},
    source,
    rigid: rigid ? { ...rigid, rest: Float32Array.from(points) } : null,
  }
}
