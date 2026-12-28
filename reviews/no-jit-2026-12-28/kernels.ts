// Our own number-crunching, and Babylon's per-frame work, in JavaScriptCore with and without its JIT.
// Run twice: `bun kernels.ts` and `BUN_JSC_useJIT=0 bun kernels.ts`.
import { PerlinNoise } from '../../src/perlin-noise.ts'
import { meshSdf } from '../../src/mesh-sdf.ts'
import { turretAim } from '../../src/turret-aim.ts'
import * as BABYLON from '@babylonjs/core'
const med = (f: () => void, n = 5) => {
  f()
  const t: number[] = []
  for (let i = 0; i < n; i++) {
    const a = performance.now()
    f()
    t.push(performance.now() - a)
  }
  return t.sort((x, y) => x - y)[n >> 1]
}
const out: Record<string, number | string> = {}
{
  const t = performance.now()
  let q = 0
  for (let i = 0; i < 3e6; i++) q += Math.sqrt(i) * 1.0001
  out['tight loop, 3M'] = performance.now() - t
}
// One terrain tile's noise: 441 points, 7 octaves.
const noise = new PerlinNoise(7)
out['terrain noise, one tile'] = med(() => {
  let s = 0
  for (let i = 0; i < 441; i++) {
    let f = 0.01,
      a = 1
    for (let o = 0; o < 7; o++) {
      s += a * noise.noise3D((i % 21) * 5 * f, 0.5, ((i / 21) | 0) * 5 * f)
      f *= 2
      a *= 0.5
    }
  }
  return s as any
}, 9)
// Nearest point on a body: a 4,800-triangle shape, 2,000 points asked.
const P: number[] = [],
  T: number[] = [],
  U = 60,
  W = 40
for (let j = 0; j <= W; j++)
  for (let i = 0; i < U; i++) {
    const a = (i / U) * Math.PI * 2,
      b = (j / W) * Math.PI
    P.push(
      0.3 * Math.sin(b) * Math.cos(a),
      0.9 * Math.cos(b) + 0.9,
      0.2 * Math.sin(b) * Math.sin(a)
    )
  }
for (let j = 0; j < W; j++)
  for (let i = 0; i < U; i++) {
    const a = j * U + i,
      b = j * U + ((i + 1) % U),
      c = a + U,
      d = b + U
    T.push(a, c, b, b, c, d)
  }
const sdf = meshSdf(P, T)
out['nearest point on a body, 2,000 points'] = med(() => {
  let s = 0
  for (let i = 0; i < 2000; i++)
    s += sdf.nearest(
      0.35 * Math.sin(i),
      0.9 + 0.8 * Math.cos(i * 1.3),
      0.25 * Math.cos(i * 0.7),
      0.5
    ) as any
  return s as any
})
out['building that search'] = med(() => {
  meshSdf(P, T)
}, 3)
out['turret aim at full skill, 1,000 turrets'] = med(() => {
  let s = 0
  for (let i = 0; i < 1000; i++)
    s += turretAim({
      mount: { x: 0, y: 0.5, z: 0 },
      target: { x: i % 7, y: 5, z: 20 + (i % 10) },
      velocity: { x: 5, y: 0, z: 2 },
      speed: 24,
      gravity: -9.81,
      drag: 0.01,
      mass: 1,
      smart: 1,
    }).y
})
// Babylon's own frame, with nothing drawn (NullEngine): 400 moving meshes with materials, a light, a camera.
const engine = new BABYLON.NullEngine(),
  scene = new BABYLON.Scene(engine)
new BABYLON.FreeCamera('c', new BABYLON.Vector3(0, 10, -40), scene).setTarget(
  BABYLON.Vector3.Zero()
)
new BABYLON.DirectionalLight('l', new BABYLON.Vector3(-1, -2, 1), scene)
const mats = Array.from(
  { length: 12 },
  (_, i) => new BABYLON.StandardMaterial('m' + i, scene)
)
const meshes = Array.from({ length: 400 }, (_, i) => {
  const m = BABYLON.MeshBuilder.CreateBox('b' + i, { size: 1 }, scene)
  m.material = mats[i % 12]
  m.position.set((i % 20) * 2 - 20, 0, ((i / 20) | 0) * 2 - 20)
  return m
})
for (let i = 20; i < 400; i += 4) meshes[i].parent = meshes[i - 20]
let k = 0
const frame = () => {
  k++
  for (let i = 0; i < 400; i++) meshes[i].rotation.y = k * 0.01 + i
  scene.render()
}
for (let i = 0; i < 30; i++) frame()
out['Babylon frame, 400 moving meshes, nothing drawn'] = med(frame, 21)
out['active meshes'] = scene.getActiveMeshes().length
// WebAssembly: the same tight loop as a module, built by hand.
try {
  const f = new Uint8Array(new Float64Array([1.0001]).buffer)
  const body = [
    0x02,
    0x01,
    0x7c,
    0x01,
    0x7f,
    0x02,
    0x40,
    0x03,
    0x40,
    0x20,
    0x02,
    0x20,
    0x00,
    0x4e,
    0x0d,
    0x01,
    0x20,
    0x01,
    0x20,
    0x02,
    0xb7,
    0x9f,
    0x44,
    ...f,
    0xa2,
    0xa0,
    0x21,
    0x01,
    0x20,
    0x02,
    0x41,
    0x01,
    0x6a,
    0x21,
    0x02,
    0x0c,
    0x00,
    0x0b,
    0x0b,
    0x20,
    0x01,
    0x0b,
  ]
  const bytes = new Uint8Array([
    0,
    0x61,
    0x73,
    0x6d,
    1,
    0,
    0,
    0,
    1,
    6,
    1,
    0x60,
    1,
    0x7f,
    1,
    0x7c,
    3,
    2,
    1,
    0,
    7,
    5,
    1,
    1,
    0x66,
    0,
    0,
    10,
    body.length + 2,
    1,
    body.length,
    ...body,
  ])
  const inst = new WebAssembly.Instance(new WebAssembly.Module(bytes))
  const fn = (inst.exports as any).f as (n: number) => number
  out['the tight loop as WebAssembly, 3M'] = med(() => {
    fn(3e6)
  })
  out['wasm result ok'] = String(
    Math.abs(
      fn(1000) -
        Array.from({ length: 1000 }, (_, i) => Math.sqrt(i) * 1.0001).reduce(
          (a, b) => a + b,
          0
        )
    ) < 1e-6
  )
} catch (e) {
  out['WebAssembly'] = 'FAILS: ' + String(e).slice(0, 120)
}
console.log(
  JSON.stringify(
    Object.fromEntries(
      Object.entries(out).map(([k, v]) => [
        k,
        typeof v === 'number' ? +v.toFixed(3) : v,
      ])
    )
  )
)
