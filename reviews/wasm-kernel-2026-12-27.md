# A real WASM kernel, measured (2026-12-27)

For tjs-lang's proposal to break its WASM compiler out for plain TypeScript (virta #5962, #5964), whose
other readers all said to wait for a kernel from here. Two loops, written with tjs-lang 0.14.10's
`wasm function`, against our own code. M-series Mac, headless Chrome (V8, which a Quest also runs) and
Bun (JavaScriptCore); medians, copies in and out counted. No headset was measured.

## Bone heat's solve (`src/bone-heat.ts`): yes

22 to 34 bones, each a conjugate-gradient solve against the SAME matrix. Four bones a time is four lanes.

| V8, ms | Omnidude (3,108 vertices, 34 bones) | a Meshy 10k body (5,361, 28) |
| --- | --- | --- |
| today: one bone at a time, doubles, to 1e-24 | 110 | 320 |
| plain JS: four together, singles, to 1e-12 | 68 | 95 |
| WASM SIMD, the same | **7.5** | **19** |
| the rest of `boneHeat` (set up, pick four) | 28 | 76 |

The four-together answers are within 4e-6 of today's weights. In JavaScriptCore the Meshy body goes 182, 195
and 19 ms: there, four together in plain JS is no gain at all. The whole of `boneHeat` on that body would go
from about 395 ms to 95, a pause to a blink, in the character builder and the rig tool.

One bone at a time to 1e-12 is not safe: one Omnidude vertex came out half wrong.

## Terrain noise (`PerlinNoise.fractal`): not worth it

Doubles, the same arithmetic in the same order, so bit-identical (65,536 of 65,536): 1.6 times faster in V8,
1.3 to 1.5 in JavaScriptCore. Single-precision SIMD would change every world's terrain; two doubles a lane
(f64x2) would not, and the compiler hasn't got it.

## What the compiler lacked

- `while` (a `for` with a moving end does instead).
- `f64x2` and `i32x4`: SIMD is `f32x4` only.
- A JavaScript form of the SIMD operations: the plain version above was written by hand.
- Freeing memory: `wasmBuffer` is for good, and every body bound is a different size.

2.5 KB of WASM for both kernels; 5.8 KB gzipped with tjs-lang's runtime around it.

## The kernel

```
// four right-hand sides at once, conjugate gradients with a Jacobi preconditioner; every array but
// row/col/val/dinv is n x 4, interleaved
export wasm function cg4(row: Int32Array, col: Int32Array, val: Float32Array, diag: Float32Array, dinv: Float32Array, b: Float32Array, x: Float32Array, r: Float32Array, p: Float32Array, q: Float32Array, n: i32, maxIt: i32, tol: f64): f64 {
  let zero = f32x4_splat(0.0)
  let rz = f32x4_splat(0.0)
  let r0 = f32x4_splat(0.0)
  for (let i = 0; i < n; i++) {
    let o = i * 16
    let s = f32x4_mul(f32x4_splat(diag[i]), f32x4_load(x, o))
    let e = row[i + 1]
    for (let k = row[i]; k < e; k++) {
      s = f32x4_add(s, f32x4_mul(f32x4_splat(val[k]), f32x4_load(x, col[k] * 16)))
    }
    let bi = f32x4_load(b, o)
    let ri = f32x4_sub(bi, s)
    let zi = f32x4_mul(ri, f32x4_splat(dinv[i]))
    f32x4_store(r, o, ri)
    f32x4_store(p, o, zi)
    rz = f32x4_add(rz, f32x4_mul(ri, zi))
    r0 = f32x4_add(r0, f32x4_mul(bi, bi))
  }
  let goal = f32x4_mul(r0, f32x4_splat(tol))
  let done = 0
  let stop = maxIt
  for (let it = 0; it < stop; it++) {
    let pq = f32x4_splat(0.0)
    for (let i = 0; i < n; i++) {
      let o = i * 16
      let pi = f32x4_load(p, o)
      let s = f32x4_mul(f32x4_splat(diag[i]), pi)
      let e = row[i + 1]
      for (let k = row[i]; k < e; k++) {
        s = f32x4_add(s, f32x4_mul(f32x4_splat(val[k]), f32x4_load(p, col[k] * 16)))
      }
      f32x4_store(q, o, s)
      pq = f32x4_add(pq, f32x4_mul(pi, s))
    }
    let alpha = f32x4_select(f32x4_gt(pq, zero), f32x4_div(rz, pq), zero)
    let next = f32x4_splat(0.0)
    for (let i = 0; i < n; i++) {
      let o = i * 16
      f32x4_store(x, o, f32x4_add(f32x4_load(x, o), f32x4_mul(alpha, f32x4_load(p, o))))
      let ri = f32x4_sub(f32x4_load(r, o), f32x4_mul(alpha, f32x4_load(q, o)))
      f32x4_store(r, o, ri)
      next = f32x4_add(next, f32x4_mul(f32x4_mul(ri, ri), f32x4_splat(dinv[i])))
    }
    let beta = f32x4_select(f32x4_gt(rz, zero), f32x4_div(next, rz), zero)
    rz = next
    for (let i = 0; i < n; i++) {
      let o = i * 16
      f32x4_store(p, o, f32x4_add(f32x4_mul(f32x4_load(r, o), f32x4_splat(dinv[i])), f32x4_mul(beta, f32x4_load(p, o))))
    }
    done = done + 1
    let going = 0
    let left = f32x4_sub(rz, goal)
    if (f32x4_extract_lane(left, 0) > 0.0) { going = 1 }
    if (f32x4_extract_lane(left, 1) > 0.0) { going = 1 }
    if (f32x4_extract_lane(left, 2) > 0.0) { going = 1 }
    if (f32x4_extract_lane(left, 3) > 0.0) { going = 1 }
    if (going < 1) { stop = 0 }
  }
  return done
}
```
