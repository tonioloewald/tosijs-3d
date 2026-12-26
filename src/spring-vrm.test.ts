import { describe, expect, test } from 'bun:test'
import {
  readSpringChains,
  readSpringExtras,
  springExtensions,
  TOSIJS_SPRINGS,
} from './spring-vrm'

// a tail of three joints under a pelvis, and an ear, with a collider on the pelvis
const nodes = [
  { name: 'pelvis' },
  { name: 'tail.1' },
  { name: 'tail.2' },
  { name: 'tail.3' },
  { name: 'ear.L.1' },
  { name: 'ear.L.2' },
]
const positions: Array<[number, number, number]> = [
  [0, 0.2, 0],
  [0, 0.22, 0.1],
  [0, 0.22, 0.15],
  [0, 0.22, 0.2],
  [0.05, 0.3, -0.25],
  [0.06, 0.33, -0.26],
]

describe('readSpringChains', () => {
  test('reads back what springExtensions wrote, joints by name', () => {
    const extensions = springExtensions(
      [
        {
          name: 'tail',
          kind: 'bones',
          joints: [1, 2, 3],
          settings: {
            stiffness: 0.35,
            damping: 0.6,
            gravity: 3,
            radius: 0.012,
          },
          colliders: [{ node: 0, offset: [0, 0.01, 0], radius: 0.05 }],
        },
        {
          name: 'ear.L',
          kind: 'bones',
          joints: [4, 5],
          settings: { stiffness: 0.85, damping: 0.8, gravity: 0, radius: 0.01 },
          colliders: [],
        },
      ],
      positions
    )
    const chains = readSpringChains({ nodes, extensions })
    expect(chains.map((c) => c.name)).toEqual(['tail', 'ear.L'])
    expect(chains[0].joints).toEqual(['tail.1', 'tail.2', 'tail.3'])
    expect(chains[0].settings).toEqual({
      stiffness: 0.35,
      damping: 0.6,
      gravity: 3,
      radius: 0.012,
    })
    expect(chains[0].colliders).toEqual([
      { node: 'pelvis', offset: [0, 0.01, 0], radius: 0.05 },
    ])
    expect(chains[1].joints).toEqual(['ear.L.1', 'ear.L.2'])
    expect(chains[1].colliders).toEqual([])
  })

  test('a file without our record has no springs', () => {
    expect(readSpringChains({ nodes })).toEqual([])
    expect(readSpringChains(null)).toEqual([])
    expect(
      readSpringChains({ nodes, extensions: { VRMC_springBone: {} } })
    ).toEqual([])
  })

  test('chains with fewer than two joints are left out', () => {
    const json = {
      nodes,
      extensions: {
        [TOSIJS_SPRINGS]: {
          version: 1,
          springs: [
            {
              name: 'stub',
              kind: 'bones',
              joints: [1],
              stiffness: 0.2,
              damping: 0.5,
              gravity: 9.8,
              radius: 0.01,
            },
          ],
        },
      },
    }
    expect(readSpringChains(json)).toEqual([])
  })
})

describe('readSpringExtras: springs marked as custom properties on bones', () => {
  // as Blender writes them: the property on the chain's first bone only
  const chainNodes = [
    { name: 'pelvis', children: [1, 4] },
    {
      name: 'tail.1',
      children: [2],
      extras: { spring: 0.85, springDamping: 0.6 },
    },
    { name: 'tail.2', children: [3] },
    { name: 'tail.3' },
    {
      name: 'ear.L.1',
      children: [5],
      extras: { spring: { stiffness: 0.95, gravity: 1, joints: 2 } },
    },
    { name: 'ear.L.2', children: [6] },
    { name: 'ear.L.tip' },
  ]
  test('a chain runs from the marked bone down its first children', () => {
    const chains = readSpringExtras({ nodes: chainNodes })
    expect(chains.map((c) => c.joints)).toEqual([
      ['tail.1', 'tail.2', 'tail.3'],
      ['ear.L.1', 'ear.L.2'],
    ])
    expect(chains[0].settings).toEqual({
      stiffness: 0.85,
      damping: 0.6,
      gravity: 0,
      radius: 0.02,
    })
    expect(chains[1].settings.stiffness).toBe(0.95)
    expect(chains[1].settings.gravity).toBe(1)
    // `true` takes the defaults: what a cat's tail needed to follow its clip calmly
    const [plain] = readSpringExtras({
      nodes: [
        { name: 'a', children: [1], extras: { spring: true } },
        { name: 'b' },
      ],
    })
    expect(plain.settings).toEqual({
      stiffness: 0.9,
      damping: 0.93,
      gravity: 0,
      radius: 0.02,
    })
  })
  test('readSpringChains takes both, the record winning for a chain it holds', () => {
    const extensions = springExtensions(
      [
        {
          name: 'tail',
          kind: 'bones',
          joints: [1, 2, 3],
          settings: { stiffness: 0.5, damping: 0.5, gravity: 0, radius: 0.01 },
          colliders: [],
        },
      ],
      chainNodes.map(() => [0, 0, 0] as [number, number, number])
    )
    const chains = readSpringChains({ nodes: chainNodes, extensions })
    expect(chains.map((c) => [c.joints[0], c.settings.stiffness])).toEqual([
      ['tail.1', 0.5],
      ['ear.L.1', 0.95],
    ])
  })
  test('a bone with no line below it, or spring: false, is no chain', () => {
    expect(
      readSpringExtras({ nodes: [{ name: 'a', extras: { spring: 0.9 } }] })
    ).toEqual([])
    expect(
      readSpringExtras({
        nodes: [
          { name: 'a', children: [1], extras: { spring: false } },
          { name: 'b' },
        ],
      })
    ).toEqual([])
  })
})

describe('springs from a file that lies', () => {
  const marked = (children: number[]) => ({
    name: 'tail',
    children,
    extras: { spring: true },
  })

  test('a bone that is its own child ends the chain', () => {
    expect(readSpringChains({ nodes: [marked([0])] })).toEqual([])
    const loop = { nodes: [marked([1]), { name: 'b', children: [0] }] }
    expect(readSpringChains(loop)[0].joints).toEqual(['tail', 'b'])
  })

  test('there is a most to how many chains and joints it reads', () => {
    const nodes = Array.from({ length: 4000 }, (_, i) => marked([i + 1]))
    const chains = readSpringChains({ nodes })
    expect(chains.length).toBeLessThanOrEqual(256)
    expect(Math.max(...chains.map((c) => c.joints.length))).toBe(128)
  })

  test('a record naming its colliders over and over names each once', () => {
    const many = (n: number) => Array.from({ length: n }, () => 0)
    const chains = readSpringChains({
      nodes: [{ name: 'a' }, { name: 'b' }],
      extensions: {
        [TOSIJS_SPRINGS]: {
          springs: Array.from({ length: 300 }, () => ({
            joints: [0, 1],
            colliderGroups: many(200),
          })),
        },
        VRMC_springBone: {
          colliderGroups: [{ colliders: many(200) }],
          colliders: [{ node: 0, shape: { sphere: { radius: 0.1 } } }],
        },
      },
    })
    expect(chains.length).toBe(256)
    expect(chains[0].colliders.length).toBe(1)
  })

  /*
  An index is a whole number in range. `[0]` finds what `0` does, and no Set
  knows they are the same, so 384 KB of them once took twelve seconds. The
  reads are counted, not timed: a busy machine is not a failure.
  */
  test('an index spelled another way finds nothing, however often', () => {
    let reads = 0
    const colliders = new Proxy(Array(5000).fill(0), {
      get(list, key, self) {
        if (typeof key === 'string' && /^\d+$/.test(key)) reads++
        return Reflect.get(list, key, self)
      },
    })
    const read = (group: () => unknown) =>
      readSpringChains({
        nodes: [{ name: 'a' }, { name: 'b' }],
        extensions: {
          [TOSIJS_SPRINGS]: {
            springs: [
              {
                joints: [0, 1],
                colliderGroups: Array.from({ length: 5000 }, group),
              },
            ],
          },
          VRMC_springBone: {
            colliderGroups: [{ colliders }],
            colliders: [{ node: 0, shape: { sphere: { radius: 0.1 } } }],
          },
        },
      })[0].colliders.length
    expect(read(() => [0])).toBe(0)
    expect(read(() => '0')).toBe(0)
    expect(reads).toBe(0)
    expect(read(() => 0)).toBe(1)
    expect(reads).toBeLessThanOrEqual(64)
  })

  test('joints, names and nodes of the wrong type are left out or named by number', () => {
    const lies = { toString: 5, valueOf: 5 }
    let deep: unknown = 0
    for (let i = 0; i < 100000; i++) deep = [deep]
    const chains = readSpringChains({
      nodes: [{ name: 'a' }, { name: lies }, { name: 'c', children: [lies] }],
      extensions: {
        [TOSIJS_SPRINGS]: {
          springs: [
            { name: lies, joints: [0, lies, deep, -1, 1.5, 99, '2', 1] },
            { joints: [0, lies] },
          ],
        },
      },
    })
    expect(chains.map((c) => [c.name, c.joints])).toEqual([
      ['spring', ['a', 'node1']],
    ])
  })

  test('the wrong types are passed over, never thrown on', () => {
    for (const json of [
      null,
      'nodes',
      { nodes: 'none' },
      { nodes: [null, marked([7])] },
      { extensions: { [TOSIJS_SPRINGS]: { springs: [null, 'x', {}] } } },
      { extensions: { [TOSIJS_SPRINGS]: { springs: 5 } } },
    ])
      expect(readSpringChains(json)).toEqual([])
    const [c] = readSpringChains({
      nodes: [{ name: 'a' }, { name: 'b' }],
      extensions: {
        [TOSIJS_SPRINGS]: {
          springs: [{ joints: [0, 1], colliderGroups: 5, stiffness: 'much' }],
        },
      },
    })
    expect(c.colliders).toEqual([])
    expect(c.settings.stiffness).toBe(0.15)
  })
})
