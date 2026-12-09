/*
ROOM ANCHORS (the Babylon side of #5080): a node pinned to a place in the real
room, through WebXR anchors, that stays there however the viewer is moved or
scaled.

Babylon's anchor system takes a position as room metres and reads an
anchor's pose back the same way, with no regard for the world scale or for
the XR camera's parent. A tosijs-3d session has both (passthrough scales you
to the scene; xr-grab and the arrival framing move the rig), so an anchor
made from a scene point was put somewhere else in the room: on the Box page,
one asked for a metre ahead was 0.85 m from the head in the runtime, while
Babylon drew it at a metre. So the conversion is done here, in the frames'
`room` frame (the rig, scaled by the world scale): a scene point goes into
room metres on the way in, and the anchor's pose comes back as a child of
that frame.

Ask for the `anchors` feature before the session starts
(`<tosi-b3d xr-anchors="on">`), then pin with `b3d.pinInRoom(point)`.
*/

import * as BABYLON from '@babylonjs/core'

export interface RoomPin {
  /** Posed in the room frame from the anchor, each time the runtime updates it. */
  readonly node: BABYLON.TransformNode
  /** Babylon's anchor (for its persistent handle, where the browser has them). */
  readonly anchor: BABYLON.IWebXRAnchor
  /** Stop tracking it, forget the anchor and dispose the node. */
  remove(): void
}

export interface RoomAnchors {
  /**
   * Pin at a scene point, turned as `rotation` (a world turn), and resolve
   * once the runtime tracks it. Rejects where the browser has no anchors.
   */
  pin(point: BABYLON.Vector3, rotation?: BABYLON.Quaternion): Promise<RoomPin>
  /** The pins made here and not removed. */
  readonly pins: readonly RoomPin[]
  /** Remove every pin and stop listening. */
  dispose(): void
}

/** A world pose as the pose of a child of `room` (room metres). */
export function roomLocal(
  room: BABYLON.TransformNode,
  point: BABYLON.Vector3,
  rotation: BABYLON.Quaternion = BABYLON.Quaternion.Identity()
): { position: BABYLON.Vector3; rotation: BABYLON.Quaternion } {
  const world = room.computeWorldMatrix(true)
  const toLocal = world.clone().invert()
  const position = BABYLON.Vector3.TransformCoordinates(point, toLocal)
  const roomTurn = new BABYLON.Quaternion()
  world.decompose(undefined, roomTurn, undefined)
  const turn = BABYLON.Quaternion.Inverse(roomTurn).multiply(rotation)
  return { position, rotation: turn.normalize() }
}

/** Pins through `system` (Babylon's anchor feature), posed in the `room` frame. */
export function roomAnchors(
  system: BABYLON.WebXRAnchorSystem,
  room: BABYLON.TransformNode
): RoomAnchors {
  const pins: RoomPin[] = []
  const nodes = new Map<BABYLON.IWebXRAnchor, BABYLON.TransformNode>()
  const pose = (anchor: BABYLON.IWebXRAnchor, node: BABYLON.TransformNode) => {
    anchor.transformationMatrix.decompose(
      undefined,
      node.rotationQuaternion ?? undefined,
      node.position
    )
  }
  const updated = system.onAnchorUpdatedObservable.add((anchor) => {
    const node = nodes.get(anchor)
    if (node != null) pose(anchor, node)
  })
  const removed = system.onAnchorRemovedObservable.add((anchor) => {
    nodes.get(anchor)?.setEnabled(false)
  })
  return {
    pins,
    async pin(point, rotation) {
      const local = roomLocal(room, point, rotation)
      const anchor = await system.addAnchorAtPositionAndRotationAsync(
        local.position,
        local.rotation
      )
      const node = new BABYLON.TransformNode('room-pin', room.getScene())
      node.parent = room
      node.rotationQuaternion = new BABYLON.Quaternion()
      pose(anchor, node)
      nodes.set(anchor, node)
      const pin: RoomPin = {
        node,
        anchor,
        remove() {
          const i = pins.indexOf(pin)
          if (i < 0) return
          pins.splice(i, 1)
          nodes.delete(anchor)
          try {
            anchor.remove()
          } catch {
            // Already gone with its session.
          }
          node.dispose()
        },
      }
      pins.push(pin)
      return pin
    },
    dispose() {
      for (const p of [...pins]) p.remove()
      system.onAnchorUpdatedObservable.remove(updated)
      system.onAnchorRemovedObservable.remove(removed)
    },
  }
}
