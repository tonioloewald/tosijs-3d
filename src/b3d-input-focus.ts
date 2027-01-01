/*#
# b3d-input-focus

**Walk up to a thing and get in.** `inputFocus` gives your controls to whoever
you are being: a person on foot, then the car you got into, then the aircraft.
Press **E** beside anything `enterable` and you are driving it; **E** again
and you are standing beside it.

## Demo

```js
import {
  b3d, b3dSun, b3dSkybox, b3dLight, b3dFog, b3dTerrain, b3dDecorator, b3dWater, b3dLibrary,
  b3dBiped, b3dCar, b3dTank, b3dAircraft, b3dDeath, inputFocus, pad, assetUrl, ualAnimationStates,
  effectiveTier, headsetDevice,
} from 'tosijs-3d'

// A lighter world on a headset or a low-powered device.
const light = headsetDevice() || effectiveTier() === 'low'

// A level field to start on, eased into the hills round it.
const level = 30
const field = pad({ x: 0, z: 0, radius: 45, level, blend: 120 })
const terrain = b3dTerrain({
  seed: 7,
  biome: 'on',
  surfaceType: 'cylinder',
  radius: 1000,
  cylinderHeight: 1000,
  // Small tiles near you: a person stands on the ground as it is drawn.
  tileSize: 32,
  lodLevels: light ? 4 : 5,
  splitFactor: 2,
  reach: light ? 2000 : 4000,
  grossScale: 0.015,
  detailScale: 0.09,
  horizScale: 8,
  grossAmplitude: 160,
  detailAmplitude: 8,
  baseHeight: -40,
  biomeMoisture: 0.9,
  biomeLapseRate: 0.0015,
})
terrain.landform = field
terrain.regenerate()

const woods = b3dDecorator(light ? { budget: 800, radius: 300 } : { budget: 3000, radius: 700 })
// Nothing on the field.
woods.clear = (x, z) => Math.max(0, Math.min(1, (Math.hypot(x, z) - 50) / 30))

// The ship, new each time: wreck one and the next stands on the field.
const ship = () => b3dAircraft({ library: 'vehicles', meshName: 'scout', enterable: true, x: 0, y: level, z: 22, vtolSpeed: 6, maxSpeed: 55 })
// EVERYTHING YOU CAN BE is inside the focus: the one with `player` is who you
// start as, and the rest are `enterable`.
const focus = inputFocus(
  b3dBiped({
    url: assetUrl('quaternius/UAL1_core.glb', 5),
    animationStates: ualAnimationStates(),
    // Facing the ship (a biped's `ry` 0 faces -z).
    x: 0, y: level + 0.05, z: 0, ry: 180, player: true, cameraType: 'follow',
    // Low behind you: the ship, the hills and the sky are in view.
    cameraHeightOffset: 1.1,
  }),
  b3dCar({ library: 'cars', meshName: 'Coupe', scale: 2, enterable: true, x: 8, y: level + 0.5, z: 10, ry: 90 }),
  b3dTank({ url: assetUrl('tonio/tank/tank2.glb'), enterable: true, x: -10, y: level + 0.5, z: 11 }),
  ship()
)

preview.append(
  b3d(
    { style: 'width: 100%; height: 100%', gamepad: true },
    b3dSun({ shadowTextureSize: 2048 }),
    b3dSkybox({ timeOfDay: 10 }),
    b3dLight({ intensity: 0.5, groundColor: '#4b4d52' }),
    b3dFog({ syncSkybox: true, start: light ? 400 : 800, end: light ? 1400 : 3500 }),
    terrain,
    woods,
    b3dWater({ y: 0, waterSize: 8000, follow: true, twoSided: true }),
    b3dLibrary({ url: assetUrl('tonio/vehicles/cars.glb'), type: 'cars' }),
    b3dLibrary({ url: '/test-3.glb', type: 'vehicles' }),
    // A WRECK HAS AN EXIT: fly the ship into a hill and it burns; Respawn
    // puts a new one on the field and you back on foot where you got in.
    b3dDeath({
      title: 'DOWN',
      respawn() {
        for (const wreck of focus.querySelectorAll('tosi-b3d-aircraft')) if (wreck.crashed) wreck.remove()
        focus.appendChild(ship())
        focus.focusPlayer()
      },
    }),
    focus
  )
)
```
```css
.preview { height: 100%; }
```

You start on foot (**WASD**, the mouse to look; the left stick on a pad). The
coupe is to your right, the tank to your left and the scout ship ahead. Walk up
to one and press **E** (**X** on a pad): you are in it, and the same press
gets you out.

- **The car and the tank**: **W** or the right trigger drives, **S** or the
  left trigger brakes and then reverses, **A** and **D** or the left stick
  steer, **space** is the handbrake. The tank turns on the spot.
- **The scout ship** takes off straight up: **R** or the right trigger climbs,
  **Q** or the left trigger descends. Put the nose down to move off; once you
  are fast or high it flies as a plane (**W** and **S** pitch, **A** and **D**
  bank). Come down slowly to land, then **E** to get out. Come down hard,
  or into a hill, and it is wrecked: **Respawn** puts a new ship on the field
  and you back on foot where you got in.

Whatever you leave stays where you left it, however far you go: drive the car
over the hills and the ship is on the field when you come back.

## How It Works

1. Finds the `player: true` entity among its children, and wires keyboard, mouse,
   gamepads and XR controllers to it (through a `gameController` it builds, or
   one you nested to set its options)
2. Routes the controller's input to whichever entity has focus
3. On E press near an `enterable` vehicle, switches focus (hides biped, drives vehicle)
4. On E press while in a vehicle, exits back to biped

When switching entities, the input mapping is swapped to match the entity type
(e.g. bipedMapping for characters, aircraftMapping for aircraft).

## Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `enterDistance` | `3` | Max distance to enter a vehicle |
*/
/*{ "parent": "input", "order": 20 }*/

import * as BABYLON from '@babylonjs/core'
import { B3dChild } from './b3d-utils.js'
import type { B3d } from './tosi-b3d.js'
import { B3dControllable } from './b3d-controllable.js'
import { useNearest } from './interactive-behavior.js'
import { gameController, type GameController } from './game-controller.js'
import {
  MappedInputProvider,
  bipedMapping,
  type GamepadSource,
} from './virtual-gamepad.js'
import { CompositeInputProvider } from './control-input.js'

export class B3dInputFocus extends B3dChild {
  static preferredTagName = 'tosi-b3d-input-focus'

  static initAttributes = {
    enterDistance: 3,
  }

  owner: B3d | null = null
  private focusedEntity: B3dControllable | null = null
  /** The currently controlled entity (biped/vehicle), or null. */
  get focused(): B3dControllable | null {
    return this.focusedEntity
  }
  private playerEntity: B3dControllable | null = null
  private gameController: GameController | null = null
  /** The current MappedInputProvider (exposed for late-binding by controllables) */
  inputMappedProvider: MappedInputProvider | null = null
  private interactWasPressed = false

  sceneReady(owner: B3d, _scene: BABYLON.Scene) {
    this.owner = owner

    /*
    A GameController, WHETHER OR NOT ANYONE SUPPLIED ONE.

    Without a provider `focusEntity` is never called, the player entity never
    gets an `inputProvider`, and nothing responds to anything — no keyboard, no
    hardware pad, and no glass pad, because the glass pad is a SOURCE added to
    this provider rather than an input path of its own. The element looked
    entirely correct: the biped was found, `player` was true, the pad was
    mounted and drawn, and `focusedEntity` was quietly null.

    That is what "it doesn't seem to be wired up at all" was, and it had already
    shipped in two demos written as `inputFocus(hero)`, which is the obvious
    spelling and the one a reader will copy. There is no configuration where an
    input manager with no input source is what someone meant, so the default is
    to build one rather than to do nothing.
    */
    let gcEl = this.querySelector('tosi-game-controller')
    if (gcEl == null) {
      gcEl = gameController()
      // Appended to the element itself, not through a slot: this is plumbing
      // the author did not ask for and should not have to see among their
      // children. Same shape as `b3d`'s own `_setupGamepad`.
      this.append(gcEl)
    }
    this.gameController = gcEl as unknown as GameController
    this.inputMappedProvider =
      this.gameController.getInputProvider(bipedMapping)

    // Defer discovery to ensure all children have completed sceneReady
    // (inputFocus is notified before its children in document order)
    requestAnimationFrame(() => this.discoverEntities())
    this.addEventListener('crash', this._onWreck)
    this.addEventListener('destroyed', this._onWreck)
  }

  /*
  THE VEHICLE YOU ARE IN IS WRECKED, and the scene has no `<tosi-b3d-death>`
  to make something of it: you are thrown clear, on foot beside it. Left as
  it was, the focus stayed on a dead vehicle that takes no input and has no
  camera of its own: a landing a little too hard in a scout ship left "a
  disembodied camera with no feedback" (Tonio, in a headset). With a death
  element the exit is its to make (the wreck, the spectating, the panel),
  and when it is your own body that died there is nobody to go back to.
  */
  private _onWreck = (e: Event) => {
    const vehicle = this.focusedEntity
    if (vehicle == null || vehicle === this.playerEntity) return
    if (!(e.target as Node)?.contains?.(vehicle)) return
    if (this.owner?.querySelector('tosi-b3d-death') != null) return
    this.abandon()
  }

  /**
   * What is in focus is wrecked and nothing else will make an exit of it. A
   * vehicle the player got into: they are thrown clear, on foot beside it
   * (true). Their own body, or an aircraft that IS the player: the controls
   * are let go (false), so a respawned one can be adopted.
   */
  abandon(): boolean {
    const entity = this.focusedEntity
    if (entity == null) return false
    const player = this.playerEntity as
      | (B3dControllable & { crashed?: boolean; dead?: boolean })
      | null
    if (
      player != null &&
      player !== entity &&
      player.isConnected &&
      !player.crashed &&
      !player.dead
    ) {
      this.exitVehicle()
      // Said, as well as done: nothing else marks the moment.
      this.owner?.postNotification({
        message: 'Wrecked. You are on foot.',
        type: 'warn',
        duration: 20,
      })
      return true
    }
    this.releaseFocus()
    return false
  }

  /**
   * The live `player: true` controllable among our children — skipping any that are dead or
   * crashed, so a wreck lying on the hillside never gets picked as the player again.
   */
  private findPlayer(): B3dControllable | null {
    const controllables = Array.from(this.querySelectorAll('*')).filter(
      (el) => el instanceof B3dControllable
    ) as unknown as B3dControllable[]
    for (const entity of controllables) {
      const e = entity as any
      if (e.player && !e.crashed && !e.dead) return entity
    }
    return null
  }

  /**
   * A controllable calls this on ITS `sceneReady` — "I'm here, take me if you have nobody."
   *
   * This is how a RESPAWNED entity gets driven. The manager scans for `player: true` once,
   * at its own setup, so an aircraft appended later is invisible to it — and a caller that
   * appends one and immediately asks for a re-scan finds `player` still false, because
   * tosijs drains attributes on connectedCallback. Pull, don't push: by the child's
   * sceneReady the attributes are drained and the question can be answered truthfully.
   *
   * Only fills a VACANCY, so it can never steal the camera from a live player.
   */
  adoptIfVacant(entity: B3dControllable): void {
    // A DISCONNECTED focused entity is a vacant seat (board #2421): the belt
    // to the controllable's own release-on-dispose braces.
    if (this.focusedEntity != null && !this.focusedEntity.isConnected)
      this.releaseFocus()
    if (this.focusedEntity != null) return
    const e = entity as any
    if (!e.player || e.crashed || e.dead) return
    this.playerEntity = entity
    if (this.inputMappedProvider) this.focusEntity(entity)
  }

  /**
   * Re-scan for the player entity and drive it. Mostly unnecessary now — a controllable
   * announces itself via `adoptIfVacant` when it's ready — but useful to force a switch
   * (hand control to a different entity that's already in the scene).
   */
  focusPlayer(): B3dControllable | null {
    const player = this.findPlayer()
    if (player == null) return null
    this.playerEntity = player
    // Hidden while they were in a vehicle: back in their own body, where
    // they got in.
    ;(player.getCameraTarget() as BABYLON.AbstractMesh | null)?.setEnabled?.(
      true
    )
    if (this.inputMappedProvider) this.focusEntity(player)
    return player
  }

  private discoverEntities() {
    this.playerEntity = this.findPlayer()

    if (this.playerEntity && this.inputMappedProvider) {
      this.focusEntity(this.playerEntity)
    }

    // Feed the scene's glass gamepad (if any) into the merged input — it's a
    // GamepadSource sitting alongside keyboard/hardware. Found by tag so it
    // works whether mounted by b3d's `gamepad` attribute or placed directly.
    const gamepad = this.owner?.querySelector(
      'tosi-b3d-gamepad'
    ) as unknown as GamepadSource | null
    if (gamepad != null && this.inputMappedProvider) {
      this.inputMappedProvider.addSource(gamepad)
      this.labelPad()
    }

    // Register update loop for interact proximity check
    if (this.owner) {
      this.owner.scene.registerBeforeRender(this._checkInteract)
    }
  }

  focusEntity(entity: B3dControllable) {
    if (this.focusedEntity === entity) return

    // Deactivate old focus
    if (this.focusedEntity) {
      this.focusedEntity.handleLoseFocus()
      this.focusedEntity.inputProvider = null
    }

    this.focusedEntity = entity

    // Swap input mapping and wrap in CompositeInputProvider so XR etc. can add sources
    if (this.inputMappedProvider) {
      const mapping = entity.inputMapping ?? bipedMapping
      this.inputMappedProvider.setMapping(mapping)
      entity.inputProvider = new CompositeInputProvider(
        this.inputMappedProvider
      )
    }
    entity.handleGainFocus()
    this.labelPad()

    // Switch camera to follow the new entity
    this.setupCameraForEntity(entity)
  }

  /**
   * Stop driving whatever we were driving. **Death needs an exit.**
   *
   * Without this the manager stays welded to a wrecked entity: the player goes on "flying"
   * a corpse, the game has no way out, and the whole loop dead-ends. (`b3d-aircraft` even
   * said so — on crash: "Stays put until something resets it", and nothing did.) The
   * camera is left alone deliberately: whoever handles the death (`b3d-death`) wants to
   * take it over, and yanking it back to a default here would fight them.
   */
  releaseFocus(): void {
    const entity = this.focusedEntity
    if (entity == null) return
    entity.handleLoseFocus()
    entity.inputProvider = null
    this.focusedEntity = null
    this.labelPad()
  }

  /**
   * Tell the glass gamepad what its controls now do, for a screen reader:
   * only once the scene's assistive surface is in use (`b3d.assistive`).
   */
  labelPad(): void {
    if (!(this.owner as { assistive?: boolean } | null)?.assistive) return
    const pad = this.owner?.querySelector('tosi-b3d-gamepad') as {
      setControlLabels?: (labels: Record<string, string>) => void
    } | null
    pad?.setControlLabels?.(
      (this.focusedEntity?.inputLabels ?? {}) as Record<string, string>
    )
  }

  private setupCameraForEntity(entity: B3dControllable) {
    // For bipeds, let them handle their own camera via cameraType attribute
    // For other entities, set up a follow camera on the entity's camera target
    if ('setupFollowCamera' in entity) {
      /*
      Self-managed entity (aircraft, biped) — but "it manages its own camera"
      had an ordering HOLE (manta-recon, issue #1): the aircraft defers camera
      creation until both mesh AND inputProvider exist, so when focus adoption
      lands AFTER a fast mesh load, its setupMesh saw inputProvider == null and
      skipped — and we early-returned. Nobody made the camera; the player flew
      blind on default-camera. Nudge entities that use the deferral pattern
      (they expose `chaseCamera`); setupFollowCamera is idempotent (guards its
      own chaseCamera / missing target), so calling from both sides is safe and
      whichever side runs LAST completes the setup. Bipeds are left alone —
      their setupFollowCamera has XR side effects and runs off the player
      attribute, not focus adoption.
      */
      const e = entity as unknown as {
        chaseCamera?: unknown
        getCameraTarget: () => unknown
        setupFollowCamera: () => void
      }
      if ('chaseCamera' in e && e.chaseCamera == null && e.getCameraTarget()) {
        e.setupFollowCamera()
      }
      return
    }
    if (!this.owner) return
    const target = entity.getCameraTarget()
    if (!target) return

    const followCamera = new BABYLON.FollowCamera(
      'FollowCam',
      BABYLON.Vector3.Zero(),
      this.owner.scene
    )
    followCamera.radius = 8
    followCamera.heightOffset = 3
    followCamera.rotationOffset = 180
    followCamera.lockedTarget = target as BABYLON.AbstractMesh
    this.owner.setActiveCamera(followCamera, { attach: false })
  }

  private _checkInteract = () => {
    if (!this.inputMappedProvider || !this.playerEntity || !this.owner) return

    const input = this.inputMappedProvider.poll(0)
    const interactPressed = input.interact > 0.5
    const justPressed = interactPressed && !this.interactWasPressed
    this.interactWasPressed = interactPressed

    if (!justPressed) return

    if (this.focusedEntity === this.playerEntity) {
      // Player is on foot — check for nearby enterable entities
      const playerTarget = this.playerEntity.getCameraTarget()
      if (!playerTarget) return
      const playerPos =
        (playerTarget as BABYLON.AbstractMesh).absolutePosition ??
        (playerTarget as BABYLON.TransformNode).position

      const enterDist = (this as any).enterDistance as number

      // Find all controllable entities with enterable=true
      const candidates = Array.from(this.querySelectorAll('*')).filter((el) => {
        if (!(el instanceof B3dControllable)) return false
        if (el === this.playerEntity) return false
        const e = el as any
        return e.enterable === true && !e.crashed && !e.dead
      }) as unknown as B3dControllable[]

      let closest: B3dControllable | null = null
      let closestDist = enterDist

      for (const candidate of candidates) {
        const target = candidate.getCameraTarget()
        if (!target) continue
        const pos =
          (target as BABYLON.AbstractMesh).absolutePosition ??
          (target as BABYLON.TransformNode).position
        const dist = BABYLON.Vector3.Distance(playerPos, pos)
        if (dist < closestDist) {
          closestDist = dist
          closest = candidate
        }
      }

      if (closest) {
        this.enterVehicle(closest)
        return
      }

      /*
      NOTHING TO GET INTO — SO REACH FOR WHAT IS THERE.

      `interact` is one verb and it had exactly one meaning: get in a vehicle.
      Which left `b3d-interactive` — doors, knobs, switches, levers, the entire
      "touch a mesh" substrate — reachable ONLY by mouse pointer. `useNearest`,
      the function whose whole job is to be bound to this button, had no caller
      anywhere in the engine; it was written, exported, documented with this
      exact line in `b3d-interactive`'s own page, and never wired.

      On a keyboard or a pad that is not a hard-to-reach control, it is no
      control at all: you walk up to a lift switch, press the button the game
      told you to press, and nothing happens — with no hover, no refusal and no
      error, because you never generated a pointer event in the first place.
      Tonio, twice: "I can't figure out how to activate the red elevator."

      Vehicles keep priority. Standing beside a car with a door panel on the
      wall, the car is what you meant — and the interactive is still there when
      you step away from it.
      */
      useNearest(this.owner.scene, playerPos as BABYLON.Vector3)
    } else {
      // Player is in a vehicle — exit back to biped
      this.exitVehicle()
    }
  }

  private enterVehicle(vehicle: B3dControllable) {
    if (!this.playerEntity) return

    // Hide the biped mesh
    const playerTarget = this.playerEntity.getCameraTarget()
    if (playerTarget) {
      ;(playerTarget as BABYLON.AbstractMesh).setEnabled?.(false)
    }

    // Focus on the vehicle
    this.focusEntity(vehicle)
  }

  private exitVehicle() {
    if (!this.playerEntity || !this.focusedEntity) return
    const vehicle = this.focusedEntity

    // Find exit point or vehicle position
    const vehicleTarget = vehicle.getCameraTarget()
    const exitPos = vehicleTarget
      ? (
          (vehicleTarget as BABYLON.AbstractMesh).absolutePosition ??
          (vehicleTarget as BABYLON.TransformNode).position
        ).clone()
      : new BABYLON.Vector3(0, 0, 0)

    /*
    OUT ON ITS LEFT, CLEAR OF ITS BODY (the driver's side). Two metres along
    the world's x, whichever way the vehicle faced, stood you in the bonnet of
    a car pointing that way. The side is the vehicle's own; how far is half
    its width that way (from its bounds) and a pace more.
    */
    const body = vehicleTarget as BABYLON.TransformNode | null
    const left = body?.getDirection?.(BABYLON.Axis.X).scale(-1) ?? null
    if (body && left) left.y = 0
    if (body && left && left.lengthSquared() > 1e-6) {
      left.normalize()
      body.computeWorldMatrix(true)
      const { min, max } = body.getHierarchyBoundingVectors(true)
      const wide =
        Math.abs(left.x) * (max.x - min.x) + Math.abs(left.z) * (max.z - min.z)
      // A node with no geometry under it (a car's level anchor) has no
      // bounds: a car's half width, then.
      const half =
        Number.isFinite(wide) && wide > 0 ? Math.min(6, wide / 2) : 1.5
      exitPos.addInPlace(left.scale(half + 0.9))
    } else exitPos.x += 2

    // Show and reposition the biped
    const playerTarget = this.playerEntity.getCameraTarget()
    if (playerTarget) {
      ;(playerTarget as BABYLON.AbstractMesh).setEnabled?.(true)
      ;(playerTarget as BABYLON.TransformNode).position.copyFrom(exitPos)
    }

    // Focus back on the biped
    this.focusEntity(this.playerEntity)
  }

  sceneDispose() {
    this.removeEventListener('crash', this._onWreck)
    this.removeEventListener('destroyed', this._onWreck)
    if (this.owner) {
      this.owner.scene.unregisterBeforeRender(this._checkInteract)
    }
    this.focusedEntity = null
    this.playerEntity = null
    this.gameController = null
    this.inputMappedProvider = null
    this.owner = null
  }
}

export const inputFocus = B3dInputFocus.elementCreator()
