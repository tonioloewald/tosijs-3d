/*
BINDING A MESH TO A SKELETON BY BONE HEAT (Baran & Popović, "Automatic
Rigging and Animation of 3D Characters", 2007): auto-rig step 2 (#3349).

Each bone is a heater. A vertex is warmed by the bones nearest it, and the
heat spreads over the surface, so a bone's weight falls off smoothly across
a joint and follows the skin rather than straight-line distance (an arm held
against the side does not take the hip's weight). Per bone `i`:

    (L + M·H) wᵢ = M·H·pᵢ

where L is the cotangent Laplacian of the surface, M each vertex's area, H
how strongly the nearest bone holds a vertex (1 / distance²) and pᵢ is 1
where bone i is the nearest. Every bone has the same matrix, so it is factored
once (`sparse-cholesky`) and each bone's answer read off it; the result keeps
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
import { dissect, factorise, solveFour } from './sparse-cholesky.js'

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

/*
SEGMENT AGAINST THE MESH: does anything lie between two points? A uniform grid
of triangle boxes, walked cell by cell from the first point; a hit is strictly
between the ends (Möller–Trumbore). Neighbouring vertices asking about one bone
are usually blocked by the same triangle, so the last one to block each
`asker` (a bone's number) is tried first. Exported for its test.
*/
export function occluder(at: Float64Array, tris: Int32Array, askers: number) {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < at.length; i++) {
    const k = i % 3
    if (at[i] < lo[k]) lo[k] = at[i]
    if (at[i] > hi[k]) hi[k] = at[i]
  }
  const nt = tris.length / 3
  const [minX, minY, minZ] = lo
  const span = Math.max(hi[0] - minX, hi[1] - minY, hi[2] - minZ) || 1
  // Three cells a side for each a cube of that many triangles would have (one
  // and a half took twice as long), at most 96.
  const side = Math.max(4, Math.min(96, Math.round(Math.cbrt(nt) * 3)))
  const cell = span / side
  const nx = Math.ceil((hi[0] - minX) / cell) + 1
  const ny = Math.ceil((hi[1] - minY) / cell) + 1
  const nz = Math.ceil((hi[2] - minZ) / cell) + 1

  // Each triangle as a corner and two edges, and in every cell its box meets.
  const tri = new Float64Array(nt * 9)
  const box = new Int32Array(nt * 6)
  const start = new Int32Array(nx * ny * nz + 1)
  const n = [nx, ny, nz]
  for (let t = 0; t < nt; t++) {
    for (let k = 0; k < 3; k++) {
      const a = at[tris[t * 3] * 3 + k]
      const b = at[tris[t * 3 + 1] * 3 + k]
      const c = at[tris[t * 3 + 2] * 3 + k]
      tri[t * 9 + k] = a
      tri[t * 9 + 3 + k] = b - a
      tri[t * 9 + 6 + k] = c - a
      const cellOf = (x: number) =>
        Math.max(0, Math.min(n[k] - 1, Math.floor((x - lo[k]) / cell)))
      box[t * 6 + k] = cellOf(Math.min(a, b, c))
      box[t * 6 + 3 + k] = cellOf(Math.max(a, b, c))
    }
  }
  const eachCell = (t: number, f: (c: number) => void) => {
    const b = t * 6
    for (let k = box[b + 2]; k <= box[b + 5]; k++)
      for (let j = box[b + 1]; j <= box[b + 4]; j++)
        for (let i = box[b]; i <= box[b + 3]; i++) f((k * ny + j) * nx + i)
  }
  for (let t = 0; t < nt; t++) eachCell(t, (c) => start[c + 1]++)
  for (let c = 0; c < nx * ny * nz; c++) start[c + 1] += start[c]
  const end = start.slice()
  const items = new Int32Array(start[nx * ny * nz])
  for (let t = 0; t < nt; t++) eachCell(t, (c) => (items[end[c]++] = t))

  const hits = (
    t: number,
    px: number,
    py: number,
    pz: number,
    dx: number,
    dy: number,
    dz: number
  ): boolean => {
    const o = t * 9
    const e1x = tri[o + 3]
    const e1y = tri[o + 4]
    const e1z = tri[o + 5]
    const e2x = tri[o + 6]
    const e2y = tri[o + 7]
    const e2z = tri[o + 8]
    const hx = dy * e2z - dz * e2y
    const hy = dz * e2x - dx * e2z
    const hz = dx * e2y - dy * e2x
    const det = e1x * hx + e1y * hy + e1z * hz
    if (Math.abs(det) < 1e-14) return false
    const inv = 1 / det
    const sx = px - tri[o]
    const sy = py - tri[o + 1]
    const sz = pz - tri[o + 2]
    const u = (sx * hx + sy * hy + sz * hz) * inv
    if (u < 0 || u > 1) return false
    const qx = sy * e1z - sz * e1y
    const qy = sz * e1x - sx * e1z
    const qz = sx * e1y - sy * e1x
    const v = (dx * qx + dy * qy + dz * qz) * inv
    if (v < 0 || u + v > 1) return false
    const f = (e2x * qx + e2y * qy + e2z * qz) * inv
    return f > 1e-4 && f < 1 - 1e-4
  }

  const seen = new Int32Array(nt).fill(-1)
  let query = 0
  const lastFor = new Int32Array(askers).fill(-1)
  /** Does the segment from p to q cross a triangle (other than vertex `skip`'s)? */
  return (
    px: number,
    py: number,
    pz: number,
    qx: number,
    qy: number,
    qz: number,
    skip: number,
    asker: number
  ): boolean => {
    const last = lastFor[asker]
    query++
    const dx = qx - px
    const dy = qy - py
    const dz = qz - pz
    const mine = (t: number) =>
      tris[t * 3] === skip ||
      tris[t * 3 + 1] === skip ||
      tris[t * 3 + 2] === skip
    if (last >= 0 && !mine(last)) {
      if (hits(last, px, py, pz, dx, dy, dz)) return true
      seen[last] = query
    }
    // Where along the segment (0 to 1) it next leaves its cell, each way.
    let i = Math.floor((px - minX) / cell)
    let j = Math.floor((py - minY) / cell)
    let k = Math.floor((pz - minZ) / cell)
    const si = dx > 0 ? 1 : -1
    const sj = dy > 0 ? 1 : -1
    const sk = dz > 0 ? 1 : -1
    let fx =
      dx === 0 ? Infinity : (minX + (i + (dx > 0 ? 1 : 0)) * cell - px) / dx
    let fy =
      dy === 0 ? Infinity : (minY + (j + (dy > 0 ? 1 : 0)) * cell - py) / dy
    let fz =
      dz === 0 ? Infinity : (minZ + (k + (dz > 0 ? 1 : 0)) * cell - pz) / dz
    const gx = cell / Math.abs(dx)
    const gy = cell / Math.abs(dy)
    const gz = cell / Math.abs(dz)
    for (;;) {
      if (i >= 0 && i < nx && j >= 0 && j < ny && k >= 0 && k < nz) {
        const c = (k * ny + j) * nx + i
        for (let q = start[c]; q < start[c + 1]; q++) {
          const t = items[q]
          if (seen[t] === query) continue
          seen[t] = query
          if (!hits(t, px, py, pz, dx, dy, dz) || mine(t)) continue
          lastFor[asker] = t
          return true
        }
      }
      if (fx <= fy && fx <= fz) {
        if (fx > 1) return false
        i += si
        fx += gx
      } else if (fy <= fz) {
        if (fy > 1) return false
        j += sj
        fy += gy
      } else {
        // Not `fz > 1`: a segment with no length has nowhere to go.
        if (!(fz <= 1)) return false
        k += sk
        fz += gz
      }
    }
  }
}

function segmentDistance2(p: Vec3, a: Vec3, b: Vec3): number {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const abz = b.z - a.z
  const l2 = abx * abx + aby * aby + abz * abz
  let t =
    l2 > 0
      ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2
      : 0
  t = Math.max(0, Math.min(1, t))
  const dx = p.x - (a.x + abx * t)
  const dy = p.y - (a.y + aby * t)
  const dz = p.z - (a.z + abz * t)
  return dx * dx + dy * dy + dz * dz
}

/**
 * Skin weights for a mesh (positions xyz, indices in threes) from bone
 * segments.
 */
export function boneHeat(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  bones: readonly HeatBone[],
  options: {
    /** @deprecated Ignored: the solve is exact, not iterated. */
    iterations?: number
    visible?: boolean
  } = {}
): SkinWeights {
  const n0 = Math.floor(positions.length / 3)

  // Weld: one solver vertex per distinct position.
  let span = 0
  for (let i = 0; i < positions.length; i++) {
    const v = positions[i]
    if (Number.isFinite(v)) span = Math.max(span, Math.abs(v))
  }
  const q = (span || 1) * 1e-6
  const key = new Map<string, number>()
  const weld = new Int32Array(n0)
  const pts: Vec3[] = []
  for (let i = 0; i < n0; i++) {
    const x = positions[i * 3]
    const y = positions[i * 3 + 1]
    const z = positions[i * 3 + 2]
    const k = `${Math.round(x / q)},${Math.round(y / q)},${Math.round(z / q)}`
    let w = key.get(k)
    if (w == null) {
      w = pts.length
      key.set(k, w)
      pts.push({ x, y, z })
    }
    weld[i] = w
  }
  const n = pts.length
  const at = Float64Array.from(pts.flatMap((p) => [p.x, p.y, p.z]))

  // Cotangent Laplacian (negative cotangents clamped, so it stays positive
  // semi-definite on poor triangles) and a third of each triangle's area.
  const edges: Array<Map<number, number>> = Array.from(
    { length: n },
    () => new Map()
  )
  const area = new Float64Array(n)
  const addEdge = (i: number, j: number, w: number) => {
    edges[i].set(j, (edges[i].get(j) ?? 0) + w)
    edges[j].set(i, (edges[j].get(i) ?? 0) + w)
  }
  const tris = Math.floor(indices.length / 3)
  for (let t = 0; t < tris; t++) {
    const ia = weld[indices[t * 3]]
    const ib = weld[indices[t * 3 + 1]]
    const ic = weld[indices[t * 3 + 2]]
    if (ia === ib || ib === ic || ia === ic) continue
    const A = pts[ia]
    const B = pts[ib]
    const C = pts[ic]
    if (!Number.isFinite(A.x + B.x + C.x + A.y + B.y + C.y + A.z + B.z + C.z))
      continue
    const cross = (u: Vec3, v: Vec3) => {
      const x = u.y * v.z - u.z * v.y
      const y = u.z * v.x - u.x * v.z
      const z = u.x * v.y - u.y * v.x
      return Math.hypot(x, y, z)
    }
    const d = (u: Vec3, v: Vec3): Vec3 => ({
      x: u.x - v.x,
      y: u.y - v.y,
      z: u.z - v.z,
    })
    const dot = (u: Vec3, v: Vec3) => u.x * v.x + u.y * v.y + u.z * v.z
    const twice = cross(d(B, A), d(C, A))
    if (twice < 1e-20) continue
    for (const i of [ia, ib, ic]) area[i] += twice / 6
    // The cotangent at each corner weights the edge opposite it.
    const cot = (o: Vec3, p: Vec3, r: Vec3) => {
      const u = d(p, o)
      const v = d(r, o)
      return dot(u, v) / Math.max(cross(u, v), 1e-20)
    }
    addEdge(ib, ic, Math.max(0, cot(A, B, C)) / 2)
    addEdge(ia, ic, Math.max(0, cot(B, A, C)) / 2)
    addEdge(ia, ib, Math.max(0, cot(C, A, B)) / 2)
  }

  // Which bones heat each vertex, and how hard.
  const nb = bones.length
  const nearest: number[][] = []
  const heat = new Float64Array(n)
  const sees = options.visible ? visibility() : null
  for (let i = 0; i < n; i++) {
    let best = Infinity
    const d2 = sees
      ? sees(i)
      : bones.map((b) => segmentDistance2(pts[i], b.a, b.b))
    for (let k = 0; k < nb; k++) best = Math.min(best, d2[k])
    const near: number[] = []
    for (let k = 0; k < nb; k++)
      if (d2[k] <= best * 1.0001 + 1e-20) near.push(k)
    nearest.push(near)
    heat[i] = area[i] / Math.max(best, 1e-12)
  }

  /*
  Each bone's distance to vertex i through the inside of the mesh: the
  nearest point of the bone (sampled along it, nearest first) whose line to
  the vertex crosses no surface, Infinity where none can be seen. The line
  starts a hair inside the skin, along the vertex's inward normal. Bones are
  tried nearest first and only while they could still win (within twice
  the nearest seen); if none is seen, plain distance (a separate shell).
  */
  function visibility() {
    const tris: number[] = []
    for (let t = 0; t < Math.floor(indices.length / 3); t++) {
      const a = weld[indices[t * 3]]
      const b = weld[indices[t * 3 + 1]]
      const c = weld[indices[t * 3 + 2]]
      if (a !== b && b !== c && a !== c) tris.push(a, b, c)
    }
    const tri = Int32Array.from(tris)
    const blocked = occluder(at, tri, nb)
    // Vertex normals (area-weighted), for the start a hair inside.
    const nrm = new Float64Array(n * 3)
    for (let t = 0; t < tri.length; t += 3) {
      const A = pts[tri[t]],
        B = pts[tri[t + 1]],
        C = pts[tri[t + 2]]
      const ux = B.x - A.x,
        uy = B.y - A.y,
        uz = B.z - A.z
      const vx = C.x - A.x,
        vy = C.y - A.y,
        vz = C.z - A.z
      const cx = uy * vz - uz * vy,
        cy = uz * vx - ux * vz,
        cz = ux * vy - uy * vx
      for (const k of [tri[t], tri[t + 1], tri[t + 2]]) {
        nrm[k * 3] += cx
        nrm[k * 3 + 1] += cy
        nrm[k * 3 + 2] += cz
      }
    }
    const eps = (span || 1) * 0.002
    const plain = new Float64Array(nb)
    // Where on a bone to look: its nearest point and five along it, with the
    // squared distance of each, nearest first.
    const along = new Float64Array(6)
    const far = new Float64Array(6)
    return (i: number): ArrayLike<number> => {
      const p = pts[i]
      const L = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1
      const sx = p.x - (nrm[i * 3] / L) * eps
      const sy = p.y - (nrm[i * 3 + 1] / L) * eps
      const sz = p.z - (nrm[i * 3 + 2] / L) * eps
      for (let k = 0; k < nb; k++)
        plain[k] = segmentDistance2(p, bones[k].a, bones[k].b)
      const out = new Float64Array(nb).fill(Infinity)
      const left = plain.slice()
      let bestSeen = Infinity
      for (let tried = 0; tried < nb; tried++) {
        let k = 0
        for (let m = 1; m < nb; m++) if (left[m] < left[k]) k = m
        left[k] = Infinity
        if (!(plain[k] <= bestSeen * 4)) break
        const { a, b } = bones[k]
        const bx = b.x - a.x
        const by = b.y - a.y
        const bz = b.z - a.z
        const l2 = bx * bx + by * by + bz * bz
        const f =
          l2 > 0
            ? ((p.x - a.x) * bx + (p.y - a.y) * by + (p.z - a.z) * bz) / l2
            : 0
        const nearestAt = Math.max(0, Math.min(1, f))
        for (let m = 0; m < 6; m++) {
          const t = m === 0 ? nearestAt : (m - 1) / 4
          const d =
            (a.x + bx * t - p.x) ** 2 +
            (a.y + by * t - p.y) ** 2 +
            (a.z + bz * t - p.z) ** 2
          let q = m
          for (; q > 0 && far[q - 1] > d; q--) {
            far[q] = far[q - 1]
            along[q] = along[q - 1]
          }
          far[q] = d
          along[q] = t
        }
        for (let m = 0; m < 6; m++) {
          if (far[m] >= bestSeen * 4) break
          const t = along[m]
          // The nearest point is often an end, which is also a sample.
          if (m > 0 && t === along[m - 1]) continue
          if (
            blocked(sx, sy, sz, a.x + bx * t, a.y + by * t, a.z + bz * t, i, k)
          )
            continue
          out[k] = far[m]
          bestSeen = Math.min(bestSeen, far[m])
          break
        }
      }
      return bestSeen === Infinity ? plain : out
    }
  }

  // A = L + M·H as rows, factored; then A w = M·H·p, four bones at a time.
  const row = new Int32Array(n + 1)
  for (let i = 0; i < n; i++) row[i + 1] = row[i] + edges[i].size
  const col = new Int32Array(row[n])
  const val = new Float64Array(row[n])
  const diag = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let q = row[i]
    let s = 0
    for (const [j, w] of edges[i]) {
      col[q] = j
      val[q++] = -w
      s += w
    }
    // A point no triangle holds is on its own: it keeps its nearest bones.
    if (!(heat[i] > 0)) heat[i] = 1
    diag[i] = s + heat[i]
  }
  const matrix = { n, row, col, val, diag }
  const factor = factorise(matrix, dissect(matrix, at))
  // Bone k's weights: every fourth number of four[k >> 2], from k & 3.
  const four: Float64Array[] = []
  for (let k = 0; k < nb; k += 4) four.push(new Float64Array(n * 4))
  for (let i = 0; i < n; i++)
    for (const k of nearest[i])
      four[k >> 2][factor.place[i] * 4 + (k & 3)] = heat[i] / nearest[i].length
  for (const x of four) solveFour(factor, x)

  // The four strongest per vertex, normalised; a vertex no heat reached
  // (no area: a stray point) goes wholly to its nearest bone.
  const indicesOut = new Float32Array(n0 * 4)
  const weightsOut = new Float32Array(n0 * 4)
  const top = new Array<[number, number]>()
  for (let v = 0; v < n0; v++) {
    const i = weld[v]
    const o = factor.place[i] * 4
    top.length = 0
    for (let k = 0; k < nb; k++) {
      const w = four[k >> 2][o + (k & 3)]
      if (w > 1e-4) top.push([k, w])
    }
    top.sort((a, b) => b[1] - a[1])
    top.length = Math.min(4, top.length)
    let sum = 0
    for (const [, w] of top) sum += w
    if (!(sum > 0)) {
      top.length = 0
      top.push([nearest[i][0] ?? 0, 1])
      sum = 1
    }
    for (let s = 0; s < top.length; s++) {
      indicesOut[v * 4 + s] = bones[top[s][0]].index
      weightsOut[v * 4 + s] = top[s][1] / sum
    }
  }
  return { indices: indicesOut, weights: weightsOut }
}
