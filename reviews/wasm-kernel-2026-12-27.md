# WASM kernels, measured (2026-12-27)

What WASM would buy this library, for tjs-lang's proposal to break its compiler out for plain TypeScript
(virta #5962, #5964). An M-series Mac, headless Chrome (V8, which a Quest also runs); medians, with copies in
and out counted. No headset was measured; "4x slower" is Chrome's own throttle. The kernels are beside this
file, written for tjs-lang 0.14.10 and AssemblyScript 0.28.21.

## What happened next, the same day

**Heat binding does not need WASM.** Every bone has the same matrix, so it can be factored once (sparse Cholesky, the
points ordered by nested dissection) instead of iterated for each bone. In plain JavaScript, Chrome:

| the solve | iterating (then) | the WASM kernel | factored, plain JS (now) |
| --- | --- | --- | --- |
| Meshy body, 5,208 vertices, 52 bones | 447 to 490 ms | 20 ms | **14 ms** |
| Blender's woman, 10,582 vertices | 1,134 to 1,307 ms | 59 ms | **30 ms** |

It is exact, where the kernel stopped at a tolerance. With the line-of-sight set-up rewritten too, `boneHeat` takes 40
and 165 ms where it took about 507 and 1,690. The real page's freeze is 160 to 210 ms and 285 ms where it was 650 and
2,700; at 4x slower, 0.7 and 1.2 s where it was 2.6 and 11. A kernel for the factorisation would now save a few
milliseconds. The kernel and its numbers below are a fair measurement of the wrong algorithm.

**The nearest point on a body is still a case for one.** The better plain JavaScript search is in: 109 to 19 ms and 222
to 31 for 12,000 points. The kernel's 3.1 and 4.9 are 6 times faster than that. An even surface over a body now takes
0.6 to 1.3 s (2.8 to 4.9 on the same run before) and draping 0.2 to 1.2 s (1.3 to 6.8), and most of what is left is
no longer the search.

## Where it pays

| | today | better plain JS | WASM, singles, four at a time |
| --- | --- | --- | --- |
| Heat binding's solve, a Meshy body (5,208 vertices, 52 bones) | 447 ms | not measured | **20 ms** |
| the same, Blender's woman (10,582 vertices, 52 bones) | 1,134 ms | not measured | **59 ms** |
| the same, a Meshy body with 28 bones | 320 ms | 95 ms | **19 ms** |
| Nearest point on a body, 12,000 points (Meshy) | 109 ms | 18 ms | **3.1 ms** |
| the same (Blender) | 222 ms | 25 to 34 ms | **4.9 ms** |
| Terrain noise, one tile's points (441, 7 octaves) | 44 us | - | 26 us (doubles, one at a time) |

**Heat binding is the thunk in the character builder.** Choosing a Meshy body blocks the real page for 640 to
670 ms, Blender's woman for 2.7 s (2.6 and 11 s at 4x slower). `boneHeat` is 458 of a profiled 512 ms, nearly
all of it the solve. With the kernel, `boneHeat` on the Meshy body goes from about 507 ms to 80. On Blender's
it goes from 1,690 to 617: the rest is its line-of-sight set-up, which wants its own look. MakeHuman's body
does not thunk (57 ms). Weights come out within 3e-5 (Meshy) and 4e-4 (Blender) of today's. One bone at a time
to the looser tolerance is not safe: one vertex of the Omnidude came out half wrong.

**The tailor: not the cut (25 ms) but what is round it.** An even surface over the body (`remesh`) takes 2.7 to
5.4 s and draping 1.3 to 6.4 s, and about 80% and 70% of those is one question, the nearest point on the body
(`meshSdf`'s `nearest`). Today's search tests a triangle again in every cell it lies in, and visits cells that
cannot hold anything nearer. Fixing that in plain JavaScript is 6 to 9 times faster with nothing else changed;
the kernel is 26 to 45, but needs the passes to ask in batches.

**Terrain: a modest gain.** Rebuilding all the ground in view (68 to 80 tiles) takes 8 to 13 ms, and noise is
about 60% of a tile. The best kernel found (doubles two at a time, bit-identical) is 2.5 times faster, so a tile
would be about a third quicker. The time cap already keeps tiles from causing a hitch: it would buy detail, or
ground that arrives sooner. Profiles and landforms are JavaScript functions, so noise would have to be asked for
a tile at a time.

### Tiles arriving while you move (measured 2026-12-28)

The figures above rebuild everything at once. This is the streaming case: the Terrain demo's own page, its real
`update()` fed a camera moving 1/72 s a frame, 1,500 frames a row. "4x slower" is the low tier (12 subdivisions,
56 tiles) with its 2 ms cap set to 0.5 ms, and the times multiplied by 4. It stands in for a headset; it is not one.
The page's clock steps by 0.1 ms, so those times are good to about 0.4 ms.

| tiles, flying straight at 50 m/s | frames that build any | worst frame, this Mac (high tier) | worst frame, 4x slower |
| --- | --- | --- | --- |
| 1 km (the demo's setting) | under 1% | 1.4 ms | 2.4 ms |
| 64 m | 9% | 1.4 ms | 2.0 ms |
| 16 m | 32 to 34% | 1.8 ms | 2.0 ms |
| 16 m at 150 m/s | 72 to 77% | 3.3 ms | 3.2 ms, and the cap held ground back in 22% of frames |

Turning at 150 degrees a second as well, the worst frames ran from 0.3 (1 km tiles) to 3.5 ms (16 m) here, and 1.2 to 3.2 ms 4x slower.

A tile a third quicker takes at most about 0.8 ms off the worst frame of a 13.9 ms budget. Only the last row is short
of time: there a kernel would bring the ground sooner. A Quest's own figure is one button away: Perf Stats, Profile tiles.

## The memory is worth more than the compiler

The same kernel, with the data copied on every call and with it resident:

| | plain JS | copied by TJS (both ways) | copied by AssemblyScript's glue (in) | resident (TJS) |
| --- | --- | --- | --- | --- |
| Vector search, 10,000 x 384, a query | 2.1 ms | 1.6 | 0.6 | **0.3** |
| Lowest point of a skinned 10k body, 24 frames | 1.8 ms | 1.3 | - | **0.4** |
| Nearest point on Blender's body | 222 ms | 5.6 | - | **4.9** |
| Noise, one tile | 44 us | 28 | 26 | 26 |

It matters where there is little arithmetic per byte, and hardly at all where there is a lot (noise).
TJS passes a `wasmBuffer` array without copying it; AssemblyScript's generated glue copies every time, and
anything better is written by hand, as it was for this comparison.

What was missing: nothing can be freed (a test that packed two bodies, at two grid sizes each, ran out of the fixed 64 MB and threw), and
an array that is not a `wasmBuffer` is copied both ways even when the kernel only reads it.

## TJS's compiler against AssemblyScript's

| | TJS | AssemblyScript |
| --- | --- | --- |
| Heat solve (Meshy, 52 bones) | 20.0 ms | 20.5 ms |
| Noise, doubles, one at a time | 1.7x | 1.7 to 1.9x |
| Noise, doubles, two at a time | not possible | **2.4x**, bit-identical |
| Double-precision SIMD, `while` | no | yes |
| Installed | the compiler's 85 KB and acorn (0.6 MB) | 101 MB (93 of it binaryen) |
| Arrays in a kernel | `val[k]` | pointers and shifts, for memory you manage yourself |
| SIMD operations as plain JavaScript | no | none in its portable definitions |

tjs-lang's two WASM pages disagree about `f32x4_select`: the quick start says `(a, b, mask)`, DOCS-WASM says
`(mask, a, b)`. The second is right.
