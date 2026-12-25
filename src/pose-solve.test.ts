import { describe, expect, test } from 'bun:test'
import {
  bendTurn,
  changedBones,
  followAmount,
  followTurn,
  frameSummary,
  mirrorName,
  quatAngleDeg,
  reachChain,
  reachTurn,
  rollWith,
  splitNote,
  turnToward,
  type PoseNote,
} from './pose-solve.js'
import {
  add,
  quatFromAxisAngle,
  rotateVector,
  sub,
  type Quat,
  type Vec3,
} from './spatial-transform.js'

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z })
const qmulForTest = (a: Quat, b: Quat): Quat => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
})
const len = (p: Vec3) => Math.hypot(p.x, p.y, p.z)
const near = (p: Vec3, q: Vec3, eps = 1e-6) => len(sub(p, q)) < eps
const turnAbout = (q: any, pivot: Vec3, p: Vec3) =>
  add(pivot, rotateVector(q, sub(p, pivot)))

describe('reachTurn', () => {
  const root = v(0, 1, 0)
  const mid = v(0, 0.5, 0.1)
  const end = v(0, 0, 0)
  test('the end reaches a goal in reach, bones keep their lengths', () => {
    const goal = v(0.2, 0.2, 0.1)
    const r = reachTurn(root, mid, end, goal)!
    expect(near(r.end, goal)).toBe(true)
    expect(Math.abs(len(sub(r.mid, root)) - len(sub(mid, root)))).toBeLessThan(
      1e-9
    )
    expect(Math.abs(len(sub(r.end, r.mid)) - len(sub(end, mid)))).toBeLessThan(
      1e-9
    )
    // the turns move the joints where it says
    expect(near(turnAbout(r.first, root, mid), r.mid)).toBe(true)
    expect(near(add(r.mid, rotateVector(r.second, sub(end, mid))), r.end)).toBe(
      true
    )
  })
  test('the knee keeps bending the way it bent', () => {
    const r = reachTurn(root, mid, end, v(0, 0.3, 0))!
    expect(r.mid.z).toBeGreaterThan(0.1)
  })
  test('a straight limb still bends', () => {
    const r = reachTurn(v(0, 1, 0), v(0, 0.5, 0), v(0, 0, 0), v(0, 0.4, 0))!
    expect(near(r.end, v(0, 0.4, 0))).toBe(true)
  })
  test('nothing to do at the goal', () => {
    expect(reachTurn(root, mid, end, end)).toBeNull()
  })
})

describe('reachChain', () => {
  // a curled stalk of four bones
  const stalk = [
    v(0, 0, 0),
    v(0, 0.3, 0.05),
    v(0.05, 0.55, 0.15),
    v(0.12, 0.7, 0.3),
    v(0.2, 0.75, 0.45),
  ]
  const lengths = (p: Vec3[]) => p.slice(1).map((q, i) => len(sub(q, p[i])))
  test('the end reaches a goal in reach, the root stays, bones keep their lengths', () => {
    const goal = v(-0.2, 0.6, 0.3)
    const p = reachChain(stalk, goal)!
    expect(near(p[4], goal, 1e-5)).toBe(true)
    expect(near(p[0], stalk[0])).toBe(true)
    const was = lengths(stalk)
    lengths(p).forEach((l, i) =>
      expect(Math.abs(l - was[i])).toBeLessThan(1e-9)
    )
  })
  test('every bone bends, not just the last two', () => {
    const p = reachChain(stalk, v(-0.2, 0.6, 0.3))!
    for (let i = 1; i < 4; i++)
      expect(len(sub(p[i], stalk[i]))).toBeGreaterThan(0.01)
  })
  test('out of reach, it points straight at the goal', () => {
    const p = reachChain(stalk, v(0, 5, 0))!
    const total = lengths(stalk).reduce((a, b) => a + b, 0)
    expect(near(p[4], v(0, total, 0), 1e-9)).toBe(true)
    expect(Math.abs(p[2].x) + Math.abs(p[2].z)).toBeLessThan(1e-9)
  })
  test('a straight chain still bends', () => {
    const line = [v(0, 0, 0), v(0, 1, 0), v(0, 2, 0), v(0, 3, 0)]
    const p = reachChain(line, v(0, 2, 0))!
    expect(near(p[3], v(0, 2, 0), 1e-5)).toBe(true)
  })
  test('nothing to do at the goal', () => {
    expect(reachChain(stalk, stalk[4])).toBeNull()
  })
})

describe('bendTurn', () => {
  test('the middle joint swings round the line, both ends stay', () => {
    const root = v(0, 1, 0)
    const mid = v(0, 0.5, 0.2)
    const end = v(0, 0, 0)
    const q = bendTurn(root, mid, end, v(1, 0.5, 0))!
    const m2 = turnAbout(q, root, mid)
    expect(near(turnAbout(q, root, end), end)).toBe(true)
    expect(m2.x).toBeCloseTo(0.2, 6)
    expect(m2.z).toBeCloseTo(0, 6)
    expect(m2.y).toBeCloseTo(0.5, 6)
  })
  test('null when the middle lies on the line', () => {
    expect(
      bendTurn(v(0, 1, 0), v(0, 0.5, 0), v(0, 0, 0), v(1, 0, 0))
    ).toBeNull()
  })
})

/*
Every kind of sided bone in the content library's 42 rigged creatures: a leg's
number before its side and its part after, a chain's number after its side.
*/
const LIBRARY_PAIRS: Array<[string, string]> = [
  ['forearm.L', 'forearm.R'],
  ['pri.2.L', 'pri.2.R'],
  ['leg.0.L.coxa', 'leg.0.R.coxa'],
  ['leg.1.L.femur', 'leg.1.R.femur'],
  ['leg.3.L.tibia', 'leg.3.R.tibia'],
  ['leg.4.L.tarsus', 'leg.4.R.tarsus'],
  ['claw.L.1', 'claw.R.1'],
  ['ear.L.2', 'ear.R.2'],
  ['fin.L.1', 'fin.R.1'],
]
describe('mirrorName on the library', () => {
  test('every sided bone has its other side, both ways', () => {
    for (const [l, r] of LIBRARY_PAIRS) {
      expect(mirrorName(l)).toBe(r)
      expect(mirrorName(r)).toBe(l)
    }
  })
  test('a letter inside a word or number is no side', () => {
    for (const n of ['tail.1', 'neck.Lower', 'spine.l2', 'Rig', 'roll.x'])
      expect(mirrorName(n)).toBeNull()
  })
})

describe('mirrorName', () => {
  test('pairs a side in any of the usual spellings', () => {
    expect(mirrorName('forearm.L')).toBe('forearm.R')
    expect(mirrorName('pri.2.R')).toBe('pri.2.L')
    expect(mirrorName('upperarm_l')).toBe('upperarm_r')
    expect(mirrorName('L_hand')).toBe('R_hand')
    expect(mirrorName('mixamorig:LeftForeArm')).toBe('mixamorig:RightForeArm')
    expect(mirrorName('hand_left')).toBe('hand_right')
  })
  test('null on the middle line', () => {
    for (const n of [
      'spine.003',
      'neck',
      'Hips',
      'tail.1',
      'upright',
      'Bright',
    ])
      expect(mirrorName(n)).toBeNull()
  })
})

describe('turnToward', () => {
  test('the bone points at the pointer', () => {
    const q = turnToward(v(0, 0, 0), v(0, 1, 0), v(3, 0, 0))!
    expect(near(rotateVector(q, v(0, 1, 0)), v(1, 0, 0))).toBe(true)
  })
  test('null at the pivot', () => {
    expect(turnToward(v(0, 0, 0), v(0, 1, 0), v(0, 0, 0))).toBeNull()
  })
})

describe('following', () => {
  const turn = (axis: Vec3, deg: number) =>
    quatFromAxisAngle(axis, (deg * Math.PI) / 180)
  const up = v(0, 1, 0)
  const elbow = { from: turn(up, 10), to: turn(up, 160) }
  const feather = { from: turn(up, 90), to: turn(up, 5) }
  test('the amount is the share of the way', () => {
    expect(followAmount(elbow.from, elbow.to, turn(up, 85))).toBeCloseTo(0.5, 6)
    expect(followAmount(elbow.from, elbow.to, elbow.to)).toBeCloseTo(1, 6)
    expect(followAmount(elbow.from, elbow.to, turn(up, -40))).toBe(0)
  })
  test('a turn off to the side counts for little', () => {
    const flap = qmulForTest(turn(v(1, 0, 0), 30), elbow.from)
    expect(followAmount(elbow.from, elbow.to, flap)).toBeLessThan(0.05)
  })
  test('folded all the way, the follower is where the clip folds it', () => {
    const q = followTurn(elbow, feather, elbow.from, elbow.to, feather.from)
    expect(quatAngleDeg(q, feather.to)).toBeLessThan(0.01)
    // and back again
    const r = followTurn(elbow, feather, elbow.to, elbow.from, q)
    expect(quatAngleDeg(r, feather.from)).toBeLessThan(0.01)
  })
  test('pointed where the clip folds it, a bone rolls as the clip does', () => {
    // out to the side, then back and rolled a quarter turn: a wing's upper arm
    const y = v(0, 1, 0)
    const arm = {
      from: turn(v(0, 0, 1), -90),
      to: qmulForTest(turn(v(1, 0, 0), 90), turn(y, 90)),
    }
    const q = rollWith(arm, arm.from, rotateVector(arm.to, y))
    expect(quatAngleDeg(q, arm.to)).toBeLessThan(0.5)
    // it points exactly where it is told, on the way or off it, and keeps its place at rest
    const aside = v(0.6, 0.64, 0.48)
    const r = rollWith(arm, arm.from, aside)
    expect(near(rotateVector(r, y), aside, 1e-6)).toBe(true)
    const s = rollWith(arm, arm.from, rotateVector(arm.from, y))
    expect(quatAngleDeg(s, arm.from)).toBeLessThan(0.01)
  })
  test('it moves from where it is: nothing jumps', () => {
    const mine = turn(v(0, 0, 1), 12)
    expect(
      quatAngleDeg(
        followTurn(elbow, feather, elbow.from, elbow.from, mine),
        mine
      )
    ).toBeLessThan(0.01)
  })
})

describe('notes', () => {
  const frame = {
    clip: 'crawl',
    time: 0.4,
    bones: {
      'forearm.L': {
        was: [0, 0, 0, 1],
        now: [0, 0, Math.sin(0.175), Math.cos(0.175)],
      },
      'upper_arm.L': {
        was: [0, 0, 0, 1],
        now: [Math.sin(0.1), 0, 0, Math.cos(0.1)],
      },
      'hand.L': { was: [0, 0, 0, 1], now: [0, 0, 0, 1] },
    } as any,
    moves: [],
  }
  test('quatAngleDeg', () => {
    expect(
      quatAngleDeg(
        { x: 0, y: 0, z: 0, w: 1 },
        { x: 0, y: 0, z: Math.sin(0.5), w: Math.cos(0.5) }
      )
    ).toBeCloseTo(57.2958, 3)
  })
  test('changedBones drops what did not move', () => {
    expect(Object.keys(changedBones(frame.bones)).sort()).toEqual([
      'forearm.L',
      'upper_arm.L',
    ])
  })
  test('frameSummary lists the biggest turns first', () => {
    expect(frameSummary(frame)).toBe(
      'crawl at 0.40 s: forearm.L 20°, upper_arm.L 11°'
    )
  })
  test('splitNote keeps every frame and stays under the limit', () => {
    const note: PoseNote = {
      kind: 'pose-note',
      subject: 'Bat',
      mesh: 'm.glb',
      size: 0.1,
      camera: { position: [0, 0, 1], target: [0, 0, 0] },
      frames: Array.from({ length: 40 }, (_, i) => ({
        ...frame,
        time: i / 10,
      })),
      comment: 'x',
    }
    const parts = splitNote(note, 2000)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts.flatMap((p) => p.frames).length).toBe(40)
    for (const p of parts) {
      expect(JSON.stringify(p).length).toBeLessThanOrEqual(2000)
      expect(p.parts).toBe(parts.length)
    }
  })
})
