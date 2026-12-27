import { describe, expect, test } from 'bun:test'
import { boneHeat, occluder } from './bone-heat.js'

/** A tube along Y, `rings` rings of `sides` vertices, split at every ring's seam like an OBJ. */
function tube(rings: number, sides: number, length: number, radius: number) {
  const pos: number[] = []
  const idx: number[] = []
  for (let r = 0; r < rings; r++)
    for (let s = 0; s <= sides; s++) {
      // s = sides duplicates s = 0: a seam the weld must close.
      const a = (2 * Math.PI * (s % sides)) / sides
      pos.push(
        radius * Math.cos(a),
        (length * r) / (rings - 1),
        radius * Math.sin(a)
      )
    }
  const at = (r: number, s: number) => r * (sides + 1) + s
  for (let r = 0; r + 1 < rings; r++)
    for (let s = 0; s < sides; s++)
      idx.push(
        at(r, s),
        at(r + 1, s),
        at(r + 1, s + 1),
        at(r, s),
        at(r + 1, s + 1),
        at(r, s + 1)
      )
  return { pos, idx }
}

describe('boneHeat', () => {
  const { pos, idx } = tube(41, 12, 2, 0.1)
  const bones = [
    { index: 3, a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 1, z: 0 } },
    { index: 7, a: { x: 0, y: 1, z: 0 }, b: { x: 0, y: 2, z: 0 } },
  ]
  const skin = boneHeat(pos, idx, bones)
  const weightOf = (v: number, bone: number) => {
    let w = 0
    for (let k = 0; k < 4; k++)
      if (skin.indices[v * 4 + k] === bone) w += skin.weights[v * 4 + k]
    return w
  }
  const n = pos.length / 3

  test("every vertex weights sum to 1, on the skeleton's own indices", () => {
    for (let v = 0; v < n; v++) {
      let s = 0
      for (let k = 0; k < 4; k++) {
        s += skin.weights[v * 4 + k]
        if (skin.weights[v * 4 + k] > 0)
          expect([3, 7]).toContain(skin.indices[v * 4 + k])
      }
      expect(s).toBeCloseTo(1, 5)
    }
  })

  test('each end belongs to its bone, the joint is shared, and it falls off smoothly', () => {
    const ringOf = (v: number) => Math.floor(v / 13)
    const byRing = new Map<number, number>()
    for (let v = 0; v < n; v++) byRing.set(ringOf(v), weightOf(v, 7))
    expect(byRing.get(0)!).toBeLessThan(0.02)
    expect(byRing.get(40)!).toBeGreaterThan(0.98)
    expect(byRing.get(20)!).toBeGreaterThan(0.3)
    expect(byRing.get(20)!).toBeLessThan(0.7)
    for (let r = 1; r <= 40; r++)
      expect(byRing.get(r)!).toBeGreaterThanOrEqual(byRing.get(r - 1)! - 1e-6)
    // A blend, not a step: some rings either side of the joint are mixed.
    let mixed = 0
    for (const w of byRing.values()) if (w > 0.1 && w < 0.9) mixed++
    expect(mixed).toBeGreaterThan(2)
  })

  test('the seam is welded: its two copies weigh the same', () => {
    for (let r = 0; r < 41; r++)
      expect(weightOf(r * 13, 7)).toBeCloseTo(weightOf(r * 13 + 12, 7), 6)
  })
})

describe('visibility', () => {
  /*
  A torso and an arm lying against its side: two closed boxes, 1 cm apart.
  The torso's side is nearer the arm's bone than its own, so by distance
  alone the arm takes it; a bone heats only what it can see, and the arm's
  bone is behind the arm's own skin.
  */
  function box(x0: number, x1: number, pos: number[], idx: number[]) {
    const b = pos.length / 3
    for (const z of [-0.1, 0.1])
      for (const y of [0, 1]) for (const x of [x0, x1]) pos.push(x, y, z)
    // Corners: index = b + (z>0)*4 + (y>0)*2 + (x>x0). Faces wound outward.
    const q = (a: number, c: number, d: number, e: number) =>
      idx.push(b + a, b + c, b + d, b + a, b + d, b + e)
    q(0, 2, 3, 1) // back (z-)
    q(4, 5, 7, 6) // front (z+)
    q(0, 4, 6, 2) // x0 side
    q(1, 3, 7, 5) // x1 side
    q(0, 1, 5, 4) // bottom
    q(2, 6, 7, 3) // top
  }
  const pos: number[] = []
  const idx: number[] = []
  box(-0.2, 0.2, pos, idx)
  box(0.21, 0.31, pos, idx)
  const bones = [
    { index: 0, a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 1, z: 0 } },
    { index: 1, a: { x: 0.26, y: 0, z: 0 }, b: { x: 0.26, y: 1, z: 0 } },
  ]
  // The torso's corners on the arm's side: x = 0.2.
  const side = [1, 3, 5, 7]
  const owner = (
    w: { indices: Float32Array; weights: Float32Array },
    v: number
  ) => {
    let best = 0
    for (let k = 1; k < 4; k++)
      if (w.weights[v * 4 + k] > w.weights[v * 4 + best]) best = k
    return w.indices[v * 4 + best]
  }
  test('by distance alone the arm takes the torso side', () => {
    const w = boneHeat(pos, idx, bones)
    for (const v of side) expect(owner(w, v)).toBe(1)
  })
  test('seen through the skin, the torso keeps its side', () => {
    const w = boneHeat(pos, idx, bones, { visible: true })
    for (const v of side) expect(owner(w, v)).toBe(0)
    // The arm still has its own skin.
    for (let v = 8; v < 16; v++) expect(owner(w, v)).toBe(1)
  })
})

describe('meshes with something wrong with them', () => {
  const { pos, idx } = tube(41, 12, 2, 0.1)
  const bones = [
    { index: 0, a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 1, z: 0 } },
    { index: 1, a: { x: 0, y: 1, z: 0 }, b: { x: 0, y: 2, z: 0 } },
  ]
  const good = boneHeat(pos, idx, bones)
  // By bone, not by place: half way, which of two comes first is a toss.
  const held = (w: typeof good, v: number, bone: number) =>
    [0, 1, 2, 3].reduce(
      (s, k) => s + (w.indices[v * 4 + k] === bone ? w.weights[v * 4 + k] : 0),
      0
    )
  const same = (w: typeof good) => {
    for (let v = 0; v < pos.length / 3; v++)
      for (const bone of [0, 1])
        expect(held(w, v, bone)).toBeCloseTo(held(good, v, bone), 6)
  }

  test('a vertex that is nowhere spoils only itself', () => {
    const v = pos.length / 3
    const w = boneHeat([...pos, NaN, NaN, NaN], [...idx, 0, 1, v], bones)
    same(w)
    expect(w.weights[v * 4]).toBe(1)
  })

  test('a vertex no triangle holds keeps its nearest bone', () => {
    const v = pos.length / 3
    const w = boneHeat([...pos, 0.3, 1.9, 0], idx, bones)
    same(w)
    expect([...w.weights.subarray(v * 4)]).toEqual([1, 0, 0, 0])
    expect(w.indices[v * 4]).toBe(1)
  })

  test('a speck of a triangle far away has weights too', () => {
    const v = pos.length / 3
    const e = 1e-7
    const speck = [50, 1.5, 0, 50 + e, 1.5, 0, 50, 1.5 + e, 0]
    const w = boneHeat([...pos, ...speck], [...idx, v, v + 1, v + 2], bones)
    for (let k = v * 4; k < w.weights.length; k += 4)
      expect(
        w.weights[k] + w.weights[k + 1] + w.weights[k + 2] + w.weights[k + 3]
      ).toBeCloseTo(1, 5)
  })
})

describe('is anything in the way', () => {
  test('the walk through the grid says what every triangle says', () => {
    const { pos, idx } = tube(30, 14, 2, 0.4)
    const blocked = occluder(Float64Array.from(pos), Int32Array.from(idx), 3)
    let seed = 5
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const crosses = (p: number[], q: number[]) => {
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) =>
          pos.slice(idx[t + k] * 3, idx[t + k] * 3 + 3)
        )
        // Which side of the plane each end is on, and of each edge the line.
        const sub = (u: number[], v: number[]) => u.map((x, i) => x - v[i])
        const cross = (u: number[], v: number[]) => [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ]
        const dot = (u: number[], v: number[]) =>
          u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
        const n = cross(sub(b, a), sub(c, a))
        if (dot(n, sub(p, a)) * dot(n, sub(q, a)) >= 0) continue
        // Touching at an end is not in the way.
        const f = dot(n, sub(a, p)) / dot(n, sub(q, p))
        if (f <= 1e-4 || f >= 1 - 1e-4) continue
        const d = sub(q, p)
        const side = [
          [a, b],
          [b, c],
          [c, a],
        ].map(([u, v]) => dot(d, cross(sub(u, p), sub(v, p))))
        if (side.every((x) => x > 0) || side.every((x) => x < 0)) return true
      }
      return false
    }
    let yes = 0
    const lines = 3000
    for (let i = 0; i < lines; i++) {
      // Some start or end outside the mesh and its grid.
      const p = [random() * 1.6 - 0.8, random() * 2.6 - 0.3, random() - 0.5]
      const q = [random() * 1.6 - 0.8, random() * 2.6 - 0.3, random() - 0.5]
      const truth = crosses(p, q)
      if (truth) yes++
      expect(blocked(p[0], p[1], p[2], q[0], q[1], q[2], -1, i % 3)).toBe(truth)
    }
    expect(yes).toBeGreaterThan(lines / 10)
    expect(yes).toBeLessThan((lines * 9) / 10)
  })
})
