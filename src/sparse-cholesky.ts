/*
MANY ANSWERS FROM ONE SPARSE MATRIX. A symmetric positive-definite system over
points in space (a mesh's Laplacian plus something on its diagonal) is factored
once, `P A P' = L D L'`, and then each right-hand side costs one pass down the
factor and one back up. Bone heat asks the same matrix for 52 answers: solved
one at a time by conjugate gradients that was half a second for a 5,000 vertex
body; factored, 14 ms, and exact.

What makes it cheap is the ORDER the points are eliminated in, which decides
how many new entries the factor gains. A surface has short cuts across it (a
ring round an arm), so `dissect` halves the points by place, puts the points
along the cut last, and does the same to each half (George's nested dissection,
1973, by coordinates). The factor of a 10,000 vertex body then has about 35
entries a vertex.

The factorisation is the up-looking one of Davis, "Direct Methods for Sparse
Linear Systems" (2006), chapter 4: the elimination tree says which columns each
row meets.

Pure: typed arrays in, typed arrays out.
*/

/** A symmetric matrix: both halves of what is off the diagonal, by rows. */
export interface SymmetricMatrix {
  /** How many rows. */
  n: number
  /** Row i's entries are `row[i]` up to `row[i + 1]` of `col` and `val`. */
  row: Int32Array
  col: Int32Array
  val: Float64Array
  /** The diagonal. */
  diag: Float64Array
}

/** `L D L'` of a matrix whose rows were taken in `order`. */
export interface Factor {
  n: number
  /** Which row of the matrix is k-th in the factor. */
  order: Int32Array
  /** Where each row of the matrix is in the factor (`order` the other way). */
  place: Int32Array
  /** L by columns, its unit diagonal left out. */
  start: Int32Array
  below: Int32Array
  entry: Float64Array
  /** One over D. */
  inverse: Float64Array
}

// Few enough points that how they are ordered no longer matters.
const LEAF = 24

/**
 * An order to eliminate a mesh's points in: each half of them (cut across
 * where they are widest) before the points along the cut. `at` is xyz, a row
 * of the matrix each.
 */
export function dissect(
  { n, row, col }: SymmetricMatrix,
  at: ArrayLike<number>
): Int32Array {
  const points = Int32Array.from({ length: n }, (_, i) => i)
  const order = new Int32Array(n)
  const key = new Float64Array(n)
  // Which half a point is in: a new number for each half of each cut.
  const half = new Int32Array(n).fill(-1)
  let halves = 0
  const coordinate = (v: number, axis: number) => {
    const x = at[v * 3 + axis]
    return Number.isFinite(x) ? x : 0
  }
  const swap = (i: number, j: number) => {
    const t = points[i]
    points[i] = points[j]
    points[j] = t
  }
  const touches = (v: number, other: number) => {
    for (let q = row[v]; q < row[v + 1]; q++)
      if (half[col[q]] === other) return true
    return false
  }

  // points[lo..hi) into order[out..].
  const cut = (lo: number, hi: number, out: number): void => {
    if (hi - lo <= LEAF) {
      for (let i = lo; i < hi; i++) order[out + i - lo] = points[i]
      return
    }
    let axis = 0
    let widest = -1
    for (let a = 0; a < 3; a++) {
      let least = Infinity
      let most = -Infinity
      for (let i = lo; i < hi; i++) {
        const x = coordinate(points[i], a)
        if (x < least) least = x
        if (x > most) most = x
      }
      if (most - least > widest) {
        widest = most - least
        axis = a
      }
    }
    for (let i = lo; i < hi; i++) key[points[i]] = coordinate(points[i], axis)
    // The lower half first (Hoare's selection of the middle one).
    const mid = (lo + hi) >> 1
    let l = lo
    let r = hi - 1
    while (l < r) {
      const pivot = key[points[(l + r) >> 1]]
      let i = l
      let j = r
      while (i <= j) {
        while (key[points[i]] < pivot) i++
        while (key[points[j]] > pivot) j--
        if (i <= j) swap(i++, j--)
      }
      if (mid <= j) r = j
      else if (mid >= i) l = i
      else break
    }
    const lower = halves++
    const upper = halves++
    for (let i = lo; i < mid; i++) half[points[i]] = lower
    for (let i = mid; i < hi; i++) half[points[i]] = upper
    // Taking out one half's points that touch the other parts the two: take
    // whichever are fewer.
    let nLower = 0
    let nUpper = 0
    for (let i = lo; i < mid; i++) if (touches(points[i], upper)) nLower++
    for (let i = mid; i < hi; i++) if (touches(points[i], lower)) nUpper++
    const [from, to, other] =
      nLower <= nUpper ? [lo, mid, upper] : [mid, hi, lower]
    let end = to
    for (let i = from; i < end; )
      if (touches(points[i], other)) swap(i, --end)
      else i++
    const last = out + (hi - lo) - (to - end)
    for (let i = end; i < to; i++) {
      order[last + i - end] = points[i]
      half[points[i]] = -1
    }
    if (from === lo) {
      cut(lo, end, out)
      cut(mid, hi, out + end - lo)
    } else {
      cut(lo, mid, out)
      cut(mid, end, out + mid - lo)
    }
  }
  cut(0, n, 0)
  return order
}

/** Factor a matrix, taking its rows in `order` (any order is right; `dissect`'s is cheap). */
export function factorise(m: SymmetricMatrix, order: Int32Array): Factor {
  const { n, row, col, val, diag } = m
  const place = new Int32Array(n)
  for (let k = 0; k < n; k++) place[order[k]] = k

  // The elimination tree, and how long each column of L will be: row k of L
  // has an entry in every column on the paths up the tree from the columns
  // its row of the matrix has.
  const parent = new Int32Array(n).fill(-1)
  const met = new Int32Array(n).fill(-1)
  const start = new Int32Array(n + 1)
  for (let k = 0; k < n; k++) {
    met[k] = k
    const v = order[k]
    for (let q = row[v]; q < row[v + 1]; q++)
      for (let i = place[col[q]]; i < k && met[i] !== k; i = parent[i]) {
        if (parent[i] < 0) parent[i] = k
        met[i] = k
        start[i + 1]++
      }
  }
  for (let i = 0; i < n; i++) start[i + 1] += start[i]

  const below = new Int32Array(start[n])
  const entry = new Float64Array(start[n])
  const inverse = new Float64Array(n)
  const end = start.slice(0, n)
  const y = new Float64Array(n)
  const columns = new Int32Array(n)
  const path = new Int32Array(n)
  met.fill(-1)
  for (let k = 0; k < n; k++) {
    met[k] = k
    const v = order[k]
    let first = n
    let d = diag[v]
    // Row k of the matrix into y; the columns of L it meets, lowest first.
    for (let q = row[v]; q < row[v + 1]; q++) {
      const i0 = place[col[q]]
      if (i0 >= k) continue
      y[i0] += val[q]
      let length = 0
      for (let i = i0; met[i] !== k; i = parent[i]) {
        path[length++] = i
        met[i] = k
      }
      while (length > 0) columns[--first] = path[--length]
    }
    for (; first < n; first++) {
      const i = columns[first]
      const yi = y[i]
      y[i] = 0
      const e = end[i]
      for (let p = start[i]; p < e; p++) y[below[p]] -= entry[p] * yi
      const l = yi * inverse[i]
      d -= l * yi
      below[e] = k
      entry[e] = l
      end[i] = e + 1
    }
    // Rounding can take the last pivot of a piece that is hardly held (a
    // speck far from everything) to nothing: it stays a small positive one.
    inverse[k] = 1 / Math.max(d, diag[v] * 1e-14)
  }
  return { n, order, place, start, below, entry, inverse }
}

/**
 * Four right-hand sides together, solved in place: four numbers side by side
 * a row, rows in the FACTOR's order (row v of the matrix is at `place[v]`).
 */
export function solveFour(factor: Factor, x: Float64Array): void {
  const { n, start, below, entry, inverse } = factor
  for (let j = 0; j < n; j++) {
    const o = j * 4
    const a = x[o]
    const b = x[o + 1]
    const c = x[o + 2]
    const d = x[o + 3]
    // Nothing has reached here yet: most of a body, for one bone's heat.
    if (a === 0 && b === 0 && c === 0 && d === 0) continue
    for (let p = start[j], e = start[j + 1]; p < e; p++) {
      const i = below[p] * 4
      const l = entry[p]
      x[i] -= l * a
      x[i + 1] -= l * b
      x[i + 2] -= l * c
      x[i + 3] -= l * d
    }
  }
  for (let j = n - 1; j >= 0; j--) {
    const o = j * 4
    const s = inverse[j]
    let a = x[o] * s
    let b = x[o + 1] * s
    let c = x[o + 2] * s
    let d = x[o + 3] * s
    for (let p = start[j], e = start[j + 1]; p < e; p++) {
      const i = below[p] * 4
      const l = entry[p]
      a -= l * x[i]
      b -= l * x[i + 1]
      c -= l * x[i + 2]
      d -= l * x[i + 3]
    }
    x[o] = a
    x[o + 1] = b
    x[o + 2] = c
    x[o + 3] = d
  }
}
