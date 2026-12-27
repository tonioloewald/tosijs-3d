import { describe, expect, test } from 'bun:test'
import {
  dissect,
  factorise,
  solveFour,
  type SymmetricMatrix,
} from './sparse-cholesky.js'

let seed = 3
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

// A sheet of points joined to their neighbours, rolled into a tube: a random
// spring along each edge, and something small on the diagonal to hold it.
function sheet(across: number, along: number) {
  const n = across * along
  const links: Map<number, number>[] = Array.from(
    { length: n },
    () => new Map()
  )
  const at = new Float64Array(n * 3)
  const id = (i: number, j: number) => j * across + (i % across)
  const join = (a: number, b: number) => {
    const w = 0.2 + random()
    links[a].set(b, -w)
    links[b].set(a, -w)
  }
  for (let j = 0; j < along; j++)
    for (let i = 0; i < across; i++) {
      const v = id(i, j)
      const a = (2 * Math.PI * i) / across
      at.set([Math.cos(a), j * 0.4, Math.sin(a)], v * 3)
      join(v, id(i + 1, j))
      if (j + 1 < along) {
        join(v, id(i, j + 1))
        join(v, id(i + 1, j + 1))
      }
    }
  return { matrix: matrixOf(links, () => 0.001 + 0.01 * random()), at }
}

function matrixOf(links: Map<number, number>[], held: (i: number) => number) {
  const n = links.length
  const row = new Int32Array(n + 1)
  for (let i = 0; i < n; i++) row[i + 1] = row[i] + links[i].size
  const col = Int32Array.from(links.flatMap((l) => [...l.keys()]))
  const val = Float64Array.from(links.flatMap((l) => [...l.values()]))
  const diag = Float64Array.from(links, (l, i) => {
    let s = held(i)
    for (const w of l.values()) s -= w
    return s
  })
  return { n, row, col, val, diag }
}

/** Solve, and return how far A x is from what was asked, at worst. */
function residual(m: SymmetricMatrix, order: Int32Array) {
  const f = factorise(m, order)
  const b = Float64Array.from({ length: m.n * 4 }, () => random() - 0.5)
  const x = new Float64Array(m.n * 4)
  for (let v = 0; v < m.n; v++)
    for (let k = 0; k < 4; k++) x[f.place[v] * 4 + k] = b[v * 4 + k]
  solveFour(f, x)
  let worst = 0
  for (let v = 0; v < m.n; v++)
    for (let k = 0; k < 4; k++) {
      let s = m.diag[v] * x[f.place[v] * 4 + k]
      for (let q = m.row[v]; q < m.row[v + 1]; q++)
        s += m.val[q] * x[f.place[m.col[q]] * 4 + k]
      worst = Math.max(worst, Math.abs(s - b[v * 4 + k]))
    }
  return { worst, entries: f.entry.length }
}

describe('a sparse matrix, factored', () => {
  const { matrix, at } = sheet(40, 60)
  const order = dissect(matrix, at)

  test('the order has every point once', () => {
    expect([...order].sort((a, b) => a - b)).toEqual(
      Array.from({ length: matrix.n }, (_, i) => i)
    )
  })

  test('the answers solve the equations, in any order', () => {
    const shuffled = order.slice()
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    const cut = residual(matrix, order)
    const anyhow = residual(matrix, shuffled)
    expect(cut.worst).toBeLessThan(1e-10)
    expect(anyhow.worst).toBeLessThan(1e-10)
    // What the order is for.
    expect(cut.entries).toBeLessThan(anyhow.entries / 5)
    expect(cut.entries).toBeLessThan(matrix.n * 40)
  })

  test('points in pieces, on their own, or nowhere', () => {
    const links = Array.from({ length: 90 }, () => new Map<number, number>())
    for (let i = 0; i < 80; i++)
      if (i % 40 !== 39) {
        links[i].set(i + 1, -1)
        links[i + 1].set(i, -1)
      }
    const m = matrixOf(links, () => 0.01)
    const places = Float64Array.from({ length: 270 }, (_, i) =>
      i >= 255 ? NaN : random()
    )
    const o = dissect(m, places)
    expect(new Set(o).size).toBe(90)
    expect(residual(m, o).worst).toBeLessThan(1e-11)
  })

  test('nothing at all', () => {
    const m = matrixOf([], () => 1)
    const f = factorise(m, dissect(m, []))
    expect(f.n).toBe(0)
    solveFour(f, new Float64Array(0))
  })
})
