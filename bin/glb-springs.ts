// Write spring chains into a rigged GLB: `TOSIJS_spring_chains` (our own settings) and
// `VRMC_springBone` (for every VRM loader), from a spec naming each chain's bones. The file
// is otherwise unchanged; a chain already of that name is replaced.
//
//   bun bin/glb-springs.ts in.glb out.glb spec.json
//
// spec.json: { "springs": [ { "name": "tail", "bones": ["tail.1", ..., "tail.6"],
//   "stiffness": 0.4, "damping": 0.5, "gravity": 2, "radius": 0.012,
//   "colliders": [{ "node": "pelvis", "offset": [0, 0, 0], "radius": 0.05 }] } ] }
// stiffness 0 hangs free, 1 holds the pose; damping is velocity lost per second; gravity
// is metres per second squared, downward; radius is the chain's thickness for colliders.
import { readFileSync, writeFileSync } from 'node:fs'
import { readGlb, writeGlb } from '../src/glb-chunks'
import {
  springExtensions,
  readSpringChains,
  TOSIJS_SPRINGS,
  type SpringChainOut,
} from '../src/spring-vrm'

const [src, dst, specPath] = process.argv.slice(2)
if (!src || !dst || !specPath)
  throw new Error('usage: bun bin/glb-springs.ts in.glb out.glb spec.json')
const glb = readGlb(new Uint8Array(readFileSync(src)))
const json = glb.json as any
const spec = JSON.parse(readFileSync(specPath, 'utf8')) as {
  springs: Array<{
    name: string
    bones: string[]
    stiffness: number
    damping: number
    gravity: number
    radius: number
    colliders?: Array<{
      node: string
      offset?: [number, number, number]
      radius: number
    }>
  }>
}
const nodes: any[] = json.nodes ?? []
const index = new Map<string, number>(
  nodes.map((n, i) => [n.name ?? `node${i}`, i])
)
const find = (name: string) => {
  const i = index.get(name)
  if (i == null) throw new Error(`glb-springs: no node named ${name} in ${src}`)
  return i
}

// each node's place at rest, in the file's frame: its parents' transforms composed
type M = number[]
const mul = (a: M, b: M): M => {
  const o = new Array(16).fill(0)
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++)
      for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return o
}
const local = (n: any): M => {
  if (n.matrix) return n.matrix
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1]
  const [sx, sy, sz] = n.scale ?? [1, 1, 1]
  const [tx, ty, tz] = n.translation ?? [0, 0, 0]
  return [
    (1 - 2 * (y * y + z * z)) * sx,
    2 * (x * y + z * w) * sx,
    2 * (x * z - y * w) * sx,
    0,
    2 * (x * y - z * w) * sy,
    (1 - 2 * (x * x + z * z)) * sy,
    2 * (y * z + x * w) * sy,
    0,
    2 * (x * z + y * w) * sz,
    2 * (y * z - x * w) * sz,
    (1 - 2 * (x * x + y * y)) * sz,
    0,
    tx,
    ty,
    tz,
    1,
  ]
}
const parent = new Map<number, number>()
nodes.forEach((n, i) =>
  (n.children ?? []).forEach((c: number) => parent.set(c, i))
)
const world = (i: number): M =>
  parent.has(i) ? mul(world(parent.get(i)!), local(nodes[i])) : local(nodes[i])
const positions = nodes.map((_n, i) => {
  const m = world(i)
  return [m[12], m[13], m[14]] as [number, number, number]
})

// keep any chains already there under other names
const kept: SpringChainOut[] = readSpringChains(json)
  .filter(
    (c) => !spec.springs.some((s) => s.name === c.name) && c.kind === 'bones'
  )
  .map((c) => ({
    name: c.name,
    kind: 'bones' as const,
    joints: c.joints.map(find),
    settings: c.settings,
    colliders: c.colliders.map((k) => ({
      node: find(k.node),
      offset: k.offset,
      radius: k.radius,
    })),
  }))
const chains: SpringChainOut[] = [
  ...kept,
  ...spec.springs.map((s) => ({
    name: s.name,
    kind: 'bones' as const,
    joints: s.bones.map(find),
    settings: {
      stiffness: s.stiffness,
      damping: s.damping,
      gravity: s.gravity,
      radius: s.radius,
    },
    colliders: (s.colliders ?? []).map((k) => ({
      node: find(k.node),
      offset: k.offset ?? [0, 0, 0],
      radius: k.radius,
    })),
  })),
]
const ext = springExtensions(chains, positions)
json.extensions = { ...(json.extensions ?? {}), ...ext }
const used = new Set<string>(json.extensionsUsed ?? [])
used.add('VRMC_springBone')
used.add(TOSIJS_SPRINGS)
json.extensionsUsed = [...used]
writeFileSync(dst, writeGlb(json, glb.bin))
console.log(
  `glb-springs: ${chains
    .map((c) => `${c.name} (${c.joints.length} joints)`)
    .join(', ')} -> ${dst}`
)
