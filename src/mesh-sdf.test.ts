import { describe, expect, test } from 'bun:test'
import { meshSdf } from './mesh-sdf.js'
import { closestBarycentric } from './remesh.js'

// A lumpy closed ball: rings of quads between two poles, split in triangles.
// `seam` gives the first column its own copies of its vertices, as a texture
// seam does: the same places, other indices.
function ball(rings: number, sides: number, seam = false) {
  const positions: number[] = []
  const triangles: number[] = []
  const at = (i: number, j: number) => {
    const a = (Math.PI * i) / rings
    const b = (2 * Math.PI * (j % sides)) / sides
    const r = 0.3 + 0.05 * Math.sin(5 * a) * Math.cos(3 * b)
    return [
      r * Math.sin(a) * Math.cos(b),
      r * Math.cos(a),
      -r * Math.sin(a) * Math.sin(b),
    ]
  }
  const index = new Map<string, number>()
  const v = (i: number, j: number, copy: boolean) => {
    const pole = i === 0 || i === rings
    const key = `${i},${pole ? 0 : j % sides},${copy}`
    let n = index.get(key)
    if (n === undefined) {
      n = positions.length / 3
      index.set(key, n)
      positions.push(...at(i, pole ? 0 : j))
    }
    return n
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const own = seam && j === 0
      const [a, b, c, d] = [
        v(i, j, own),
        v(i + 1, j, own),
        v(i + 1, j + 1, own),
        v(i, j + 1, own),
      ]
      if (i < rings - 1) triangles.push(a, b, c)
      if (i > 0) triangles.push(a, c, d)
    }
  return { positions, triangles }
}

let seed = 7
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const points = (n: number, size: number) =>
  Array.from({ length: n }, () => [
    (random() - 0.5) * size,
    (random() - 0.5) * size,
    (random() - 0.5) * size,
  ])

// Every triangle, one by one: the least distance and who has it.
function everyOne(
  P: number[],
  T: number[],
  [x, y, z]: number[]
): { distance: number; of: number[] } {
  let distance = Infinity
  let of: number[] = []
  for (let t = 0; t < T.length / 3; t++) {
    const c = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]
    const w = closestBarycentric(x, y, z, P, c[0], c[1], c[2])
    const q = [0, 1, 2].map((k) =>
      c.reduce((s, v, i) => s + w[i] * P[v * 3 + k], 0)
    )
    const d = Math.hypot(q[0] - x, q[1] - y, q[2] - z)
    if (d < distance - 1e-9) of = []
    if (d < distance + 1e-9) of.push(t)
    distance = Math.min(distance, d)
  }
  return { distance, of }
}

describe('the nearest triangle', () => {
  const { positions, triangles } = ball(24, 36)

  test('is the one a search of them all finds, near, far and outside the grid', () => {
    for (const cell of [0.01, 0.03, 0.2]) {
      const sdf = meshSdf(positions, triangles, { cell })
      for (const p of [...points(150, 0.7), ...points(30, 3)]) {
        const all = everyOne(positions, triangles, p)
        const got = sdf.nearest(p[0], p[1], p[2])
        expect(Math.abs(got.distance)).toBeCloseTo(all.distance, 9)
        expect(all.of).toContain(got.triangle)
      }
    }
  })

  test('does not depend on what was asked before, or on the grid', () => {
    // Vertices and the middles of edges: several triangles are as near.
    const asked = points(60, 0.7)
    for (let i = 0; i < 120; i++)
      asked.push(positions.slice(i * 9, i * 9 + 3).map((x) => x * 1.02))
    const answers = (list: number[][], cell: number) => {
      const sdf = meshSdf(positions, triangles, { cell })
      return list.map((p) => sdf.nearest(p[0], p[1], p[2]))
    }
    const once = answers(asked, 0.015)
    expect(answers([...asked].reverse(), 0.015).reverse()).toEqual(once)
    expect(answers(asked, 0.06)).toEqual(once)
  })

  test('within a cap: found if it is that near, else only which side', () => {
    const sdf = meshSdf(positions, triangles)
    let near = 0
    for (const p of points(300, 0.9)) {
      const free = sdf.nearest(p[0], p[1], p[2])
      const capped = sdf.nearest(p[0], p[1], p[2], 0.04)
      if (Math.abs(free.distance) <= 0.04) {
        near++
        expect(capped).toEqual(free)
      } else {
        expect(capped.triangle).toBe(-1)
        expect(capped.distance).toBe(free.distance < 0 ? -0.04 : 0.04)
      }
    }
    expect(near).toBeGreaterThan(20)
  })

  test('takes plain arrays and typed ones, and keeps its own copy', () => {
    const typed = Float32Array.from(positions)
    const sdf = meshSdf(typed, Uint32Array.from(triangles))
    const before = sdf.nearest(0.1, 0.32, 0.05)
    typed.fill(0)
    expect(sdf.nearest(0.1, 0.32, 0.05)).toEqual(before)
  })

  test('a triangle with no area is passed over', () => {
    const v = positions.length / 3
    const sdf = meshSdf(
      [...positions, 1, 1, 1],
      [v, v, v, ...triangles.map((t) => t)]
    )
    expect(sdf.nearest(1, 1, 1).triangle).toBeGreaterThan(0)
  })

  test('a very small triangle is still a triangle, not its first corner', () => {
    // 1 mm by 0.9 mm: 0.45 square millimetres (MakeHuman's body has 308
    // smaller than half a square millimetre, at the eyes and mouth).
    const sdf = meshSdf([0, 0, 0, 0.001, 0, 0, 0, 0.0009, 0], [0, 1, 2])
    // Half a millimetre over its middle: that far from it, and 0.67 mm from
    // its first corner, which is what it used to be measured to.
    const over = sdf.nearest(0.00033, 0.0003, 0.0005)
    expect(Math.abs(over.distance)).toBeCloseTo(0.0005, 7)
  })
})

describe('which side', () => {
  test('a texture seam does not change it', () => {
    const whole = ball(24, 36)
    const split = ball(24, 36, true)
    expect(split.positions.length).toBeGreaterThan(whole.positions.length)
    const a = meshSdf(whole.positions, whole.triangles)
    const b = meshSdf(split.positions, split.triangles)
    expect(a.boundaryEdges).toBe(0)
    expect(b.boundaryEdges).toBe(0)
    // Just off the seam's own vertices and edges, where one side's faces
    // alone point the wrong way.
    const P = split.positions
    for (let i = 0; i < P.length; i += 3)
      for (let n = 0; n < 6; n++) {
        const p = [P[i], P[i + 1], P[i + 2]].map(
          (x) => x + (random() - 0.5) * 0.01
        )
        expect(b.distance(p[0], p[1], p[2])).toBeCloseTo(
          a.distance(p[0], p[1], p[2]),
          9
        )
      }
  })

  test('far from the surface it is the vote, the same all through a cell', () => {
    const { positions, triangles } = ball(24, 36)
    const sdf = meshSdf(positions, triangles)
    for (const p of points(400, 0.9)) {
      const d = sdf.distance(p[0], p[1], p[2])
      expect(d < 0).toBe(sdf.insideByVote(p[0], p[1], p[2]))
    }
  })
})
