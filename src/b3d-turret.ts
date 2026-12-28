/*#
# b3d-turret

An **auto-tracking gun** — it slews its barrel to lead a moving target and aim high for
a shell that drops and slows on its way (how much of each is governed by `smart`; the arc
is from [ballistics.ts](?ballistics.ts)), turns within a `traverseRate` budget (`steerToward`
from [guidance.ts](?guidance.ts)), and fires [warhead](?b3d-warhead.ts) shells
([spawnProjectile](?b3d-launcher.ts)) once the target is **in range and it can
bear**. The barrel glows its `armedColor` the instant it has a firing solution — so
you can watch it acquire, lead, and open up.

## Demo

```js
import { b3d, b3dTurret, b3dDestroyable, b3dLight, b3dSkybox, b3dGround, label3d, slider3d, sceneDelta } from 'tosijs-3d'
import { orbitCam } from 'tosijs-3d/demo-utils'
import { tosi } from 'tosijs'

const { s } = tosi({ s: { traverseRate: 2.5, range: 30, fireRate: 2, muzzleSpeed: 24, smart: 0 } })
const turret = b3dTurret({ x: 0, y: 0, z: 0, traverseRate: s.traverseRate, range: s.range, fireRate: s.fireRate, muzzleSpeed: s.muzzleSpeed, smart: s.smart })

const scene = b3d(
  {
    scenePanelOpen: true,
    panelTitle: 'Turret',
    scenePanel: () => [
      slider3d({ label: 'traverse rate', value: s.traverseRate, min: 0.3, max: 6, step: 0.1 }),
      slider3d({ label: 'range', value: s.range, min: 8, max: 40, step: 1 }),
      slider3d({ label: 'fire rate', value: s.fireRate, min: 0.5, max: 8, step: 0.5 }),
      slider3d({ label: 'muzzle speed', value: s.muzzleSpeed, min: 15, max: 60, step: 1 }),
      slider3d({ label: 'smart', value: s.smart, min: 0, max: 1, step: 0.05 }),
    ],
    sceneCreated(el, BABYLON) {
      orbitCam(el, { alphaDeg: -81.8, betaDeg: 56.2, radius: 34, target: [0, 3, 0] })
      let a = 0, target = null, baseY = 4
      const spawn = () => {
        baseY = 3 + Math.random() * 8 // ~3–11m, within the turret's reach
        const t = b3dDestroyable({ meshName: 'drone', x: 12, y: baseY, z: 0, size: 1.3, capacity: 24, color: '#3388dd', explode: 'on' })
        el.appendChild(t)
        return t
      }
      target = spawn()
      el.addEventListener('destroyed', () => {
        const dead = target; target = null
        if (dead) dead.remove()
        setTimeout(() => { target = spawn() }, 500)
      })
      el.scene.onBeforeRenderObservable.add(() => {
        turret.traverseRate = s.traverseRate.value
        turret.range = s.range.value
        turret.fireRate = s.fireRate.value
        turret.muzzleSpeed = s.muzzleSpeed.value
        turret.smart = s.smart.value
        a += sceneDelta(el.scene)
        if (!target || target.dead || !target.mesh) return
        target.x = Math.cos(a * 0.6) * 12
        target.z = Math.sin(a * 0.6) * 12
        target.y = baseY + Math.sin(a * 1.3) * 1.2
        turret.track(target.mesh)
      })
    },
  },
  b3dLight({ y: 1, intensity: 0.85 }),
  b3dSkybox({ timeOfDay: 10 }),
  b3dGround({ width: 60, height: 60, color: '#5a6b52' }),
  turret,
)
preview.append(scene)
```
```css
tosi-b3d { width: 100%; height: 100%; }
```

A drone **orbits** the turret; the turret tracks it, **leads** the crossing motion, and
fires when aligned (barrel glows red when it can bear). Shots arc in and blast the drone,
which **respawns at a fresh altitude** each time. It's fully automatic — no controls;
just watch it acquire, engage, and correct. Drop the traverse rate to watch it
struggle to keep up even when smart.

## How smart

`smart` (0 to 1) is a skill. At **0** the turret aims straight at where the target *is
now*, so it misses anything crossing and, at the default low muzzle speed, falls short.
The parts of a firing solution do not come in together: the ones that take more working
out come in later.

| `smart` | What comes in |
|---------|---------------|
| 0 → 0.5 | **Lead.** It aims ahead of the target, by how far the target moves while a shell covers the distance to where it is now |
| 0.25 → 0.75 | **Drop.** It aims high for gravity |
| 0.5 → 0.75 | **The meeting point.** It leads to where shell and target actually meet |
| 0.75 → 1 | **The air.** The shell's real flight: its time along its arc, and the `drag` that makes it drop further and arrive later |

So a turret at 0.5 leads roughly and shoots a little low, one at 0.75 has everything but
the air, and one at 1 knows its shells: it lands within a quarter of a metre of anything
it can reach. `turretAim` and `turretSkill` (`tosijs-3d/turret-aim`) are the same rule
as pure functions, for a gunner of your own.

It reads a target's speed over the last fifth of a second, so one that changes direction
is led wrongly for a moment, and for as long again as the shell takes to arrive: weaving
dodges a smart turret, running straight does not.

## Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `meshName` | `'turret'` | Mesh name, and the library model to instantiate when `library` is set |
| `library` | `''` | Instantiate `meshName` from this `<tosi-b3d-library type>` instead of the built-in pedestal and box. A `_barrel` node on the model is the part that aims; without one it yaws as a unit |
| `muzzleSpeed` | `35` | Shell launch speed (also the lead-solver's projectile speed) |
| `fireRate` | `2` | Max shots per second |
| `range` | `30` | Won't fire beyond this distance |
| `traverseRate` | `2.5` | Max barrel slew rate (rad/sec) |
| `smart` | `0` | Skill, 0 to 1 (0 aims at the target's current spot). The parts of a firing solution come in by stages: **lead** from 0 to 0.5, **drop** from 0.25 to 0.75, the **meeting point** from 0.5 to 0.75, the shell's **drag** from 0.75 to 1 |
| `aimTolerance` | `6` | Fires only when the barrel is within this many degrees of the solution |
| `gravity` / `drag` / `mass` | `-9.81` / `0.01` / `1` | Shell ballistics (see b3d-launcher) |
| `damage` / `fullRadius` / `blastRadius` / `los` | `20` / `1` / `2.5` / `'on'` | Warhead payload (see b3d-warhead) |
| `idleColor` | `'#4a5560'` | Barrel colour with no firing solution |
| `armedColor` | `'#e04030'` | Barrel colour when it can bear (has a solution, in range) |
| `x`,`y`,`z` | `0` | Turret base position |
*/
/*{ "parent": "combat", "order": 40 }*/
import * as BABYLON from '@babylonjs/core'
import { loadLibraryMesh } from './library-mesh.js'
import { findBarrel } from './model-transform.js'
import { AbstractMesh, isOff, sceneDelta } from './b3d-utils.js'
import type { B3d } from './tosi-b3d.js'
import { type BallisticParams } from './ballistics.js'
import { spawnProjectile } from './b3d-launcher.js'
import { steerToward, gNormalize, type Vec3 } from './guidance.js'
import { followTarget, turretAim, type TargetTrack } from './turret-aim.js'
import type { WarheadSpec } from './warhead.js'

const RAD_TO_DEG = 180 / Math.PI

export class B3dTurret extends AbstractMesh {
  static preferredTagName = 'tosi-b3d-turret'

  static initAttributes = {
    ...AbstractMesh.initAttributes,
    meshName: 'turret',
    /**
     * Instantiate `meshName` from this LIBRARY instead of drawing the built-in
     * pedestal-and-box.
     *
     * A piece that IS a turret rendered as two primitives, because neither this
     * element nor `b3d-launcher` took a library (#34) while `b3d-destroyable`
     * and `b3d-aircraft` both did.
     *
     * Which node AIMS is declared by the MODEL, via the `_barrel` suffix —
     * the same way it already declares its colliders and its centre of gravity.
     * A model without one yaws as a unit, which is right for a simple turret
     * and means a placed model works before anyone rigs it.
     */
    library: '',
    muzzleSpeed: 35,
    fireRate: 2,
    range: 30,
    traverseRate: 2.5, // rad/sec
    // Skill 0..1: 0 aims straight at the target (falls short at range). Lead, drop,
    // the meeting point and the shell's drag come in by stages, the ones that take
    // more working out later (turret-aim).
    smart: 0,
    aimTolerance: 6, // degrees within which it fires
    gravity: -9.81,
    drag: 0.01,
    mass: 1,
    damage: 20,
    fullRadius: 1,
    blastRadius: 2.5,
    los: 'on',
    idleColor: '#4a5560',
    armedColor: '#e04030',
  }

  declare meshName: string
  declare library: string
  declare muzzleSpeed: number
  declare fireRate: number
  declare range: number
  declare traverseRate: number
  declare smart: number
  declare aimTolerance: number
  declare gravity: number
  declare drag: number
  declare mass: number
  declare damage: number
  declare fullRadius: number
  declare blastRadius: number
  declare los: string
  declare idleColor: string
  declare armedColor: string

  private _barrel?: BABYLON.Mesh
  private _barrelMat?: BABYLON.StandardMaterial
  private _stopLoad: (() => void) | null = null
  private _aim: Vec3 = { x: 0, y: 0, z: 1 } // world-space unit barrel direction
  private _target?: BABYLON.AbstractMesh
  private _track: TargetTrack | null = null
  private _cooldown = 0
  private _armed = false
  private _tick?: BABYLON.Observer<BABYLON.Scene>

  get warheadSpec(): WarheadSpec {
    return {
      damage: this.damage,
      fullRadius: this.fullRadius,
      blastRadius: this.blastRadius,
    }
  }

  get ballisticParams(): BallisticParams {
    return {
      gravity: { x: 0, y: this.gravity, z: 0 },
      dragCoeff: this.drag,
      mass: this.mass,
    }
  }

  /** True while the turret has a firing solution (in range + bearing). */
  get canBear(): boolean {
    return this._armed
  }

  sceneReady(owner: B3d, scene: BABYLON.Scene): void {
    super.sceneReady(owner, scene)
    const attrs = this as any
    // Base pedestal — positioned by AbstractMesh from x/y/z; the barrel is a child
    // we rotate freely so the transform sync (which only touches this.mesh) can't
    // fight the aim.
    this.mesh = BABYLON.MeshBuilder.CreateCylinder(
      this.meshName,
      { height: 0.5, diameter: 0.9 },
      scene
    )
    const baseMat = new BABYLON.StandardMaterial(`${this.meshName}-base`, scene)
    baseMat.diffuseColor = new BABYLON.Color3(0.22, 0.24, 0.28)
    this.mesh.material = baseMat
    this.mesh.position.set(attrs.x, attrs.y, attrs.z)

    this._barrel = BABYLON.MeshBuilder.CreateBox(
      `${this.meshName}-barrel`,
      { width: 0.22, height: 0.22, depth: 1.1 },
      scene
    )
    this._barrel.parent = this.mesh
    this._barrel.position.set(0, 0.55, 0) // sit atop the pedestal
    this._barrelMat = new BABYLON.StandardMaterial(
      `${this.meshName}-bmat`,
      scene
    )
    this._barrelMat.diffuseColor = BABYLON.Color3.FromHexString(this.idleColor)
    this._barrel.material = this._barrelMat

    /*
    A LIBRARY MODEL REPLACES BOTH PRIMITIVES.

    Built after them rather than instead, so the aiming rig is already wired and
    the model is a swap rather than a second code path — if the library never
    resolves, the primitives are still there and the turret still works.

    `_barrel` says which node elevates. Absent, the whole model becomes the
    barrel and yaws as a unit: correct for a simple turret, and it means a model
    works the moment it is placed rather than once someone has rigged it.
    */
    const libType = String((this as any).library ?? '')
    if (libType !== '') {
      this._stopLoad = loadLibraryMesh({
        owner,
        type: libType,
        meshName: this.meshName,
        /*
        ROTATION IS FORWARDED, and what happens to it depends on the model.

        A turret has two frames: the MOUNT, which the author places, and the
        BARREL, which the aim math owns. When the model carries a `_barrel`
        child the authored `rx/ry/rz` place the mount and the barrel aims
        beneath it — which is what you want, and what was silently dropped
        before (#48 reached `b3d-prop` and `b3d-destroyable` and not this site).

        When the model has NO `_barrel`, the model itself is what aims, so
        `_update` overwrites its rotation every frame and the authored angle
        does not survive. That is correct rather than a gap — a turret that
        tracks cannot also hold a fixed bearing — but it is worth knowing before
        you conclude `ry` is ignored here.
        */
        transform: {
          x: attrs.x,
          y: attrs.y,
          z: attrs.z,
          rx: attrs.rx,
          ry: attrs.ry,
          rz: attrs.rz,
        },
        generation: () => this.loadGeneration,
        started: ++this.loadGeneration,
        label: 'b3d-turret',
        onLoaded: (node) => {
          this._barrel?.dispose()
          this._barrelMat?.dispose()
          this._barrelMat = undefined
          this.mesh?.dispose()
          this.mesh = node as unknown as BABYLON.Mesh
          const barrel = findBarrel(node)
          // No `_barrel` → the model itself is what aims.
          this._barrel = (barrel ?? node) as unknown as BABYLON.Mesh
          owner.register({ meshes: node.getChildMeshes() })
        },
      })
    }

    this._tick = scene.onBeforeRenderObservable.add(() => {
      const dt = sceneDelta(scene)
      if (this._cooldown > 0) this._cooldown -= dt
      this._update(dt)
    })
  }

  /** Track a mesh: the turret leads and fires on it while it's in range. */
  track(mesh: BABYLON.AbstractMesh): void {
    // A new target has no history: the last one's would be a leap between them.
    if (mesh !== this._target) this._track = null
    this._target = mesh
  }

  /** Stop tracking (barrel holds its last heading, goes idle). */
  clearTarget(): void {
    this._target = undefined
    this._track = null
  }

  /** World-space muzzle point (barrel tip). */
  muzzle(): BABYLON.Vector3 {
    const base = this.mesh?.absolutePosition ?? BABYLON.Vector3.Zero()
    return new BABYLON.Vector3(
      base.x + this._aim.x * 0.6,
      base.y + 0.55 + this._aim.y * 0.6,
      base.z + this._aim.z * 0.6
    )
  }

  private _update(dt: number): void {
    if (this.mesh == null || this._barrel == null) return
    let solution: Vec3 | null = null
    let inRange = false

    if (this._target != null && !this._target.isDisposed()) {
      const p = this._target.absolutePosition
      const tPos: Vec3 = { x: p.x, y: p.y, z: p.z }
      // How it is moving, steadied: one frame's step swings with the frame rate.
      this._track = followTarget(this._track, tPos, dt)
      const tVel = this._track.velocity

      const base = this.mesh.absolutePosition
      const mount: Vec3 = { x: base.x, y: base.y + 0.55, z: base.z }
      inRange = this._dist(tPos, mount) <= this.range

      solution = turretAim({
        mount,
        target: tPos,
        velocity: tVel,
        speed: this.muzzleSpeed,
        gravity: this.gravity,
        drag: this.drag,
        mass: this.mass,
        smart: this.smart,
      })
      // Slew the aim toward the solution within the traverse budget.
      this._aim = gNormalize(
        steerToward(this._aim, solution, this.traverseRate, dt)
      )
    }

    // Orient the barrel to the current aim (world == local; base has no rotation).
    this._barrel.rotationQuaternion = BABYLON.Quaternion.FromLookDirectionLH(
      new BABYLON.Vector3(this._aim.x, this._aim.y, this._aim.z),
      BABYLON.Vector3.Up()
    )

    // Can we bear? aim within tolerance of the solution AND target in range.
    let armed = false
    if (solution != null && inRange) {
      const cos = Math.max(
        -1,
        Math.min(
          1,
          this._aim.x * solution.x +
            this._aim.y * solution.y +
            this._aim.z * solution.z
        )
      )
      const offDeg = Math.acos(cos) * RAD_TO_DEG
      armed = offDeg <= this.aimTolerance
    }
    if (armed !== this._armed) {
      this._armed = armed
      if (this._barrelMat != null)
        this._barrelMat.diffuseColor = BABYLON.Color3.FromHexString(
          armed ? this.armedColor : this.idleColor
        )
    }

    if (armed && this._cooldown <= 0) this._fire()
  }

  private _fire(): void {
    if (this.owner == null) return
    this._cooldown = this.fireRate > 0 ? 1 / this.fireRate : 0
    spawnProjectile(this.owner, {
      origin: this.muzzle(),
      velocity: new BABYLON.Vector3(
        this._aim.x,
        this._aim.y,
        this._aim.z
      ).scale(this.muzzleSpeed),
      warhead: this.warheadSpec,
      params: this.ballisticParams,
      color: '#ffcc33',
      useLos: !isOff(this.los),
    })
  }

  private _dist(a: Vec3, b: Vec3): number {
    const dx = a.x - b.x
    const dy = a.y - b.y
    const dz = a.z - b.z
    return Math.sqrt(dx * dx + dy * dy + dz * dz)
  }

  sceneDispose(): void {
    // Stop a library load that would otherwise land on a disposed turret.
    this._stopLoad?.()
    this._stopLoad = null
    if (this._tick != null) {
      this.owner?.scene.onBeforeRenderObservable.remove(this._tick)
      this._tick = undefined
    }
    this._barrel?.dispose()
    this._barrel = undefined
    this._barrelMat = undefined
    super.sceneDispose()
  }
}

export const b3dTurret = B3dTurret.elementCreator() as (
  ...args: unknown[]
) => B3dTurret
