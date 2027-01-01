/*
BINDING A MESH TO A SKELETON BY BONE HEAT (Baran & Popović, "Automatic
Rigging and Animation of 3D Characters", 2007): auto-rig step 2.

Each bone is a heater. A vertex is warmed by the bones nearest it, and the
heat spreads over the surface, so a bone's weight falls off smoothly across
a joint and follows the skin rather than straight-line distance (an arm held
against the side does not take the hip's weight). Per bone `i`:

    (L + M·H) wᵢ = M·H·pᵢ

where L is the cotangent Laplacian of the surface, M each vertex's area, H
how strongly the nearest bone holds a vertex (1 / distance²) and pᵢ is 1
where bone i is the nearest. The matrix is the same for every bone, so it is
factored once (sparse Cholesky) and each bone is a cheap pair of triangular
solves, over only the part of the body its heat reaches; the result keeps
each vertex's four strongest bones, as GPU skinning reads them.

Pure and Babylon-free. Positions are welded before solving (an OBJ or glTF
splits a vertex wherever its normal or UV does, which would cut the surface
into islands that heat cannot cross). Separate pieces (a head modelled apart
from the body) each take the heat of the bones near them.

VISIBILITY (`visible: true`): a bone heats a vertex only along lines that
stay inside the mesh, as Baran's does, but with the whole bone as the
heater (it radiates along its length): a vertex takes the nearest point of
each bone it can see, sampled along the bone nearest first. Where an arm
lies against the side, or the legs or a tail touch, the near bone is behind
skin and the vertex goes to the one it can reach. A vertex that sees no bone
(a separate shell: a backpack, a stray piece) takes its nearest bone, as
before. Joints INSIDE the torso (the hip, the shoulder) are visible from the
belly and the chest through the body itself: that is what `legsOffBelly`
and `armsOffTorso` in human-rig are for.
*/

import type { Vec3 } from './spatial-transform.js'

/** A bone as a heater: the segment from its joint to where it ends. */
export interface HeatBone {
  /** Index of the bone in the skeleton the result is for. */
  index: number
  a: Vec3
  b: Vec3
}

export interface SkinWeights {
  /** Four bone indices per vertex (Babylon's matricesIndices). */
  indices: Float32Array
  /** Four weights per vertex, summing to 1 (matricesWeights). */
  weights: Float32Array
}

/** The welded mesh, as flat arrays. */
interface Welded {
  /** Solver vertex of each mesh vertex. */
  weld: Int32Array
  /** Solver vertices. */
  n: number
  /** xyz of each solver vertex. */
  pts: Float64Array
  /** Triangles (solver vertices in threes), those welding collapsed left out. */
  tris: Int32Array
  /** Largest finite coordinate, by magnitude. */
  span: number
}

/** One solver vertex per distinct position, to a millionth of the span. */
function weldMesh(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>
): Welded {
  const n0 = Math.floor(positions.length / 3)
  let span = 0
  for (let i = 0; i < positions.length; i++) {
    const v = Math.abs(positions[i])
    if (v > span && v < Infinity) span = v
  }
  const q = (span || 1) * 1e-6
  // Finite coordinates round to at most a million; the rest get their own codes.
  const code = (v: number) =>
    v - v === 0 ? Math.round(v / q) | 0 : v > 0 ? 1e9 : v < 0 ? -1e9 : 2e9
  let size = 16
  while (size < n0 * 2) size *= 2
  const table = new Int32Array(size)
  const codes = new Int32Array(n0 * 3)
  const pts = new Float64Array(n0 * 3)
  const weld = new Int32Array(n0)
  let n = 0
  for (let i = 0; i < n0; i++) {
    const x = positions[i * 3]
    const y = positions[i * 3 + 1]
    const z = positions[i * 3 + 2]
    const cx = code(x)
    const cy = code(y)
    const cz = code(z)
    let h =
      Math.imul(cx, 73856093) ^
      Math.imul(cy, 19349663) ^
      Math.imul(cz, 83492791)
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
    h = (h ^ (h >>> 13)) & (size - 1)
    let w = table[h] - 1
    while (
      w >= 0 &&
      (codes[w * 3] !== cx ||
        codes[w * 3 + 1] !== cy ||
        codes[w * 3 + 2] !== cz)
    ) {
      h = (h + 1) & (size - 1)
      w = table[h] - 1
    }
    if (w < 0) {
      w = n++
      table[h] = n
      codes[w * 3] = cx
      codes[w * 3 + 1] = cy
      codes[w * 3 + 2] = cz
      pts[w * 3] = x
      pts[w * 3 + 1] = y
      pts[w * 3 + 2] = z
    }
    weld[i] = w
  }
  const nt = Math.floor(indices.length / 3)
  const tris = new Int32Array(nt * 3)
  let m = 0
  for (let t = 0; t < nt; t++) {
    const a = weld[indices[t * 3]]
    const b = weld[indices[t * 3 + 1]]
    const c = weld[indices[t * 3 + 2]]
    if (a === b || b === c || a === c) continue
    tris[m] = a
    tris[m + 1] = b
    tris[m + 2] = c
    m += 3
  }
  return {
    weld,
    n,
    pts: pts.subarray(0, n * 3),
    tris: tris.subarray(0, m),
    span,
  }
}

/** The surface Laplacian: each vertex's neighbours with their weights. */
interface Surface {
  start: Int32Array
  cols: Int32Array
  vals: Float64Array
  /** A third of the area of each triangle round a vertex. */
  area: Float64Array
}

/**
 * Cotangent Laplacian. Negative cotangents are clamped, so it stays positive
 * semi-definite on poor triangles (and an M-matrix, which `solveBone` uses);
 * an edge whose weight comes to nothing is left out.
 */
function laplacian({ n, pts, tris }: Welded): Surface {
  const area = new Float64Array(n)
  const nt = tris.length / 3
  // Per triangle, the weight of the edge opposite each corner.
  const w = new Float64Array(nt * 3)
  const fill = new Int32Array(n + 1)
  for (let t = 0; t < nt * 3; t += 3) {
    const a = tris[t]
    const b = tris[t + 1]
    const c = tris[t + 2]
    const ax = pts[a * 3]
    const ay = pts[a * 3 + 1]
    const az = pts[a * 3 + 2]
    const ux = pts[b * 3] - ax
    const uy = pts[b * 3 + 1] - ay
    const uz = pts[b * 3 + 2] - az
    const vx = pts[c * 3] - ax
    const vy = pts[c * 3 + 1] - ay
    const vz = pts[c * 3 + 2] - az
    const cx = uy * vz - uz * vy
    const cy = uz * vx - ux * vz
    const cz = ux * vy - uy * vx
    const twice = Math.sqrt(cx * cx + cy * cy + cz * cz)
    // Not finite, or no area.
    if (!(twice >= 1e-20 && twice < Infinity)) continue
    const s = twice / 6
    area[a] += s
    area[b] += s
    area[c] += s
    const uv = ux * vx + uy * vy + uz * vz
    const uu = ux * ux + uy * uy + uz * uz
    const vv = vx * vx + vy * vy + vz * vz
    const h = 0.5 / twice
    if (uv > 0) {
      w[t] = uv * h
      fill[b]++
      fill[c]++
    }
    if (uu > uv) {
      w[t + 1] = (uu - uv) * h
      fill[a]++
      fill[c]++
    }
    if (vv > uv) {
      w[t + 2] = (vv - uv) * h
      fill[a]++
      fill[b]++
    }
  }
  let total = 0
  for (let i = 0; i <= n; i++) {
    const c = fill[i]
    fill[i] = total
    total += c
  }
  const raw = fill.slice()
  const cols = new Int32Array(total)
  const vals = new Float64Array(total)
  for (let t = 0; t < nt * 3; t += 3)
    for (let e = 0; e < 3; e++) {
      const x = w[t + e]
      if (!(x > 0)) continue
      const i = tris[t + (e === 2 ? 0 : e + 1)]
      const j = tris[t + (e === 0 ? 2 : e - 1)]
      const p = fill[i]++
      cols[p] = j
      vals[p] = x
      const q = fill[j]++
      cols[q] = i
      vals[q] = x
    }
  // An edge comes once from each of its triangles: add those up, in place.
  const start = new Int32Array(n + 1)
  const at = new Int32Array(n).fill(-1)
  let m = 0
  for (let i = 0; i < n; i++) {
    const from = m
    for (let p = raw[i]; p < raw[i + 1]; p++) {
      const j = cols[p]
      const k = at[j]
      if (k >= from) vals[k] += vals[p]
      else {
        at[j] = m
        cols[m] = j
        vals[m++] = vals[p]
      }
    }
    start[i + 1] = m
  }
  return { start, cols, vals, area }
}

/** Each bone as origin, direction and length² (Infinity for a point). */
function boneSegments(bones: readonly HeatBone[]): Float64Array {
  const seg = new Float64Array(bones.length * 7)
  bones.forEach(({ a, b }, k) => {
    const x = b.x - a.x
    const y = b.y - a.y
    const z = b.z - a.z
    const l2 = x * x + y * y + z * z
    seg.set([a.x, a.y, a.z, x, y, z, l2 > 0 ? l2 : Infinity], k * 7)
  })
  return seg
}

/**
 * Squared distance from a point to each bone, into `out`. To the last bit as it
 * always was: that is what orders the bones that meet at a joint.
 */
function boneDistances(
  seg: Float64Array,
  x: number,
  y: number,
  z: number,
  out: Float64Array
) {
  for (let k = 0, o = 0; k < out.length; k++, o += 7) {
    const ax = seg[o]
    const ay = seg[o + 1]
    const az = seg[o + 2]
    const ux = seg[o + 3]
    const uy = seg[o + 4]
    const uz = seg[o + 5]
    let t = ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / seg[o + 6]
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const dx = x - (ax + ux * t)
    const dy = y - (ay + uy * t)
    const dz = z - (az + uz * t)
    out[k] = dx * dx + dy * dy + dz * dz
  }
}

/*
SEGMENT AGAINST THE MESH: a uniform grid of triangle boxes, walked cell by
cell along the segment, each triangle tested once per query (Möller–Trumbore,
after a cheaper test against the triangle's plane), hits strictly between the
ends.

Most blocked lines start in some crease (an eyelid, between fingers) and are
stopped by one of the few triangles round it, whichever bone they make for, so
the last few blockers are tried first, when the line before was blocked. The
long ones, to bones across the body, stop at much the same place as the line
to the same point (`slot`) from the vertex before, so that cell comes next.

WHICH HITS COUNT. The weights were first defined with a coarser grid, looked
up at points half a cell apart along the segment, which now and then steps
over the corner of a cell and the triangle in it. Whoever tuned a skeleton saw
those answers, so a hit counts only where that walk would have come to the
triangle (`cameTo`). It nearly always would.
*/
const RECENT = 8
const CELLS_PER_TRIANGLE = 16

function occluder({ n, pts, tris }: Welded, slots: number) {
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity
  for (let i = 0; i < n * 3; i += 3) {
    const x = pts[i],
      y = pts[i + 1],
      z = pts[i + 2]
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (z < minZ) minZ = z
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
    if (z > maxZ) maxZ = z
  }
  const nt = tris.length / 3
  const wide = maxX - minX
  const high = maxY - minY
  const deep = maxZ - minZ
  const span = Math.max(wide, high, deep) || 1
  // A mesh with a point at infinity has no grid, and hides nothing.
  if (!(span < Infinity)) return null

  /** The cell v is in, along a side of n cells. */
  const within = (v: number, m: number, cell: number, n: number) => {
    const c = (v - m) / cell
    return c > 0 ? (c < n - 1 ? c | 0 : n - 1) : 0
  }

  // The coarse grid: about as many cells as triangles, at most 96 a side.
  const coarse =
    span / Math.max(4, Math.min(96, Math.round(Math.cbrt(nt) * 1.5)))
  const cnx = Math.ceil(wide / coarse) + 1
  const cny = Math.ceil(high / coarse) + 1
  const cnz = Math.ceil(deep / coarse) + 1

  // The grid that is walked: several cells to a triangle, as most are empty.
  const thin = span * 0.01
  const volume =
    Math.max(wide, thin) * Math.max(high, thin) * Math.max(deep, thin)
  const cell = Math.max(
    Math.cbrt(volume / (nt * CELLS_PER_TRIANGLE + 1)),
    span / 250
  )
  const nx = Math.floor(wide / cell) + 1
  const ny = Math.floor(high / cell) + 1
  const nz = Math.floor(deep / cell) + 1

  // Per triangle: a corner, the normal, two edges; and the cells of its box,
  // a shade larger than it is, so that rounding cannot put a hit outside.
  const geo = new Float64Array(nt * 12)
  const box = new Uint8Array(nt * 6)
  const first = new Int32Array(nx * ny * nz + 1)
  const pad = cell * 1e-6
  for (let t = 0; t < nt; t++) {
    const a = tris[t * 3] * 3,
      b = tris[t * 3 + 1] * 3,
      c = tris[t * 3 + 2] * 3
    const ax = pts[a],
      ay = pts[a + 1],
      az = pts[a + 2]
    const bx = pts[b],
      by = pts[b + 1],
      bz = pts[b + 2]
    const cx = pts[c],
      cy = pts[c + 1],
      cz = pts[c + 2]
    const o = t * 6
    const sum = ax + ay + az + bx + by + bz + cx + cy + cz
    if (sum !== sum) {
      box[o] = 1 // an empty box: in no cell
      continue
    }
    const e1x = bx - ax,
      e1y = by - ay,
      e1z = bz - az
    const e2x = cx - ax,
      e2y = cy - ay,
      e2z = cz - az
    const g = t * 12
    geo[g] = ax
    geo[g + 1] = ay
    geo[g + 2] = az
    geo[g + 3] = e1y * e2z - e1z * e2y
    geo[g + 4] = e1z * e2x - e1x * e2z
    geo[g + 5] = e1x * e2y - e1y * e2x
    geo[g + 6] = e1x
    geo[g + 7] = e1y
    geo[g + 8] = e1z
    geo[g + 9] = e2x
    geo[g + 10] = e2y
    geo[g + 11] = e2z
    const i0 = (box[o] = within(Math.min(ax, bx, cx) - pad, minX, cell, nx))
    const i1 = (box[o + 1] = within(Math.max(ax, bx, cx) + pad, minX, cell, nx))
    const j0 = (box[o + 2] = within(Math.min(ay, by, cy) - pad, minY, cell, ny))
    const j1 = (box[o + 3] = within(Math.max(ay, by, cy) + pad, minY, cell, ny))
    const k0 = (box[o + 4] = within(Math.min(az, bz, cz) - pad, minZ, cell, nz))
    const k1 = (box[o + 5] = within(Math.max(az, bz, cz) + pad, minZ, cell, nz))
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) first[(k * ny + j) * nx + i]++
  }
  // Counts to ends; filling from the back turns the ends into starts.
  let total = 0
  for (let c = 0; c < first.length; c++) first[c] = total += first[c]
  const list = new Int32Array(total)
  for (let t = nt - 1; t >= 0; t--) {
    const o = t * 6
    for (let k = box[o + 4]; k <= box[o + 5]; k++)
      for (let j = box[o + 2]; j <= box[o + 3]; j++)
        for (let i = box[o]; i <= box[o + 1]; i++)
          list[--first[(k * ny + j) * nx + i]] = t
  }

  // The coarse cells of each triangle's box, worked out when first asked for:
  // each plus one, as 0 is not yet known.
  const coarseBoxes = new Uint8Array(nt * 6)
  const coarseBox = (t: number) => {
    const o = t * 6
    const a = tris[t * 3] * 3
    const b = tris[t * 3 + 1] * 3
    const c = tris[t * 3 + 2] * 3
    for (let e = 0; e < 3; e++) {
      const m = e === 0 ? minX : e === 1 ? minY : minZ
      const n = e === 0 ? cnx : e === 1 ? cny : cnz
      const u = pts[a + e]
      const v = pts[b + e]
      const w = pts[c + e]
      coarseBoxes[o + e * 2] = within(Math.min(u, v, w), m, coarse, n) + 1
      coarseBoxes[o + e * 2 + 1] = within(Math.max(u, v, w), m, coarse, n) + 1
    }
  }

  // The segment in hand: from p, along d, and where it was last crossed (0 to
  // 1). Kept here as numbers passed to a function may each cost an allocation.
  const ray = new Float64Array(7)

  /** Would the coarse walk along the ray have come to triangle t, just crossed? */
  const cameTo = (t: number): boolean => {
    const px = ray[0],
      py = ray[1],
      pz = ray[2]
    const dx = ray[3],
      dy = ray[4],
      dz = ray[5]
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz)
    const steps = Math.max(1, Math.ceil(len / (coarse * 0.5)))
    const o = t * 6
    if (coarseBoxes[o] === 0) coarseBox(t)
    const at = (s: number) => {
      const g = s / steps
      const i = within(px + dx * g, minX, coarse, cnx) + 1
      const j = within(py + dy * g, minY, coarse, cny) + 1
      const k = within(pz + dz * g, minZ, coarse, cnz) + 1
      return (
        i >= coarseBoxes[o] &&
        i <= coarseBoxes[o + 1] &&
        j >= coarseBoxes[o + 2] &&
        j <= coarseBoxes[o + 3] &&
        k >= coarseBoxes[o + 4] &&
        k <= coarseBoxes[o + 5]
      )
    }
    // Almost always the point before the hit or the one after.
    const s = Math.floor(ray[6] * steps)
    if (at(s) || at(s + 1)) return true
    for (let e = 0; e <= steps; e++) if (at(e)) return true
    return false
  }

  const seen = new Int32Array(nt)
  const recent = new Int32Array(RECENT).fill(-1) // the latest first
  const stopped = new Float64Array(slots) // how far along; 0 if it was not
  let query = 0
  let wasBlocked = false

  /*
  Does the ray cross triangle t? The sums are in the order they have always been
  done in, as on a symmetrical mesh lines run exactly along edges, and the last
  bit decides.
  */
  const crosses = (t: number, skip: number): boolean => {
    const px = ray[0],
      py = ray[1],
      pz = ray[2]
    const dx = ray[3],
      dy = ray[4],
      dz = ray[5]
    const g = t * 12
    const sx = px - geo[g],
      sy = py - geo[g + 1],
      sz = pz - geo[g + 2]
    const e1x = geo[g + 6],
      e1y = geo[g + 7],
      e1z = geo[g + 8]
    const e2x = geo[g + 9],
      e2y = geo[g + 10],
      e2z = geo[g + 11]
    const hx = dy * e2z - dz * e2y
    const hy = dz * e2x - dx * e2z
    const hz = dx * e2y - dy * e2x
    const det = e1x * hx + e1y * hy + e1z * hz
    if (Math.abs(det) < 1e-14) return false
    const inv = 1 / det
    const u = (sx * hx + sy * hy + sz * hz) * inv
    if (!(u >= 0 && u <= 1)) return false
    const qx = sy * e1z - sz * e1y
    const qy = sz * e1x - sx * e1z
    const qz = sx * e1y - sy * e1x
    const v = (dx * qx + dy * qy + dz * qz) * inv
    if (v < 0 || u + v > 1) return false
    const f = (e2x * qx + e2y * qy + e2z * qz) * inv
    if (!(f > 1e-4 && f < 1 - 1e-4)) return false
    const o = t * 3
    if (tris[o] === skip || tris[o + 1] === skip || tris[o + 2] === skip)
      return false
    ray[6] = f
    return true
  }

  /** Does a triangle in this cell, not yet tried by this query, block the ray? */
  const cellBlocks = (key: number, skip: number): boolean => {
    const px = ray[0],
      py = ray[1],
      pz = ray[2]
    const dx = ray[3],
      dy = ray[4],
      dz = ray[5]
    for (let e = first[key], end = first[key + 1]; e < end; e++) {
      const t = list[e]
      if (seen[t] === query) continue
      seen[t] = query
      // Both ends on one side of the triangle's plane, as most are, is a miss.
      const g = t * 12
      const mx = geo[g + 3],
        my = geo[g + 4],
        mz = geo[g + 5]
      const above =
        (px - geo[g]) * mx + (py - geo[g + 1]) * my + (pz - geo[g + 2]) * mz
      const across = dx * mx + dy * my + dz * mz
      if (above > 0 ? above + across > 0 : above + across < 0) continue
      if (crosses(t, skip) && cameTo(t)) {
        for (let h = RECENT - 1; h > 0; h--) recent[h] = recent[h - 1]
        recent[0] = t
        return true
      }
    }
    return false
  }

  /** Does the segment p→q cross a triangle (other than `skip`'s)? */
  return (
    px: number,
    py: number,
    pz: number,
    qx: number,
    qy: number,
    qz: number,
    skip: number,
    slot: number
  ): boolean => {
    const dx = qx - px,
      dy = qy - py,
      dz = qz - pz
    ray[0] = px
    ray[1] = py
    ray[2] = pz
    ray[3] = dx
    ray[4] = dy
    ray[5] = dz
    for (let h = 0; wasBlocked && h < RECENT; h++) {
      const t = recent[h]
      if (t < 0) break
      if (crosses(t, skip) && cameTo(t)) {
        for (; h > 0; h--) recent[h] = recent[h - 1]
        recent[0] = t
        return true
      }
    }

    query++
    const guess = stopped[slot]
    if (guess > 0) {
      const i = within(px + dx * guess, minX, cell, nx)
      const j = within(py + dy * guess, minY, cell, ny)
      const k = within(pz + dz * guess, minZ, cell, nz)
      if (cellBlocks((k * ny + j) * nx + i, skip)) {
        stopped[slot] = ray[6]
        wasBlocked = true
        return true
      }
      stopped[slot] = 0
    }
    wasBlocked = false

    // The part of the segment in the grid, from f0 to f1.
    const wx = 1 / dx,
      wy = 1 / dy,
      wz = 1 / dz
    let f0 = 0
    let f1 = 1
    if (dx !== 0) {
      const a = (minX - pad - px) * wx
      const b = (maxX + pad - px) * wx
      f0 = Math.max(f0, Math.min(a, b))
      f1 = Math.min(f1, Math.max(a, b))
    }
    if (dy !== 0) {
      const a = (minY - pad - py) * wy
      const b = (maxY + pad - py) * wy
      f0 = Math.max(f0, Math.min(a, b))
      f1 = Math.min(f1, Math.max(a, b))
    }
    if (dz !== 0) {
      const a = (minZ - pad - pz) * wz
      const b = (maxZ + pad - pz) * wz
      f0 = Math.max(f0, Math.min(a, b))
      f1 = Math.min(f1, Math.max(a, b))
    }
    if (!(f0 <= f1)) return false // wide of it, or not a number

    // From cell to cell, through whichever side is reached first.
    let i = within(px + dx * f0, minX, cell, nx)
    let j = within(py + dy * f0, minY, cell, ny)
    let k = within(pz + dz * f0, minZ, cell, nz)
    const ui = dx > 0 ? 1 : -1
    const uj = dy > 0 ? 1 : -1
    const uk = dz > 0 ? 1 : -1
    const sx = dx === 0 ? 0 : Math.abs(cell * wx)
    const sy = dy === 0 ? 0 : Math.abs(cell * wy)
    const sz = dz === 0 ? 0 : Math.abs(cell * wz)
    let fx =
      dx === 0 ? Infinity : (minX + (dx > 0 ? i + 1 : i) * cell - px) * wx
    let fy =
      dy === 0 ? Infinity : (minY + (dy > 0 ? j + 1 : j) * cell - py) * wy
    let fz =
      dz === 0 ? Infinity : (minZ + (dz > 0 ? k + 1 : k) * cell - pz) * wz
    for (;;) {
      if (cellBlocks((k * ny + j) * nx + i, skip)) {
        stopped[slot] = ray[6]
        wasBlocked = true
        return true
      }
      if (fx <= fy && fx <= fz) {
        if (fx > f1) return false
        i += ui
        if (i < 0 || i >= nx) return false
        fx += sx
      } else if (fy <= fz) {
        if (fy > f1) return false
        j += uj
        if (j < 0 || j >= ny) return false
        fy += sy
      } else {
        if (fz > f1) return false
        k += uk
        if (k < 0 || k >= nz) return false
        fz += sz
      }
    }
  }
}

/*
Each bone's distance to a vertex through the inside of the mesh: the nearest
point of the bone (sampled along it, nearest first) whose line to the vertex
crosses no surface, Infinity where none can be seen. The line starts a hair
inside the skin, along the vertex's inward normal. Bones are tried nearest
first and only while they could still be as near as the nearest seen (the
others stay at Infinity: nobody asks); if none is seen, plain distance (a
separate shell).
*/
function visibility(mesh: Welded, seg: Float64Array, nb: number) {
  const { n, pts, tris, span } = mesh
  const SAMPLES = 5 // evenly along the bone, both ends included
  const blocked = occluder(mesh, nb * (SAMPLES + 1))
  // Vertex normals (area-weighted), for the start a hair inside.
  const nrm = new Float64Array(n * 3)
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 3,
      b = tris[t + 1] * 3,
      c = tris[t + 2] * 3
    const ax = pts[a],
      ay = pts[a + 1],
      az = pts[a + 2]
    const ux = pts[b] - ax,
      uy = pts[b + 1] - ay,
      uz = pts[b + 2] - az
    const vx = pts[c] - ax,
      vy = pts[c + 1] - ay,
      vz = pts[c + 2] - az
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx
    nrm[a] += cx
    nrm[a + 1] += cy
    nrm[a + 2] += cz
    nrm[b] += cx
    nrm[b + 1] += cy
    nrm[b + 2] += cz
    nrm[c] += cx
    nrm[c + 1] += cy
    nrm[c + 2] += cz
  }
  const eps = (span || 1) * 0.002
  const left = new Float64Array(nb) // plain distances of the bones untried
  const out = new Float64Array(nb)

  /** From the plain distances of vertex i to those it can see, in place. */
  return (i: number, d2: Float64Array) => {
    if (blocked == null) return
    const x = pts[i * 3]
    const y = pts[i * 3 + 1]
    const z = pts[i * 3 + 2]
    const mx = nrm[i * 3]
    const my = nrm[i * 3 + 1]
    const mz = nrm[i * 3 + 2]
    const L = Math.hypot(mx, my, mz) || 1
    const px = x - (mx / L) * eps
    const py = y - (my / L) * eps
    const pz = z - (mz / L) * eps
    left.set(d2)
    out.fill(Infinity)
    let bestSeen = Infinity
    for (let tried = 0; tried < nb; tried++) {
      let k = -1
      let plain = Infinity
      for (let j = 0; j < nb; j++)
        if (left[j] < plain) {
          plain = left[j]
          k = j
        }
      if (k < 0 || plain > asNear(bestSeen)) break
      left[k] = Infinity
      const o = k * 7
      const ax = seg[o]
      const ay = seg[o + 1]
      const az = seg[o + 2]
      const ux = seg[o + 3]
      const uy = seg[o + 4]
      const uz = seg[o + 5]
      const along = ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / seg[o + 6]
      const near = along > 0 ? (along < 1 ? along : 1) : 0
      // The nearest point, then the samples outwards from it on both sides.
      let t = near
      let slot = k * (SAMPLES + 1) + SAMPLES
      let below = Math.ceil(near * (SAMPLES - 1)) - 1
      let above = Math.floor(near * (SAMPLES - 1)) + 1
      if (seg[o + 6] === Infinity) above = SAMPLES // a point has only the one
      for (;;) {
        const qx = ax + ux * t
        const qy = ay + uy * t
        const qz = az + uz * t
        const d = (qx - x) ** 2 + (qy - y) ** 2 + (qz - z) ** 2
        // At a distance of nothing (a vertex on a joint) the first bone has it.
        if (d > asNear(bestSeen) || d >= bestSeen * 4) break
        if (!blocked(px, py, pz, qx, qy, qz, i, slot)) {
          out[k] = d
          if (d < bestSeen) bestSeen = d
          break
        }
        if (below < 0 && above >= SAMPLES) break
        const lo = below / (SAMPLES - 1)
        const hi = above / (SAMPLES - 1)
        const down =
          above >= SAMPLES || (below >= 0 && along - lo <= hi - along)
        t = down ? lo : hi
        slot = k * (SAMPLES + 1) + (down ? below-- : above++)
      }
    }
    if (bestSeen < Infinity) d2.set(out)
  }
}

/** The furthest (squared) that still counts as near as the nearest. */
const asNear = (best: number) => best * 1.0001 + 1e-20

/** Which bones heat each vertex, and how hard. */
interface Heaters {
  /** The nearest bones of vertex i: `bone[start[i]]` to `bone[end[i]]`. */
  start: Int32Array
  end: Int32Array
  bone: number[]
  heat: Float64Array
}

/**
 * Goes through the vertices in `order`, which keeps neighbours together: what
 * hides a bone from one hides it from the next (see `occluder`).
 */
function findHeaters(
  mesh: Welded,
  area: Float64Array,
  bones: readonly HeatBone[],
  order: Int32Array,
  visible: boolean
): Heaters {
  const { n, pts } = mesh
  const nb = bones.length
  const seg = boneSegments(bones)
  const sees = visible ? visibility(mesh, seg, nb) : null
  const start = new Int32Array(n)
  const end = new Int32Array(n)
  const bone: number[] = []
  const heat = new Float64Array(n)
  const d2 = new Float64Array(nb)
  for (let p = 0; p < n; p++) {
    const i = order[p]
    boneDistances(seg, pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], d2)
    if (sees) sees(i, d2)
    let best = Infinity
    for (let k = 0; k < nb; k++) {
      const v = d2[k]
      if (!(v >= best)) best = v // NaN too, which then stays
    }
    const limit = asNear(best)
    start[i] = bone.length
    for (let k = 0; k < nb; k++) if (d2[k] <= limit) bone.push(k)
    end[i] = bone.length
    heat[i] = area[i] / Math.max(best, 1e-12)
  }
  return { start, end, bone, heat }
}

/*
NESTED DISSECTION: the order in which to eliminate the vertices. Cut the mesh
in two with a plane; the vertices along the cut (the separator) come last, and
each half is ordered the same way. Neither half then fills in the other, and a
body, being mostly tubes, has short cuts: every place along the axis (in
SLICES at most) is tried, for few vertices along the cut and halves not too uneven.

Each separator, and each piece too small to cut, is one block of the factor.
Blocks come children first, so a block's subtree is the run of blocks ending
with it.
*/
interface Blocks {
  /** Vertex at each place in the order; vertices with no edges at the end. */
  order: Int32Array
  /** Place of each vertex. */
  place: Int32Array
  /** Number of blocks; block b holds places `start[b]` to `start[b + 1]`. */
  count: number
  start: Int32Array
  /** How many blocks are its children, and the first block of its subtree. */
  children: Int32Array
  first: Int32Array
}

const SMALLEST_CUT = 12
const SLICES = 64
const ALL_AXES = 1000 // pieces larger than this are tried along all three

function dissect(pts: Float64Array, n: number, surface: Surface): Blocks {
  const { start: rows, cols } = surface
  const order = new Int32Array(n)
  let m = 0
  let end = n
  for (let i = 0; i < n; i++)
    if (rows[i + 1] > rows[i]) order[m++] = i
    else order[--end] = i
  const piece = new Int32Array(n) // which piece a vertex is in; -1, a separator
  let pieces = 1
  const slice = new Uint8Array(n)
  let slices = SLICES
  const side = new Uint8Array(n) // of the cut: 0 below, 2 above, + 1 along it
  const least = new Uint8Array(n) // of its slice and its neighbours'
  const most = new Uint8Array(n)
  const spare = new Int32Array(n)
  const cuts = new Int32Array(n)
  // How many vertices each slice has; and for a cut after each slice, how many
  // below it touch the other side, and how many above (as differences).
  const filled = new Int32Array(SLICES)
  const below = new Int32Array(SLICES)
  const above = new Int32Array(SLICES)
  // The best cut so far.
  let best = 0
  let bestAxis = 0
  let bestSlice = 0
  const start = new Int32Array(m + 1)
  const children = new Int32Array(m)
  const first = new Int32Array(m)
  let count = 0

  const emit = (hi: number, kids: number, from: number) => {
    children[count] = kids
    first[count] = from
    start[++count] = hi
  }

  /** Puts the vertices of a piece in slices along an axis. */
  const cutUp = (
    lo: number,
    hi: number,
    axis: number,
    from: number,
    size: number
  ) => {
    slices = Math.min(SLICES, Math.max(8, (hi - lo) >> 1))
    const scale = slices / size
    for (let p = lo; p < hi; p++) {
      const v = order[p]
      const s = (pts[v * 3 + axis] - from) * scale
      slice[v] = s < slices ? s : slices - 1
    }
  }

  /** Tries every cut along the axis the piece is sliced along. */
  const tryCuts = (lo: number, hi: number, axis: number) => {
    for (let s = 0; s < slices; s++) filled[s] = below[s] = above[s] = 0
    const id = piece[order[lo]]
    for (let p = lo; p < hi; p++) {
      const v = order[p]
      const s = slice[v]
      let l = s
      let m = s
      for (let e = rows[v]; e < rows[v + 1]; e++) {
        const j = cols[e]
        if (piece[j] !== id) continue
        const t = slice[j]
        if (t < l) l = t
        else if (t > m) m = t
      }
      least[v] = l
      most[v] = m
      filled[s]++
      below[s]++
      below[m]--
      above[l]++
      above[s]--
    }
    const size = hi - lo
    let under = 0
    let b = 0
    let a = 0
    for (let s = 0; s < slices - 1; s++) {
      under += filled[s]
      b += below[s]
      a += above[s]
      if (under === 0 || under === size) continue
      const cut = Math.min(a, b)
      const even = Math.min(under, size - under) / size
      const score = (cut + 1) ** 3 / (even * even)
      if (score < best) {
        best = score
        bestAxis = axis
        bestSlice = s
      }
    }
  }

  /** Orders `order[lo..hi)`; returns how many blocks it left parentless. */
  const split = (lo: number, hi: number): number => {
    const size = hi - lo
    if (size === 0) return 0
    const from = count
    if (size <= SMALLEST_CUT) {
      emit(hi, 0, from)
      return 1
    }
    let x0 = Infinity,
      y0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity,
      z1 = -Infinity
    for (let p = lo; p < hi; p++) {
      const v = order[p] * 3
      const x = pts[v],
        y = pts[v + 1],
        z = pts[v + 2]
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      if (z < z0) z0 = z
      if (z > z1) z1 = z
    }
    const ex = x1 - x0
    const ey = y1 - y0
    const ez = z1 - z0
    const longest = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2
    best = Infinity
    if (size > ALL_AXES) {
      if (longest !== 0 && ex > 0) {
        cutUp(lo, hi, 0, x0, ex)
        tryCuts(lo, hi, 0)
      }
      if (longest !== 1 && ey > 0) {
        cutUp(lo, hi, 1, y0, ey)
        tryCuts(lo, hi, 1)
      }
      if (longest !== 2 && ez > 0) {
        cutUp(lo, hi, 2, z0, ez)
        tryCuts(lo, hi, 2)
      }
    }
    const from3 = [x0, y0, z0]
    const size3 = [ex, ey, ez]
    cutUp(lo, hi, longest, from3[longest], size3[longest])
    tryCuts(lo, hi, longest)
    if (bestAxis !== longest) {
      cutUp(lo, hi, bestAxis, from3[bestAxis], size3[bestAxis])
      tryCuts(lo, hi, bestAxis)
    }
    if (best === Infinity) {
      // All in one place, as near as makes no difference.
      emit(hi, 0, from)
      return 1
    }
    // The separator is one side's rim along the cut, whichever is shorter:
    // sort into the piece below, the piece above and the separator.
    let nb = 0
    let na = 0
    let under = 0
    const id = piece[order[lo]]
    for (let p = lo; p < hi; p++) {
      const v = order[p]
      const up = slice[v] > bestSlice
      const touches = up ? least[v] <= bestSlice : most[v] > bestSlice
      if (touches) {
        if (up) na++
        else nb++
      }
      if (!up) under++
      side[v] = up ? (touches ? 3 : 2) : touches ? 1 : 0
    }
    const rim = nb <= na ? 1 : 3
    const allRim = rim === 1 ? nb === under : na === size - under
    const idBelow = pieces++
    const idAbove = pieces++
    let keep = lo
    let up = 0
    let cut = 0
    for (let p = lo; p < hi; p++) {
      const v = order[p]
      let s = side[v]
      if (s === rim) {
        // One with no neighbour left on its own side can cross to the other
        // (unless that is all of them, which would leave the piece uncut).
        let needed = allRim
        for (let e = rows[v]; e < rows[v + 1] && !needed; e++)
          needed = piece[cols[e]] === id && side[cols[e]] === rim - 1
        if (needed) {
          cuts[cut++] = v
          continue
        }
        s = 3 - rim
      }
      if (s < 2) order[keep++] = v
      else spare[up++] = v
    }
    const midway = keep
    for (let c = 0; c < up; c++) order[keep++] = spare[c]
    for (let c = 0; c < cut; c++) {
      order[keep++] = cuts[c]
      piece[cuts[c]] = -1
    }
    for (let p = lo; p < midway; p++) piece[order[p]] = idBelow
    for (let p = midway; p < hi - cut; p++) piece[order[p]] = idAbove
    const kids = split(lo, midway) + split(midway, hi - cut)
    if (cut === 0) return kids
    emit(hi, kids, from)
    return 1
  }
  split(0, m)

  const place = new Int32Array(n)
  for (let p = 0; p < n; p++) place[order[p]] = p
  return { order, place, count, start, children, first }
}

/*
THE FACTOR, A = UᵀU, by the multifrontal method. A block with s vertices of
its own touches b later ones (its rim); its rows of U are dense, s by s + b,
stored at `at`, with the diagonal inverted. Taking them out leaves a b by b
matrix, which is added into the block's parent.
*/
interface Factor {
  blocks: Blocks
  /** Places in the rim of block b: `rim[rimStart[b]]` to `rim[rimStart[b + 1]]`. */
  rimStart: Int32Array
  rim: Int32Array
  at: Int32Array
  u: Float64Array
  /** The most s + b of any block. */
  widest: number
}

/** Null if the matrix is not positive definite, to rounding. */
function factorise(
  blocks: Blocks,
  { start: rows, cols, vals }: Surface,
  heat: Float64Array
): Factor | null {
  const { order, place, count, start, children } = blocks
  const n = order.length

  // The rims, and how much room everything takes.
  const rimStart = new Int32Array(count + 1)
  let rim = new Int32Array(n * 8 + 64)
  const at = new Int32Array(count + 1)
  const mark = new Int32Array(n).fill(-1)
  const waiting = new Int32Array(count + 1) // blocks whose parent is to come
  let depth = 0
  let room = 0
  let most = 0
  let widest = 0
  for (let b = 0; b < count; b++) {
    const end = start[b + 1]
    const from = rimStart[b]
    let r = from
    if (rim.length < from + n) {
      const more = new Int32Array(rim.length * 2 + n)
      more.set(rim)
      rim = more
    }
    for (let p = start[b]; p < end; p++) {
      const v = order[p]
      for (let e = rows[v]; e < rows[v + 1]; e++) {
        const j = place[cols[e]]
        if (j >= end && mark[j] !== b) {
          mark[j] = b
          rim[r++] = j
        }
      }
    }
    let freed = 0
    for (let c = children[b]; c > 0; c--) {
      const kid = waiting[--depth]
      const w = rimStart[kid + 1] - rimStart[kid]
      freed += w * w
      for (let e = rimStart[kid]; e < rimStart[kid + 1]; e++) {
        const j = rim[e]
        if (j >= end && mark[j] !== b) {
          mark[j] = b
          rim[r++] = j
        }
      }
    }
    if (r - from > 64) rim.subarray(from, r).sort()
    else
      for (let i = from + 1; i < r; i++) {
        const j = rim[i]
        let k = i - 1
        while (k >= from && rim[k] > j) {
          rim[k + 1] = rim[k]
          k--
        }
        rim[k + 1] = j
      }
    waiting[depth++] = b
    rimStart[b + 1] = r
    const w = r - from
    const f = end - start[b] + w
    at[b + 1] = at[b] + (end - start[b]) * f
    room += w * w - freed
    if (room > most) most = room
    if (f > widest) widest = f
  }

  const u = new Float64Array(at[count])
  const front = new Float64Array(widest * widest)
  const stack = new Float64Array(most)
  const local = new Int32Array(n)
  depth = 0
  let top = 0
  for (let b = 0; b < count; b++) {
    const p0 = start[b]
    const s = start[b + 1] - p0
    const r0 = rimStart[b]
    const f = s + rimStart[b + 1] - r0
    front.fill(0, 0, f * f)
    for (let i = 0; i < s; i++) local[p0 + i] = i
    for (let i = s; i < f; i++) local[rim[r0 + i - s]] = i
    for (let i = 0; i < s; i++) {
      const v = order[p0 + i]
      let sum = heat[v]
      for (let e = rows[v]; e < rows[v + 1]; e++) {
        sum += vals[e]
        const j = place[cols[e]]
        if (j > p0 + i) front[i * f + local[j]] = -vals[e]
      }
      front[i * f + i] += sum
    }
    for (let c = children[b]; c > 0; c--) {
      const kid = waiting[--depth]
      const k0 = rimStart[kid]
      const w = rimStart[kid + 1] - k0
      top -= w * w
      addKid(front, f, stack, top, w, rim, k0, local)
    }
    if (!eliminate(front, f, s)) return null
    u.set(front.subarray(0, s * f), at[b])
    for (let i = s; i < f; i++) {
      const w = f - s
      const o = top + (i - s) * w - s
      for (let j = i; j < f; j++) stack[o + j] = front[i * f + j]
    }
    top += (f - s) * (f - s)
    waiting[depth++] = b
  }
  return { blocks, rimStart, rim, at, u, widest }
}

/** Adds what a child block left (upper triangle, w by w) into the front. */
function addKid(
  front: Float64Array,
  f: number,
  stack: Float64Array,
  top: number,
  w: number,
  rim: Int32Array,
  k0: number,
  local: Int32Array
) {
  for (let i = 0; i < w; i++) {
    const row = local[rim[k0 + i]] * f
    const o = top + i * w
    for (let j = i; j < w; j++) front[row + local[rim[k0 + j]]] += stack[o + j]
  }
}

/** Takes the first s rows out of a dense f by f matrix (upper triangle). */
function eliminate(a: Float64Array, f: number, s: number): boolean {
  for (let k0 = 0; k0 < s; ) {
    const k1 = Math.min(k0 + 4, s)
    for (let k = k0; k < k1; k++) {
      const rk = k * f
      for (let h = k0; h < k; h++) {
        const x = a[h * f + k]
        const rh = h * f
        for (let j = k; j < f; j++) a[rk + j] -= x * a[rh + j]
      }
      const d = a[rk + k]
      if (!(d > 0 && d < Infinity)) return false
      const inv = 1 / Math.sqrt(d)
      a[rk + k] = inv
      for (let j = k + 1; j < f; j++) a[rk + j] *= inv
    }
    if (k1 - k0 === 4) {
      const r0 = k0 * f
      const r1 = r0 + f
      const r2 = r1 + f
      const r3 = r2 + f
      for (let i = k1; i < f; i++) {
        const x0 = a[r0 + i]
        const x1 = a[r1 + i]
        const x2 = a[r2 + i]
        const x3 = a[r3 + i]
        const ri = i * f
        for (let j = i; j < f; j++)
          a[ri + j] -=
            x0 * a[r0 + j] + x1 * a[r1 + j] + x2 * a[r2 + j] + x3 * a[r3 + j]
      }
    } else
      for (let k = k0; k < k1; k++) {
        const rk = k * f
        for (let i = k1; i < f; i++) {
          const x = a[rk + i]
          const ri = i * f
          for (let j = i; j < f; j++) a[ri + j] -= x * a[rk + j]
        }
      }
    k0 = k1
  }
  return true
}

/** The four strongest bones of each solver vertex, strongest first. */
class Strongest {
  bone: Int32Array
  weight: Float64Array
  constructor(n: number) {
    this.bone = new Int32Array(n * 4)
    this.weight = new Float64Array(n * 4)
  }
  /** Bones are offered in order; of equals, the first comes first. */
  offer(i: number, k: number, w: number) {
    const { bone, weight } = this
    const o = i * 4
    if (!(w > 1e-4) || w <= weight[o + 3]) return
    let s = o + 3
    while (s > o && weight[s - 1] < w) {
      weight[s] = weight[s - 1]
      bone[s] = bone[s - 1]
      s--
    }
    weight[s] = w
    bone[s] = k
  }
}

/*
ONE BONE. Start from the answer at the heaters, x = p: every vertex as warm as
its nearest bone makes it. That is already right but where a vertex and its
neighbour have different bones, so what is left over, r, is nothing but at
those seams, and the correction e = A⁻¹r fades away from them.

A is an M-matrix, so inside a region with no r in it e is nowhere larger than
at the region's rim. A subtree of blocks is such a region: if there is no seam
in it and e is negligible all round its rim, it is negligible within, and the
whole subtree is skipped. Most of the body is, for most bones.
*/
const NEGLIGIBLE = 1e-5

function solveBones(
  { blocks, rimStart, rim, at, u, widest }: Factor,
  { start: rows, cols, vals }: Surface,
  bonesOf: VerticesOfBones,
  nb: number,
  out: Strongest
) {
  const { order, place, count, start, children, first } = blocks
  const n = order.length
  const blockOf = new Int32Array(n)
  const parent = new Int32Array(count).fill(-1)
  const waiting = new Int32Array(count + 1)
  let depth = 0
  for (let b = 0; b < count; b++) {
    blockOf.fill(b, start[b], start[b + 1])
    for (let c = children[b]; c > 0; c--) parent[waiting[--depth]] = b
    waiting[depth++] = b
  }
  const own = new Float64Array(n) // p, by place
  const e = new Float64Array(n) // r, then the correction, by place
  const live = new Uint8Array(count) // is there any r in the subtree?
  const visited = new Int32Array(count)
  const t = new Float64Array(widest)

  for (let k = 0; k < nb; k++) {
    const v0 = bonesOf.start[k]
    const v1 = bonesOf.start[k + 1]
    if (v0 === v1) continue
    for (let h = v0; h < v1; h++)
      own[place[bonesOf.vertex[h]]] = bonesOf.share[h]
    for (let h = v0; h < v1; h++) {
      const v = bonesOf.vertex[h]
      const i = place[v]
      const mine = own[i]
      for (let q = rows[v]; q < rows[v + 1]; q++) {
        const j = place[cols[q]]
        const theirs = own[j]
        if (theirs === mine) continue
        e[i] += vals[q] * (theirs - mine)
        live[blockOf[i]] = 1
        if (theirs === 0) {
          e[j] += vals[q] * mine
          live[blockOf[j]] = 1
        }
      }
    }
    for (let b = 0; b < count; b++) {
      if (live[b] === 0) continue
      if (parent[b] >= 0) live[parent[b]] = 1
      forward(
        u,
        at[b],
        e,
        start[b],
        start[b + 1],
        rim,
        rimStart[b],
        rimStart[b + 1],
        t
      )
    }
    let visits = 0
    for (let b = count - 1; b >= 0; ) {
      if (live[b] === 0) {
        let q = rimStart[b]
        const end = rimStart[b + 1]
        while (q < end && Math.abs(e[rim[q]]) < NEGLIGIBLE) q++
        if (q === end) {
          b = first[b] - 1
          continue
        }
      }
      backward(
        u,
        at[b],
        e,
        start[b],
        start[b + 1],
        rim,
        rimStart[b],
        rimStart[b + 1],
        t
      )
      visited[visits++] = b
      live[b--] = 0
    }
    while (visits > 0) {
      const b = visited[--visits]
      for (let i = start[b]; i < start[b + 1]; i++) {
        out.offer(order[i], k, own[i] + e[i])
        own[i] = 0
        e[i] = 0
      }
    }
    // Those no block visited came to: wholly their own bone's.
    for (let h = v0; h < v1; h++) {
      const i = place[bonesOf.vertex[h]]
      if (own[i] === 0) continue
      out.offer(order[i], k, own[i])
      own[i] = 0
    }
  }
}

/** Solves Uᵀy = x for one block, and takes y from the rim. */
function forward(
  u: Float64Array,
  o: number,
  x: Float64Array,
  p0: number,
  p1: number,
  rim: Int32Array,
  r0: number,
  r1: number,
  t: Float64Array
) {
  const s = p1 - p0
  const f = s + r1 - r0
  for (let i = 0; i < s; i++) t[i] = x[p0 + i]
  for (let i = s; i < f; i++) t[i] = 0
  for (let k = 0; k < s; k++, o += f) {
    const y = t[k] * u[o + k]
    x[p0 + k] = y
    if (y === 0) continue
    for (let i = k + 1; i < f; i++) t[i] -= u[o + i] * y
  }
  for (let i = s; i < f; i++) x[rim[r0 + i - s]] += t[i]
}

/** Solves Ux = y for one block, in place, given x round the rim. */
function backward(
  u: Float64Array,
  o: number,
  x: Float64Array,
  p0: number,
  p1: number,
  rim: Int32Array,
  r0: number,
  r1: number,
  t: Float64Array
) {
  const s = p1 - p0
  const f = s + r1 - r0
  for (let i = s; i < f; i++) t[i] = x[rim[r0 + i - s]]
  o += s * f
  for (let k = s - 1; k >= 0; k--) {
    o -= f
    // Four sums at once, as each addition waits for the one before it.
    let a = 0
    let b = 0
    let c = 0
    let d = 0
    let i = k + 1
    for (; i + 3 < f; i += 4) {
      a += u[o + i] * t[i]
      b += u[o + i + 1] * t[i + 1]
      c += u[o + i + 2] * t[i + 2]
      d += u[o + i + 3] * t[i + 3]
    }
    for (; i < f; i++) a += u[o + i] * t[i]
    x[p0 + k] = t[k] = (x[p0 + k] - (a + b + c + d)) * u[o + k]
  }
}

/** The vertices each bone heats, with 1 / how many bones share the vertex. */
interface VerticesOfBones {
  start: Int32Array
  vertex: Int32Array
  share: Float64Array
}

function verticesOfBones(
  { start, end, bone }: Heaters,
  nb: number
): VerticesOfBones {
  const from = new Int32Array(nb + 1)
  for (const k of bone) from[k + 1]++
  for (let k = 0; k < nb; k++) from[k + 1] += from[k]
  const fill = from.slice()
  const vertex = new Int32Array(bone.length)
  const share = new Float64Array(bone.length)
  for (let i = 0; i < start.length; i++)
    for (let h = start[i]; h < end[i]; h++) {
      const o = fill[bone[h]]++
      vertex[o] = i
      share[o] = 1 / (end[i] - start[i])
    }
  return { start: from, vertex, share }
}

/*
The slow way, one bone at a time by conjugate gradients: for a caller who caps
the iterations (whose answer is wherever that many steps get to), and for a
matrix that will not factor.
*/
function solveByIteration(
  surface: Surface,
  heat: Float64Array,
  bonesOf: VerticesOfBones,
  nb: number,
  maxIt: number,
  out: Strongest
) {
  const { start: rows, cols, vals } = surface
  const n = heat.length
  const diag = heat.slice()
  let finite = true
  for (let i = 0; i < n; i++) {
    for (let e = rows[i]; e < rows[i + 1]; e++) diag[i] += vals[e]
    if (!(diag[i] < Infinity)) finite = false
  }
  // A vertex that is not a number spoils every sum: the first guess stands.
  if (!finite) maxIt = 0
  const mul = (x: Float64Array, y: Float64Array) => {
    for (let i = 0; i < n; i++) {
      let s = diag[i] * x[i]
      for (let e = rows[i]; e < rows[i + 1]; e++) s -= vals[e] * x[cols[e]]
      y[i] = s
    }
  }
  const x = new Float64Array(n)
  const r = new Float64Array(n)
  const p = new Float64Array(n)
  const Ap = new Float64Array(n)
  for (let k = 0; k < nb; k++) {
    if (bonesOf.start[k] === bonesOf.start[k + 1]) continue
    x.fill(0)
    r.fill(0)
    let r0 = 0
    for (let h = bonesOf.start[k]; h < bonesOf.start[k + 1]; h++) {
      const i = bonesOf.vertex[h]
      x[i] = bonesOf.share[h]
      r[i] = heat[i] * bonesOf.share[h]
      r0 += r[i] * r[i]
    }
    mul(x, Ap)
    let rz = 0
    for (let i = 0; i < n; i++) {
      r[i] -= Ap[i]
      p[i] = diag[i] > 0 ? r[i] / diag[i] : 0
      rz += r[i] * p[i]
    }
    for (let it = 0; it < maxIt && rz > 1e-24 * Math.max(r0, 1e-30); it++) {
      mul(p, Ap)
      let pAp = 0
      for (let i = 0; i < n; i++) pAp += p[i] * Ap[i]
      if (!(pAp > 0)) break
      const alpha = rz / pAp
      let next = 0
      for (let i = 0; i < n; i++) {
        x[i] += alpha * p[i]
        r[i] -= alpha * Ap[i]
        if (diag[i] > 0) next += (r[i] * r[i]) / diag[i]
      }
      const beta = next / rz
      rz = next
      for (let i = 0; i < n; i++)
        p[i] = (diag[i] > 0 ? r[i] / diag[i] : 0) + beta * p[i]
    }
    for (let i = 0; i < n; i++) out.offer(i, k, x[i])
  }
}

/** The iterations a solve may take, unless the caller says. */
const ITERATIONS = 400

/**
 * Skin weights for a mesh (positions xyz, indices in threes) from bone
 * segments. `iterations` caps each solve: below the usual 400 it is done by
 * iteration, slowly; otherwise the solution is exact.
 */
export function boneHeat(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  bones: readonly HeatBone[],
  options: { iterations?: number; visible?: boolean } = {}
): SkinWeights {
  const n0 = Math.floor(positions.length / 3)
  const nb = bones.length
  const mesh = weldMesh(positions, indices)
  const { weld, n } = mesh
  const surface = laplacian(mesh)
  const blocks = dissect(mesh.pts, n, surface)
  const heaters = findHeaters(
    mesh,
    surface.area,
    bones,
    blocks.order,
    !!options.visible
  )
  const { heat } = heaters
  // A vertex that is nowhere has no triangles left, and no heat either.
  for (let i = 0; i < n; i++) if (!(heat[i] < Infinity)) heat[i] = 0

  const bonesOf = verticesOfBones(heaters, nb)
  const strongest = new Strongest(n)
  const maxIt = options.iterations ?? ITERATIONS
  const factor = maxIt >= ITERATIONS ? factorise(blocks, surface, heat) : null
  if (factor) solveBones(factor, surface, bonesOf, nb, strongest)
  else solveByIteration(surface, heat, bonesOf, nb, maxIt, strongest)

  // The four strongest per vertex, normalised; a vertex no heat reached
  // (no area: a stray point) goes wholly to its nearest bone.
  const indicesOut = new Float32Array(n0 * 4)
  const weightsOut = new Float32Array(n0 * 4)
  const { bone, weight } = strongest
  for (let v = 0; v < n0; v++) {
    const i = weld[v]
    const o = i * 4
    const sum = weight[o] + weight[o + 1] + weight[o + 2] + weight[o + 3]
    if (sum > 0)
      for (let s = 0; s < 4 && weight[o + s] > 0; s++) {
        indicesOut[v * 4 + s] = bones[bone[o + s]].index
        weightsOut[v * 4 + s] = weight[o + s] / sum
      }
    else {
      const h = heaters.start[i]
      const k = h < heaters.end[i] ? heaters.bone[h] : 0
      indicesOut[v * 4] = bones[k].index
      weightsOut[v * 4] = 1
    }
  }
  return { indices: indicesOut, weights: weightsOut }
}
