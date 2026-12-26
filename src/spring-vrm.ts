/*#
# spring-vrm

**Our spring chains as glTF: `VRMC_springBone`, plus our own record of
them.** A rigged body's springs (a tail, a ponytail, a strand hung from a
bone) go out in the standard every VRM loader reads (three-vrm's
`VRMSpringBoneLoaderPlugin`, UniVRM, Godot's VRM importer), so they swing
in those engines with no setup. Beside it goes `TOSIJS_spring_chains`, which
holds the springs exactly as our model has them, so a file read back here
swings as it did when it was made. `riggedBodyGlb` writes both (pass it the
rig recipe); this module is the conversion and the schema, pure.
`readSpringChains(json)` reads `TOSIJS_spring_chains` back from a file's
parsed JSON, joints by NODE NAME so it finds its bones in any loader
(`springChainsOn` in spring-chain-babylon applies them), plus chains marked
as a custom property on their first bone (`readSpringExtras`: `spring` is the
stiffness, with `springDamping`, `springGravity`, `springRadius`,
`springJoints`), which Blender exports as node `extras` when the property is
on the bone in Object or Edit mode.

## Where the two models differ

Our chain (`spring-chain`) is Verlet at a fixed 120 Hz: velocity kept at
`1 - damping` per second, gravity an acceleration, and each point PULLED
toward its rest place by a fraction that grows with `stiffness`, so the
restoring force grows with how far it is out. VRM's (three-vrm's
`VRMSpringBoneJoint.update`, once a frame) adds the last frame's movement
times `1 - dragForce`, then `stiffness × dt` metres along the bone's rest
axis and `gravityPower × dt` metres along `gravityDir`, then keeps the
length. So:

- **Drag** is per FRAME there, per second here: `dragForce = 1 - (1 -
  damping)^(1/60)`, exact at 60 frames a second. VRM's motion depends on the
  frame rate (the specification says so); ours does not.
- **Gravity** adds displacement times `dt` there, so it acts like an
  acceleration of `gravityPower / dt`: `gravityPower = gravity / 60`, exact
  at 60 frames a second.
- **Stiffness** cannot be matched exactly: VRM pushes the tip back with the
  same force however far it is out, ours with a force in proportion. We
  match how far a LEVEL segment droops under gravity: ours settles where the
  pull balances gravity, VRM's where `tan θ = gravityPower / stiffness`.
  Swings away from that settle differently (VRM's springs come back at a
  constant speed and do not ring as ours do).
- **Measured on the weasel's tail** (five joints, our default settings, the
  file read by three-vrm with nothing set up by hand): standing, the tip
  settles 26 cm lower in three-vrm and 43 cm lower in ours; run sideways at
  3 m/s for half a second and stopped, it swings about as far and as long in
  both (still ±0.3 m two seconds later, which is what our defaults are).
  VRM bends each joint from its parent's current direction, ours from the
  anchor's, so a long chain droops less there.
- **Colliders** are spheres in both, on a joint, with an offset in the
  joint's own frame; VRM gives each spring the collider GROUPS it meets.
  Our chain radius is VRM's `hitRadius`.
*/
/*{ "parent": "rigged-body-glb", "order": 1 }*/

/** A spring's settings in our model (`spring-chain`): per second, gravity in m/s². */
export interface SpringSettings {
  stiffness: number
  damping: number
  /** Downward, metres per second². */
  gravity: number
  /** The chain's thickness, for colliders. */
  radius: number
}

/** One joint of a `VRMC_springBone` spring. */
export interface VrmSpringJoint {
  node: number
  hitRadius: number
  stiffness: number
  gravityPower: number
  gravityDir: [number, number, number]
  dragForce: number
}

/** Our chain's step, as `spring-chain` takes it. */
const STEP = 1 / 120
/** The frame rate VRM's per-frame settings are matched at. */
const FRAME_RATE = 60
/** Gravity used to match stiffness when a spring has none of its own. */
const REFERENCE_GRAVITY = 9.8

/**
 * VRM's settings for one of our chain's joints, `length` its segment's
 * length in metres. Drag and gravity are exact at 60 frames a second;
 * stiffness matches the droop of a level segment (see above).
 */
export function vrmSpringJoint(
  node: number,
  s: SpringSettings,
  length: number
): VrmSpringJoint {
  const damping = Math.min(0.999, Math.max(0, s.damping))
  const dragForce = 1 - Math.pow(1 - damping, 1 / FRAME_RATE)
  const gravityPower = s.gravity / FRAME_RATE
  // Ours: a level segment settles where the pull per step balances gravity.
  const pull =
    1 - Math.pow(1 - Math.min(0.999, Math.max(0, s.stiffness)), STEP * 10)
  const g = s.gravity > 0 ? s.gravity : REFERENCE_GRAVITY
  const sag = pull > 0 ? (g * STEP * STEP) / pull : Infinity
  const angle = Math.asin(Math.min(0.99, sag / Math.max(1e-4, length)))
  // VRM's: tan θ = gravityPower / stiffness.
  const stiffness = g / FRAME_RATE / Math.tan(angle)
  return {
    node,
    hitRadius: s.radius,
    stiffness: round(stiffness),
    gravityPower: round(gravityPower),
    gravityDir: [0, -1, 0],
    dragForce: round(Math.min(1, dragForce)),
  }
}

const round = (x: number) => Number(x.toPrecision(6))

/** A sphere on a joint: offset in the joint's own frame, metres. */
export interface SpringColliderOut {
  node: number
  offset: [number, number, number]
  radius: number
}

/** A chain as it goes out: the joints from its root to its tip, and what it meets. */
export interface SpringChainOut {
  name: string
  kind: 'bones' | 'strand'
  /** Node indices, root first; the last is the tip. */
  joints: number[]
  settings: SpringSettings
  colliders: SpringColliderOut[]
  /** A strand's source, for the record: what it hangs from and where it runs. */
  strand?: {
    anchor: number
    /** In the file's frame (metres, right-handed), from the anchor's place. */
    path: Array<[number, number, number]>
    radius: number
    tipRadius: number
    color: string
  }
}

/** The name of our own record of the springs. */
export const TOSIJS_SPRINGS = 'TOSIJS_spring_chains'

/**
 * The root `extensions` for a file's springs: `VRMC_springBone` (1.0) for
 * every VRM loader, and `TOSIJS_spring_chains` with our own settings.
 * `positions` gives each node's place in the file at rest, for segment lengths.
 */
export function springExtensions(
  chains: SpringChainOut[],
  positions: ReadonlyArray<readonly [number, number, number]>
): Record<string, unknown> {
  const colliders: Array<{
    node: number
    shape: { sphere: { offset: number[]; radius: number } }
  }> = []
  const colliderIndex = new Map<string, number>()
  const groups: Array<{ name: string; colliders: number[] }> = []
  const groupIndex = new Map<string, number>()
  const groupFor = (list: SpringColliderOut[], name: string): number[] => {
    if (list.length === 0) return []
    const ids = list.map((c) => {
      const offset = c.offset.map(round)
      const key = `${c.node}:${offset.join(',')}:${round(c.radius)}`
      let i = colliderIndex.get(key)
      if (i == null) {
        colliders.push({
          node: c.node,
          shape: { sphere: { offset, radius: round(c.radius) } },
        })
        i = colliders.length - 1
        colliderIndex.set(key, i)
      }
      return i
    })
    const key = ids.join(',')
    let g = groupIndex.get(key)
    if (g == null) {
      groups.push({ name, colliders: ids })
      g = groups.length - 1
      groupIndex.set(key, g)
    }
    return [g]
  }
  const segment = (a: number, b: number) => {
    const p = positions[a]
    const q = positions[b]
    return Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])
  }
  const springs = chains.map((c) => ({
    name: c.name,
    joints: c.joints.map((node, k) => {
      const next = c.joints[k + 1] ?? node
      const prev = c.joints[k - 1] ?? node
      const length =
        k + 1 < c.joints.length ? segment(node, next) : segment(prev, node)
      return vrmSpringJoint(node, c.settings, length)
    }),
    colliderGroups: groupFor(c.colliders, `${c.name} colliders`),
  }))
  const ours = {
    version: 1,
    springs: chains.map((c, i) => ({
      name: c.name,
      kind: c.kind,
      joints: c.joints,
      stiffness: c.settings.stiffness,
      damping: c.settings.damping,
      gravity: c.settings.gravity,
      radius: c.settings.radius,
      colliderGroups: springs[i].colliderGroups,
      ...(c.strand ? { strand: c.strand } : {}),
    })),
  }
  return {
    VRMC_springBone: {
      specVersion: '1.0',
      ...(colliders.length ? { colliders, colliderGroups: groups } : {}),
      springs: springs.map((s) => ({
        name: s.name,
        joints: s.joints,
        ...(s.colliderGroups.length
          ? { colliderGroups: s.colliderGroups }
          : {}),
      })),
    },
    [TOSIJS_SPRINGS]: ours,
  }
}

/** A spring chain as read back from a file: joints by node NAME, so it finds its bones in any loader. */
export interface SpringChainIn {
  name: string
  kind: 'bones' | 'strand'
  /** The joints' node names, root first; the last is the tip. */
  joints: string[]
  settings: SpringSettings
  /** Spheres on joints, the offset in the joint's own frame (VRM's collider shape). */
  colliders: Array<{
    node: string
    offset: [number, number, number]
    radius: number
  }>
}

/**
 * Springs marked where the rig is made: a custom property on a chain's FIRST
 * bone, which glTF exporters write as that node's `extras` (Blender: on the
 * bone in Object or Edit mode; a Pose-mode property is not exported).
 * `spring` is the stiffness (or `true` for the default, 0.9 with damping 0.93:
 * what a cat's tail needed to follow its clip without jiggling), with optional
 * `springDamping`, `springGravity`, `springRadius` and `springJoints` (how
 * many bones, else the line of first children to its end). An object
 * `spring: { stiffness, damping, gravity, radius, joints }` reads the same.
 */
export function readSpringExtras(json: unknown): SpringChainIn[] {
  const nodes = nodesOf(json)
  const nameOf = namesOf(nodes)
  const out: SpringChainIn[] = []
  nodes.forEach((n, i) => {
    const x = n?.extras
    if (!x || x.spring == null || x.spring === false) return
    if (out.length >= MAX_CHAINS) return
    const o = typeof x.spring === 'object' ? x.spring : {}
    const stiffness = finite(
      typeof x.spring === 'number' ? x.spring : o.stiffness,
      0.9
    )
    const limit = Math.min(
      finite(o.joints ?? x.springJoints, MAX_JOINTS),
      MAX_JOINTS
    )
    // down the line of first children, never through a bone twice: a file can
    // say a bone is its own descendant
    const joints = [i]
    const seen = new Set(joints)
    for (;;) {
      const next = nodes[joints[joints.length - 1]]?.children?.[0]
      if (joints.length >= limit || !isIndex(next, nodes)) break
      if (!nodes[next] || seen.has(next)) break
      seen.add(next)
      joints.push(next)
    }
    if (joints.length < 2) return
    out.push({
      name: nameOf(i),
      kind: 'bones',
      joints: joints.map(nameOf),
      settings: {
        stiffness: Math.min(1, Math.max(0, stiffness)),
        damping: finite(o.damping ?? x.springDamping, 0.93),
        gravity: finite(o.gravity ?? x.springGravity, 0),
        radius: finite(o.radius ?? x.springRadius, 0.02),
      },
      colliders: [],
    })
  })
  return out
}

/*
A FILE CAN COME FROM ANYONE, and its JSON can say anything: a bone that is its
own child, ten thousand chains, a list where a word is. So the readers walk no
bone twice, stop at more than any rig has, and take only what has the right
type. An index is a whole number in range and nothing else: `[0]` and `'0'`
find the same entry, but no `Set` knows they are the same one.
*/
const MAX_CHAINS = 256
const MAX_JOINTS = 128
const MAX_COLLIDERS = 64

const finite = (v: unknown, otherwise: number): number =>
  typeof v === 'number' && isFinite(v) ? v : otherwise
const listOf = (v: unknown): any[] => (Array.isArray(v) ? v : [])
const isIndex = (v: unknown, list: unknown[]): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < list.length
const nodesOf = (json: unknown) =>
  listOf((json as { nodes?: unknown } | null)?.nodes) as Array<{
    name?: string
    children?: number[]
    extras?: Record<string, any>
  } | null>
const namesOf = (nodes: Array<{ name?: string } | null>) => (i: number) => {
  const name: unknown = nodes[i]?.name
  return typeof name === 'string' ? name : `node${i}`
}

/**
 * The springs a glTF file carries: its `TOSIJS_spring_chains` (our own
 * record), plus any chains marked on bones as custom properties
 * (`readSpringExtras`) that the record does not already hold. A file with
 * only `VRMC_springBone` reads as none, since VRM's stiffness does not
 * convert back exactly. `json` is the file's parsed JSON; whatever it says,
 * this returns (at most 256 chains of 128 joints).
 */
export function readSpringChains(json: unknown): SpringChainIn[] {
  const fromRecord = readSpringRecord(json)
  const taken = new Set(fromRecord.map((c) => c.joints[0]))
  return [
    ...fromRecord,
    ...readSpringExtras(json).filter((c) => !taken.has(c.joints[0])),
  ].slice(0, MAX_CHAINS)
}

function readSpringRecord(json: unknown): SpringChainIn[] {
  const nodes = nodesOf(json)
  const extensions = (json as { extensions?: Record<string, any> } | null)
    ?.extensions
  const vrm = extensions?.VRMC_springBone
  const nameOf = namesOf(nodes)
  const groups = listOf(vrm?.colliderGroups)
  const spheres = listOf(vrm?.colliders)
  return listOf(extensions?.[TOSIJS_SPRINGS]?.springs)
    .map((s) => ({
      s,
      joints: listOf(s?.joints)
        .slice(0, MAX_JOINTS)
        .filter((j) => isIndex(j, nodes)),
    }))
    .filter(({ joints }) => joints.length >= 2)
    .slice(0, MAX_CHAINS)
    .map(({ s, joints }) => ({
      name: typeof s.name === 'string' ? s.name : 'spring',
      kind: s.kind === 'strand' ? 'strand' : 'bones',
      joints: joints.map(nameOf),
      settings: {
        stiffness: finite(s.stiffness, 0.15),
        damping: finite(s.damping, 0.6),
        gravity: finite(s.gravity, 9.8),
        radius: finite(s.radius, 0.03),
      },
      colliders: collidersOf(s, groups)
        .map((c) => spheres[c])
        .filter(
          (col) =>
            col?.shape?.sphere && (col.node == null || isIndex(col.node, nodes))
        )
        .map((col) => {
          const sphere = col.shape.sphere
          const o = listOf(sphere.offset)
          return {
            node: nameOf(col.node ?? 0),
            offset: [finite(o[0], 0), finite(o[1], 0), finite(o[2], 0)] as [
              number,
              number,
              number
            ],
            radius: finite(sphere.radius, 0),
          }
        }),
    }))
}

/** The spheres a spring's groups name, each once: no list read further than a rig's goes. */
function collidersOf(spring: any, groups: any[]): number[] {
  const found = new Set<number>()
  for (const g of new Set(
    listOf(spring.colliderGroups).slice(0, MAX_COLLIDERS)
  )) {
    if (!isIndex(g, groups)) continue
    for (const c of listOf(groups[g]?.colliders).slice(0, MAX_COLLIDERS)) {
      if (found.size >= MAX_COLLIDERS) return [...found]
      if (Number.isInteger(c)) found.add(c)
    }
  }
  return [...found]
}

/** JSON Schema of `TOSIJS_spring_chains`: the one definition the builder and the exports share. */
export function springChainsSchema(): Record<string, unknown> {
  const vec3 = {
    type: 'array',
    items: { type: 'number' },
    minItems: 3,
    maxItems: 3,
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://3d.tosijs.net/schema/TOSIJS_spring_chains-1.json',
    title: 'TOSIJS_spring_chains',
    description:
      "tosijs-3d's spring chains (spring-chain's model) on a glTF's root extensions, beside VRMC_springBone, whose collider groups they share.",
    type: 'object',
    required: ['version', 'springs'],
    properties: {
      version: { const: 1 },
      springs: {
        type: 'array',
        items: {
          type: 'object',
          required: [
            'name',
            'kind',
            'joints',
            'stiffness',
            'damping',
            'gravity',
            'radius',
          ],
          properties: {
            name: { type: 'string' },
            kind: { enum: ['bones', 'strand'] },
            joints: {
              type: 'array',
              items: { type: 'integer', minimum: 0 },
              minItems: 2,
            },
            stiffness: {
              type: 'number',
              minimum: 0,
              maximum: 1,
              description: '0 hangs free, 1 holds its rest shape',
            },
            damping: {
              type: 'number',
              minimum: 0,
              maximum: 1,
              description: 'velocity lost per second',
            },
            gravity: {
              type: 'number',
              description: 'metres per second², downward',
            },
            radius: {
              type: 'number',
              minimum: 0,
              description: 'metres, for colliders',
            },
            colliderGroups: {
              type: 'array',
              items: { type: 'integer', minimum: 0 },
              description: "indices into VRMC_springBone's colliderGroups",
            },
            strand: {
              type: 'object',
              required: ['anchor', 'path', 'radius', 'tipRadius', 'color'],
              properties: {
                anchor: { type: 'integer', minimum: 0 },
                path: { type: 'array', items: vec3, minItems: 2 },
                radius: { type: 'number', minimum: 0 },
                tipRadius: { type: 'number', minimum: 0 },
                color: { type: 'string' },
              },
            },
          },
        },
      },
    },
  }
}
