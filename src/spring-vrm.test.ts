import { describe, expect, test } from 'bun:test'
import { readSpringChains, springExtensions, TOSIJS_SPRINGS } from './spring-vrm'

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
          settings: { stiffness: 0.35, damping: 0.6, gravity: 3, radius: 0.012 },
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
    expect(readSpringChains({ nodes, extensions: { VRMC_springBone: {} } })).toEqual([])
  })

  test('chains with fewer than two joints are left out', () => {
    const json = {
      nodes,
      extensions: {
        [TOSIJS_SPRINGS]: {
          version: 1,
          springs: [
            { name: 'stub', kind: 'bones', joints: [1], stiffness: 0.2, damping: 0.5, gravity: 9.8, radius: 0.01 },
          ],
        },
      },
    }
    expect(readSpringChains(json)).toEqual([])
  })
})
