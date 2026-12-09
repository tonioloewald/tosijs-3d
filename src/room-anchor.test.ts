import { describe, test, expect, beforeAll, afterAll } from 'bun:test'
import * as BABYLON from '@babylonjs/core'
import { roomLocal } from './room-anchor.js'
import { XrFrames } from './xr-frames.js'

/*
A pin's pose goes INTO room metres through the room frame (the rig, scaled
by the world scale), and comes back out through the same frame. Babylon's
anchor system uses the scene point as room metres, which is right only when
the rig is where the scene began and the scale is 1. (Babylon's matrices are
float32, hence the tolerances.)
*/

let engine: BABYLON.NullEngine
let scene: BABYLON.Scene

beforeAll(() => {
  engine = new BABYLON.NullEngine()
  scene = new BABYLON.Scene(engine)
})
afterAll(() => {
  scene.dispose()
  engine.dispose()
})

const roomUnder = (x: number, z: number, yaw: number, scale: number) => {
  const rig = new BABYLON.TransformNode('rig', scene)
  rig.position.set(x, 0, z)
  rig.rotation.y = yaw
  const room = new BABYLON.TransformNode('room', scene)
  room.parent = rig
  room.scaling.setAll(scale)
  return { rig, room }
}

describe('roomLocal', () => {
  test('a scene point in room metres, and back to the same place', () => {
    const { room } = roomUnder(3, -2, 0.6, 2.5)
    const p = new BABYLON.Vector3(4, 1.5, 7)
    const local = roomLocal(room, p)
    const back = BABYLON.Vector3.TransformCoordinates(
      local.position,
      room.computeWorldMatrix(true)
    )
    expect(BABYLON.Vector3.Distance(back, p)).toBeLessThan(1e-5)
    // Room metres: the distance from the rig, divided by the scale.
    const fromRig = BABYLON.Vector3.Distance(p, new BABYLON.Vector3(3, 0, -2))
    expect(local.position.length()).toBeCloseTo(fromRig / 2.5, 5)
  })

  test('is not the scene point once the viewer has moved or is scaled', () => {
    const { room } = roomUnder(3, -2, 0.6, 2.5)
    const p = new BABYLON.Vector3(4, 1.5, 7)
    expect(
      BABYLON.Vector3.Distance(roomLocal(room, p).position, p)
    ).toBeGreaterThan(1)
  })

  test('a world turn as the turn of a child of the room', () => {
    const { room } = roomUnder(-1, 4, 1.1, 3)
    const turn = BABYLON.Quaternion.RotationYawPitchRoll(0.4, 0.2, 0)
    const local = roomLocal(room, BABYLON.Vector3.Zero(), turn)
    const child = new BABYLON.TransformNode('child', scene)
    child.parent = room
    child.rotationQuaternion = local.rotation
    child.computeWorldMatrix(true)
    const worldTurn = new BABYLON.Quaternion()
    child.getWorldMatrix().decompose(undefined, worldTurn, undefined)
    // Same turn (q and -q are the same turn).
    expect(Math.abs(BABYLON.Quaternion.Dot(worldTurn, turn))).toBeCloseTo(1, 6)
  })
})

describe("the frames' room", () => {
  test('rides the rig, scaled by the world scale, so room metres land where the room is', () => {
    const rig = new BABYLON.TransformNode('frames-rig', scene)
    rig.position.set(2, 0, 5)
    const cam = new BABYLON.UniversalCamera(
      'frames-cam',
      BABYLON.Vector3.Zero(),
      scene
    )
    cam.parent = rig
    let k = 3
    const frames = new XrFrames(scene, rig, cam, { worldScale: () => k })
    frames.update(0)
    expect(frames.room.parent).toBe(rig)
    expect(frames.room.scaling.x).toBe(3)
    expect(frames.get('room')).toBe(frames.room)
    k = 1.5
    frames.update(0)
    expect(frames.room.scaling.y).toBe(1.5)
    frames.dispose()
  })
})
