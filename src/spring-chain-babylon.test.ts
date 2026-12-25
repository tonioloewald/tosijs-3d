import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from 'bun:test'
import { Window } from 'happy-dom'
import * as BABYLON from '@babylonjs/core'
import { readSpringChains } from './spring-vrm'

// the module reaches tosijs through b3d-utils, which needs a DOM to load
let springNodes: typeof import('./spring-chain-babylon.js')['springNodes']
let springChainsOn: typeof import('./spring-chain-babylon.js')['springChainsOn']
beforeAll(async () => {
  const win = new Window() as any
  const g = globalThis as any
  g.window ??= win
  for (const k of Object.getOwnPropertyNames(win)) {
    try {
      g[k] ??= win[k]
    } catch {
      /* off-document getters */
    }
  }
  ;({ springNodes, springChainsOn } = await import('./spring-chain-babylon.js'))
})

/*
FOLLOW MODE against real clips, on Babylon's NullEngine: what a sprung tail does
while its clip plays, is paused, has ended, or never touched it.
*/

const DT_MS = 16
let scene: BABYLON.Scene
let engine: BABYLON.NullEngine
let pelvis: BABYLON.TransformNode
let tail: BABYLON.TransformNode[]

beforeEach(() => {
  engine = new BABYLON.NullEngine()
  ;(engine as any).getDeltaTime = () => DT_MS
  scene = new BABYLON.Scene(engine)
  scene.useConstantAnimationDeltaTime = true
  new BABYLON.FreeCamera('c', new BABYLON.Vector3(0, 0, -5), scene)
  const root = new BABYLON.TransformNode('root', scene)
  pelvis = new BABYLON.TransformNode('pelvis', scene)
  pelvis.parent = root
  pelvis.rotationQuaternion = BABYLON.Quaternion.Identity()
  tail = []
  for (let i = 0; i < 4; i++) {
    const n = new BABYLON.TransformNode(`tail.${i + 1}`, scene)
    n.parent = i ? tail[i - 1] : pelvis
    n.position.set(0, 0, 0.1)
    n.rotationQuaternion = BABYLON.Quaternion.Identity()
    tail.push(n)
  }
})
afterEach(() => {
  scene.dispose()
  engine.dispose()
})

const pitch = (deg: number) =>
  BABYLON.Quaternion.RotationAxis(
    BABYLON.Vector3.Right(),
    (deg * Math.PI) / 180
  )
/** How far a joint is turned from its rest, degrees. */
const turned = (n: BABYLON.TransformNode) => {
  const w = Math.min(1, Math.abs(n.rotationQuaternion!.w))
  return (2 * Math.acos(w) * 180) / Math.PI
}
/** A clip of one second that turns each node from the first angle to the second. */
function clip(
  name: string,
  turns: Array<[BABYLON.TransformNode, number, number]>
) {
  const g = new BABYLON.AnimationGroup(name, scene)
  for (const [node, from, to] of turns) {
    const a = new BABYLON.Animation(
      `${name} ${node.name}`,
      'rotationQuaternion',
      60,
      BABYLON.Animation.ANIMATIONTYPE_QUATERNION
    )
    a.setKeys([
      { frame: 0, value: pitch(from) },
      { frame: 60, value: pitch(to) },
    ])
    g.addTargetedAnimation(a, node)
  }
  return g
}
const run = (seconds: number) => {
  for (let i = 0; i < (seconds * 1000) / DT_MS; i++) scene.render()
}
const spring = () =>
  springNodes(scene, tail, {
    follow: true,
    params: { stiffness: 0.9, damping: 0.93, gravity: { x: 0, y: 0, z: 0 } },
  })

describe('springNodes, following a clip', () => {
  test('a playing clip is followed', () => {
    const g = clip('hold', [[tail[0], 59, 59]])
    spring()
    g.start(true)
    run(2)
    expect(turned(tail[0])).toBeCloseTo(59, 0)
  })

  test('a paused clip keeps its pose', () => {
    const g = clip('hold', [[tail[0], 59, 59]])
    spring()
    g.start(true)
    run(2)
    g.pause()
    run(2)
    expect(turned(tail[0])).toBeCloseTo(59, 0)
  })

  test('a paused clip put on another frame gives that frame', () => {
    const g = clip('lift', [[tail[0], 0, 60]])
    spring()
    g.start(true)
    run(0.2)
    g.pause()
    g.goToFrame(45)
    run(2)
    expect(turned(tail[0])).toBeCloseTo(45, 0)
  })

  test('a clip played once keeps its last pose', () => {
    const g = clip('sit', [[tail[0], 0, 50]])
    spring()
    g.start(false)
    run(4)
    expect(turned(tail[0])).toBeCloseTo(50, 0)
  })

  test('a joint no clip moves stays at its rest', () => {
    const g = clip('walk', [[pelvis, 0, 30]])
    spring()
    g.start(true)
    run(2)
    g.pause()
    run(2)
    for (const n of tail.slice(0, 3)) expect(turned(n)).toBeLessThan(1)
  })

  test('a clip that leaves the tail alone lets it back to its rest', () => {
    const lift = clip('lift', [[tail[0], 59, 59]])
    const walk = clip('walk', [[pelvis, 0, 0]])
    spring()
    lift.start(true)
    run(2)
    expect(turned(tail[0])).toBeCloseTo(59, 0)
    lift.stop()
    walk.start(true)
    run(3)
    expect(turned(tail[0])).toBeLessThan(1)
  })

  test('joints the clip leaves alone ride on the ones it moves: no kink', () => {
    const g = clip('lift', [[tail[0], 59, 59]])
    spring()
    g.start(true)
    run(2)
    expect(turned(tail[1])).toBeLessThan(1)
    expect(turned(tail[2])).toBeLessThan(1)
  })
})

describe('springChainsOn', () => {
  const file = {
    nodes: [
      { name: 'pelvis', children: [1] },
      { name: 'tail.1', children: [2], extras: { spring: 0.9 } },
      { name: 'tail.2', children: [3] },
      { name: 'tail.3', children: [4] },
      { name: 'tail.4' },
    ],
  }

  test("puts a file's springs on its model", () => {
    const made = springChainsOn(
      scene,
      [pelvis, ...tail],
      readSpringChains(file),
      { follow: true }
    )
    expect(made.length).toBe(1)
    expect(made[0].nodes.map((n) => n.name)).toEqual(tail.map((n) => n.name))
  })

  test("finds an instantiated copy's bones by their own names", () => {
    for (const n of tail) n.name = `Clone of ${n.name}`
    const made = springChainsOn(
      scene,
      [pelvis, ...tail],
      readSpringChains(file)
    )
    expect(made.length).toBe(1)
  })

  test('says so when a chain is not in the model', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    const made = springChainsOn(scene, [pelvis], readSpringChains(file))
    expect(made.length).toBe(0)
    expect(warn.mock.calls[0][0]).toContain('tail.1')
    warn.mockRestore()
  })
})
