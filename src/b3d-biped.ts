/*#
# b3d-biped

Animated humanoid character controller. Loads a GLB model with skeletal animations
and drives it via `ControlInput`.

## Demo

```js
import { b3d, b3dBiped, b3dLight, b3dSkybox, b3dGround, label3d, select3d, slider3d } from 'tosijs-3d'
import { orbitCam } from 'tosijs-3d/demo-utils'
import { elements, tosi } from 'tosijs'

const animations = [
  'idle', 'walk', 'run', 'sneak', 'climb', 'walkBackwards',
  'jump', 'running-jump', 'salute', 'wave',
  'tread-water', 'swim', 'talk', 'look', 'dance', 'pickup', 'pilot',
]

const { bipedDemo } = tosi({
  bipedDemo: {
    animation: 'run',
    speed: 0.25,
  }
})

const biped = b3dBiped({
  url: '/omnidude.glb',
  animation: bipedDemo.animation,
  animationSpeed: bipedDemo.speed,
})

preview.append(
  b3d(
    {
      panelTitle: 'Biped',
      scenePanel: () => [
        select3d({ label: 'animation', value: bipedDemo.animation, options: animations }),
        slider3d({ label: 'speed', value: bipedDemo.speed, min: 0, max: 2, step: 0.1 }),
      ],
      sceneCreated(el, BABYLON) {
        const camera = orbitCam(el, {
          alphaDeg: -90, betaDeg: 51.4, radius: 2, target: [0, 0.5, 0],
        })
        camera.lowerRadiusLimit = 1.5
        camera.upperRadiusLimit = 10
      },
    },
    b3dLight({ y: 1, intensity: 0.7 }),
    b3dSkybox({ timeOfDay: 10 }),
    b3dGround({ width: 10, height: 10 }),
    biped,
  ),
)
```
```css
tosi-b3d { width: 100%; height: 100%; }
```

## Demo — aiming and shooting

```js
import { assetUrl, b3d, b3dBiped, b3dLauncher, b3dDestroyable, b3dLight, b3dSun, b3dSkybox, b3dGround, inputFocus, sceneDelta, label3d, slider3d, ualAnimationStates } from 'tosijs-3d'
import { tosi } from 'tosijs'

const demo = tosi({ shootDemo: { free: 45, rate: 6 } })
const s = demo.shootDemo

// Nested, so `x`/`y`/`z` are where it rides ON HIM. NEGATIVE x is his right:
// facing -Z with +Y up, a character's right hand is at -X, and the positive
// value hung it off his left shoulder.
const gun = b3dLauncher({
  x: -0.28, y: 1.15, z: 0.5,
  muzzleSpeed: 45, fireRate: 6, gravity: -2, projRadius: 0.08,
  ammo: 999, reloadRate: 40, damage: 25, projColor: '#ffdd66',
})

// Assigned as a statement, not inline in the scene — the shape the rest of
// these demos use, and one the doc transpiler is known to be happy with.
// The UAL rig, because aiming is the demo: at 1.83m the gun sits at 1.25 where
// it was placed, and `aimFreeYaw` is a real shoulder angle rather than an angle
// on a figure half the intended size.
const hero = b3dBiped(
  {
    url: assetUrl('quaternius/UAL1_core.glb', 5),
    animationStates: ualAnimationStates(),
    player: true, cameraType: 'follow', aiming: 'on', aimFreeYaw: 45,
  },
  gun
)

const cans = []
for (let i = 0; i < 7; i++) {
  cans.push(b3dDestroyable({
    x: -4.5 + i * 1.5, y: 1.6, z: -9,
    size: 0.45, color: '#cc5533',
  }))
}

preview.append(
  b3d(
    {
      style: 'width:100%;height:100%',
      gamepad: 'left_stick,right_stick,B,Y', // Y toggles first person
      panelTitle: 'Aim & shoot',
      scenePanel: () => [
        slider3d({
          label: 'free twist', value: s.free, min: 0, max: 90, step: 5, showValue: 'always',
          handleChange: (v) => { s.free = Math.round(v); hero.aimFreeYaw = Math.round(v) },
        }),
        slider3d({
          label: 'fire rate', value: s.rate, min: 1, max: 12, step: 1, showValue: 'always',
          handleChange: (v) => { gun.fireRate = Math.round(v) },
        }),
      ],
      sceneCreated(el, BABYLON) {
        // No camera of our own: a `player` biped brings a follow camera, and a
        // second one is not merely redundant — an extra active camera makes
        // every scene observer run again, which is the 2x-time bug in person.

        // Two markers, because the claim is that facing and aim are DIFFERENT.
        const bar = (name, color) => {
          const m = BABYLON.MeshBuilder.CreateBox(name, { width: 0.09, height: 0.09, depth: 2.4 }, el.scene)
          const mat = new BABYLON.StandardMaterial(name + '-m', el.scene)
          mat.diffuseColor = BABYLON.Color3.FromHexString(color)
          mat.emissiveColor = BABYLON.Color3.FromHexString(color).scale(0.4)
          m.material = mat
          m.isPickable = false
          return m
        }
        const facingBar = bar('facing', '#ffffff')
        const aimBar = bar('aim', '#ff9944')

        el.scene.onBeforeRenderObservable.add(() => {
          sceneDelta(el.scene)
          if (!hero || !hero.entries || !hero.entries.rootNodes[0]) return
          const root = hero.entries.rootNodes[0]
          const p = root.absolutePosition
          const f = root.forward
          facingBar.position.set(p.x + f.x * 1.4, 1.0, p.z + f.z * 1.4)
          facingBar.rotation.set(0, Math.atan2(f.x, f.z), 0)
          const d = hero.aimDirection
          const o = hero.aimOrigin
          aimBar.position.set(o.x + d.x * 1.2, o.y + d.y * 1.2, o.z + d.z * 1.2)
          aimBar.rotation.set(Math.asin(-d.y), Math.atan2(d.x, d.z), 0)
        })
      },
    },
    b3dSkybox({ timeOfDay: 10 }),
    b3dSun({ shadowMaxZ: 60, activeDistance: 40 }),
    b3dLight({ intensity: 0.5, groundColor: '#4b5348' }),
    b3dGround({ meshName: 'ground_nocast', width: 40, height: 40, color: '#7f8a6c', texture: 'noise', textureTiles: 6 }),
    ...cans,
    inputFocus(hero)
  )
)
```
```css
.preview { height: 100%; }
```

**WASD** to move, **mouse / right stick** to aim, **F, the trigger or A** to shoot
the cans off the wall. The white marker is where he is FACING; the orange one is
where he is AIMING, and they are different things — which is the whole point of
`aiming="on"`.

In a headset the hand holding the weapon aims it (`xrAim`): the shot lands where
your hand points, drop allowed for, and in first person the gun is in your hand.
A bow is in the left hand, so the left aims it and the right trigger looses the
arrow. The beam stays on the hand that aims; the other has it while it points at
a panel.
The body turns to follow, but your view turns only with the stick, and walking
goes where you look.

Watch the feet. Standing, the shoulders hold a twist of up to `aimFreeYaw` and
the legs stay planted, because that is a pose a person holds. Start walking and
the band narrows, so the body comes round to the aim — which also means walking
forward walks where you are looking, the strafing-shooter feel, out of one
number rather than a movement mode.

The launcher is simply NESTED. It fires along the character's aim rather than
along its own mesh, because a gun parented to a hand inherits whatever the
animation is doing with that hand.


## Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `url` | `''` | GLB model URL |
| `character` | `''` | A character file's URL (the [character builder](/character-builder/)'s **export JSON**), in place of `url`: the character is made from it ([character](/character/)) and UAL's clips are retargeted onto it, so use `ualAnimationStates()`. A mesh body comes from where the file says (its URL, or the mesh itself when it was opened from disk); a file that says neither falls back to MakeHuman's. Set `characterDoc` (the parsed file) instead to skip the fetch |
| `animations` | UAL1 | Where a `character`'s clips come from: a GLB whose clips have UAL's names and skeleton |
| `skin` | `''` | Optional albedo texture URL applied to the `skin` material (reskin) |
| `scale` | `1` | Uniform scale applied to the loaded model |
| `animation` | `''` | Current animation state name |
| `animationSpeed` | `1` | Playback speed multiplier (0–2) |
| `blendSeconds` | `0.25` | Seconds each animation change eases over (walk to run, crouching, the gun coming up). `0` cuts |
| `player` | `false` | Whether this biped receives input |
| `cameraType` | `'none'` | `'follow'`, `'xr'`, or `'none'` |
| `turnSpeed` | `180` | Degrees per second |
| `forwardSpeed` | `1.3` | Walking speed, metres per second at full stick: about the pace people walk at, so the walk's steps play at a natural rate |
| `runSpeed` | `7` | Top speed, metres per second (the sprint at full stick); the jog runs between it and `forwardSpeed`, each clip played at the speed the body moves |
| `backwardSpeed` | `1` | Walking backwards, metres per second at full stick (times `sneakSpeed` while sneaking) |
| `cameraHeightOffset` | `2` | Camera height above target |
| `cameraTargetHeight` | `1.4` | Height of the point the camera looks at |
| `cameraMinFollowDistance` | `4` | Closest follow distance |
| `cameraMaxFollowDistance` | `10` | Furthest follow distance |
| `cameraMinHeight` | `0.5` | Lowest the follow camera goes above the feet, metres (looking up lowers the camera; this keeps it above ground) |
| `initialState` | `'idle'` | Animation state at load |
| `groundY` | `-1000` | Void-catch backstop: the biped never falls below this Y. Set it deep; at walking level it acts as an invisible floor |
| `eyeHeight` | `1.6` | First-person eye height when the rig has no head bone |
| `eyeForward` | `0.13` | How far in front of the head bone the first-person eye sits, metres |
| `lookRate` | `120` | Degrees per second the right stick swings the view |
| `maxLookPitch` | `70` | How far up or down the look goes, degrees |
| `aimCurve` | `2` | While aiming, the sticks' response curve: 1 is linear, 2 turns at a quarter of the rate at half deflection (a nudge fine-tunes, full deflection is unchanged) |
| `aimAssist` | `0.5` | While aiming, how much the aim slows as it crosses something that can be hurt (another biped with `health`, a `<tosi-b3d-destroyable>`): 0 is off, 1 stops it. Above 0 the aim also STICKS: sweep near a target with the stick below `aimBreakout` and it locks on, following the target as it or you move ([aim-assist](/aim-assist/)) |
| `aimBreakout` | `0.7` | While locked onto a target, a stick pushed less than this slides the aim slowly across it (onto the head, say) and one pushed past it lets go and swings freely. 0 never locks |
| `xrAim` | `'hand'` | In a headset, what aims a raised gun or bow: the `'hand'` holding it (the shot goes where your hand points, the body turns to follow, and your view turns only with the stick), or the right `'stick'`. With no tracked hand, the stick |
| `invertLookY` | `'off'` | `'on'` inverts the right stick's vertical (pushing up looks down, the aircraft mapping) |
| `aiming` | `'off'` | `'on'` gives the character an aim separate from its facing (see [aim](/aim/)). Nesting a weapon turns it on |
| `aimFreeYaw` | `0` | Twist the shoulders hold before the body turns, degrees. `0` keeps aim and body together |
| `aimMaxYaw` | `90` | The spine's limit, degrees. Past it the body is dragged round |
| `jumpSpeed` | `4.5` | Upward speed at take-off, m/s |
| `sneakSpeed` | `0.4` | Fraction of walking speed while sneaking |
| `pace` | `'walk'` | What pushing forward does: `'walk'`, `'jog'` or `'run'`. The starting pace: clicking the left stick (C on a keyboard) cycles it (`currentPace` reads it); the right trigger still sprints over it |
| `strafing` | `'off'` | `'on'` sidesteps with the left stick; `'off'` turns with it |
| `strafeSpeed` | `0.75` | Sidestep speed as a fraction of walking |
| `climbReach` | `2.2` | Highest ledge the character can pull itself onto, metres (see Mantling, below) |
| `hardLanding` | `0` (auto) | Metres of drop past which a landing is hard: the `hardLand` clip (UAL's `Roll`), standing still while it plays. Auto is 1.5 body heights. The drop is from the top of the flight, so a jump on flat ground is never hard ([fall](/fall/)) |
| `lethalFall` | `0` (off) | Metres of drop that kill on landing: the `death` clip (`Death01`) where you land, then a bubbling `crash` event (`detail: { cause: 'fall', drop }`) that `<tosi-b3d-death>` answers without exploding you. Off by default, since a death needs an exit. Water breaks a fall |
| `health` | `0` (can't be hurt) | Hit points. Above 0 the biped is a target like any destroyable: a hit plays a hit clip (`hitChest` / `hitStomach` / `hitHead` in turn, `hitKnockback` for a blast) and holds it still for the clip; at 0 it plays `death` where it stands and dispatches a bubbling `destroyed`, which `<tosi-b3d-death>` answers. `hp` reads what is left, `damage(amount, cause)` hurts it, `heal(amount)` mends it, `aimTarget` is a chest-height node for turrets and AI to track |
| `hitScale` | head 2.5, trunk 1, limb 0.5 | (a property) What a hit does by where it lands. A round that says where it struck (a launcher with `direct-hit="on"`) is placed by `hitRegion(point)`: the head round the head bone, the trunk near the hips-to-neck axis, a limb anywhere else; a crouch moves them with the body. The head plays `hitHead`, the trunk `hitChest` and `hitStomach` in turn, a limb `hitShoulderL`/`R` by side. `hurt` events carry the `region` |
| `meleeDamage` | `25` | What a sword stroke does to each destroyable it reaches (with a melee weapon held and gunplay off, the right trigger swings) |
| `meleeReach` | `1.8` | Metres a stroke reaches |
| `meleeArc` | `120` | Degrees a stroke sweeps, centred on the way you face |
| `springs` | `'on'` | Run the spring chains a GLB carries (hair, a tail, rags), as the rig tool or `riggedBodyGlb` wrote them; `'off'` leaves them still |
| `strokeRules` | restart before 0.1, queue from 0.8, chain from 0.9, hit at 0.4 | (a property) Where in a stroke a press restarts it, queues a follow-up or chains at once, and when the blow lands ([melee stroke](/melee-stroke/)); a held trigger chains at the chain mark |
| `healthRegen` | `0` | Hit points regained per second, from `healthRegenDelay` (5) seconds after the last hit |
| `wadeDepth` | `0.45` | Water depth, as a fraction of standing height, where wading becomes swimming |
| `buoyancy` | `0` | How high the figure rides in the water, metres. `0` puts the waterline at the head |

## Animations

The biped automatically transitions between animation states based on input:
`idle`, `walk`, `run`, `walkBackwards`, `sneak`, `jump`, `swim`, `dance`, `pilot`, etc.
Near full speed it plays `sprint` if the rig has it (UAL's `Sprint_Loop`, which
`ualAnimationStates()` maps), and `run` (a jog) below that. Backwards it plays
`walkBackwards`, or `sneakBackwards` while sneaking where the rig has it.

A state that says how much ground its clip covers (`metresPerSecond`) plays at
the speed the body moves, so a planted foot stays planted; one with a
`fallback` plays that state's clip on a rig without its own.

Animation names in the GLB must match these names.

## Usage

`inputFocus` wires keyboard, mouse, gamepads and XR controllers to the `player`
biped.

```javascript
import { b3d, b3dBiped, inputFocus } from 'tosijs-3d'

document.body.append(
  b3d({},
    inputFocus(
      b3dBiped({
        url: '/character.glb',
        player: true,
        cameraType: 'follow',
        initialState: 'idle',
      })
    )
  )
)
```

## Movement model

The biped's movement rests on four small pure models (no Babylon, unit tested).
This is what each one does for you.

### Swimming

Water is not slow air. A body is a little less dense than water, so it is pushed
up in proportion to how much of it is under, and it comes to rest where that
push balances its weight. Everything you see follows from that one rule:

- Drop in from a height and you plunge, slow hard, and bob back up.
- At rest your head is out of the water, because the balance point is part-way
  under. Nothing aims at a head height.
- Wade in from a beach and nothing happens until the water is deep enough to
  lift you.

Below `wadeDepth` you wade, feet on the bottom. You start swimming a little
deeper (1.3 × `wadeDepth`) and stop at `wadeDepth` itself, so the boundary does
not flicker. Sinking is quadratic-drag limited at about 1.5 m/s, an order slower
than a fall through air. `buoyancy` shifts where the figure rides, in metres,
for a heavy pack or a different body.

While swimming the body pitches toward where you are looking, and because the
biped swims along its own forward vector the stroke follows: no separate
vertical control, and no way for aim and motion to disagree. In a headset the
aim is your head. Flat, the right stick moves it. You cannot swim up out of the
water.

### Mantling

A ledge too high to step onto and low enough to reach is climbed. The rule is
about height, not about what you were doing, so the same verb climbs out of a
pond and onto a crate or a low wall:

| height             | what happens                             |
| ------------------ | ---------------------------------------- |
| below 0.5 m        | you walk up it (the step offset)         |
| 0.5 m … `climbReach` | **mantle**                             |
| above `climbReach` | a wall; you stop                         |

The body travels in an arc, up first and then in, so it clears the lip. The
clip (`ClimbUp_1m`, `ClimbUp_2m` in the UAL set) is picked by measuring the
ledge, and the path is timed as fractions of the clip so it follows the
animation set.

### The chase camera

The follow camera moves when it is somewhere it should not be. A wall between
you and the camera pulls it in **that frame**, because easing in means looking
through geometry. It eases back out, so a pillar or doorway at the edge of the
ray does not make it pump in and out while you stand still.

The same rule keeps it out of the band at the water's surface, where half the
frame would need to be underwater. It goes to whichever side the character is
on: under when you swim under, above otherwise.
*/
/*{ "parent": "characters-and-vehicles", "order": 10 }*/

import * as BABYLON from '@babylonjs/core'
import {
  XRStuff,
  collidable,
  freshWorldMatrix,
  isOff,
  markUiMesh,
  pressWithEitherHand,
  refuseOwnAncestor,
  sceneDelta,
} from './b3d-utils.js'
import {
  CLIMB_PHASE,
  canMantle,
  mantleClip,
  mantlePath,
  defaultMantleLimits,
  type LedgeReading,
} from './mantle.js'
import {
  buoyantStep,
  diveBuoyancy,
  submergedFraction,
  isSwimming,
  swimBuoyancy,
} from './buoyancy.js'
import {
  aimFromLook,
  clampAim,
  easeAim,
  aimTarget,
  surfaceAimLimit,
} from './swim-aim.js'
import { iceSide, type IceSide } from './water-shore.js'
import { fitChase, type Band, type ChaseFit } from './camera-fit.js'
import {
  DEFAULT_AIM_LIMITS,
  aimDirection as aimToDirection,
  aimPoseWeights,
  aimToward,
  bodyCatchUp,
  relaxAim,
  stepAim,
  viewMove,
  wrapDeg,
  type Aim,
  type AimLimits,
} from './aim.js'
import { aimSpine, reachLimb, setWorldRotation, turnAbout } from './aim-ik.js'
import { holdClassOf } from './hold-grip.js'
import { findSuffixed } from './model-transform.js'
import type { B3d } from './tosi-b3d.js'
import { xrControllers } from './gamepad.js'
import { xrPointerOptions } from './frame-panel.js'
import type { GameController } from './game-controller.js'
import { B3dControllable } from './b3d-controllable.js'
import type { ControlInput } from './control-input.js'
import { CompositeInputProvider } from './control-input.js'
import {
  bipedMapping,
  bipedMappingDescriptor,
  type InputMapping,
  type VirtualGamepad,
} from './virtual-gamepad.js'
import { layerOnUpperBody, type LayeredAnimation } from './animation-layers.js'
import {
  ballisticAim,
  predictPath,
  type BallisticParams,
  type Vec3,
} from './ballistics.js'
import {
  aimFriction,
  NO_LOCK,
  stickCurve,
  stickyAim,
  type AimLock,
  type AimTarget,
  type AngularTarget,
} from './aim-assist.js'
import { XRInputProvider } from './xr-input-provider.js'
import {
  clipRate,
  forwardGait,
  nextPace,
  paceShare,
  type Pace,
} from './gait.js'
import {
  headingDeg,
  type DriverPose,
  type WalkProfile,
} from './agent-driver.js'
import type { RumbleName } from './rumble.js'
import { realNow } from './clock.js'
import { FALL_START_DROP, fallRules, landingOutcome } from './fall.js'
import {
  DestroyableBehavior,
  liveDestroyables,
} from './destroyable-behavior.js'
import {
  STROKE_RULES,
  idleStroke,
  meleeTargets,
  strokeStep,
  type StrokeRules,
  type StrokeState,
} from './melee-stroke.js'
import type { Cause } from './destroyable.js'

/** Where a hit lands on a body. */
export type HitRegion = 'head' | 'trunk' | 'limb'

const DEG_TO_RAD = Math.PI / 180

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export type AnimStateSpec = {
  animation: string
  name?: string
  loop?: boolean
  additive?: boolean
  backwards?: boolean
  /** Ground the clip covers at normal speed: it then plays at the speed the body moves. */
  metresPerSecond?: number
  /** Played instead on a rig without `animation` (the same state, another clip). */
  fallback?: AnimStateSpec
}

export class AnimState {
  animation: string
  name: string
  loop: boolean
  additive: boolean
  backwards: boolean
  metresPerSecond?: number
  fallback?: AnimState

  constructor(spec: AnimStateSpec) {
    this.animation = spec.animation
    this.name = spec.name || spec.animation
    this.loop = spec.loop ?? false
    this.additive = spec.additive ?? false
    this.backwards = spec.backwards ?? false
    this.metresPerSecond = spec.metresPerSecond
    if (spec.fallback != null) {
      this.fallback = new AnimState({ ...spec.fallback, name: this.name })
    }
  }

  static buildList(...specs: AnimStateSpec[]): AnimState[] {
    return specs.map((spec) => new AnimState(spec))
  }
}

/** The clips a weapon's gunplay states play: a stance, three aim poses, a shot, a reload. */
export interface AimClips {
  aimIdle: string
  aimUp: string
  aimLevel: string
  aimDown: string
  shoot: string
  reload: string
}

/**
 * UAL's gunplay sets, by the weapon they are for. The bow has no stance of
 * its own, so standing it holds the level aim; its reload notches an arrow.
 * `B3dBiped.setAimClips` switches between them.
 */
export const AIM_CLIPS: Record<'pistol' | 'bow', AimClips> = {
  pistol: {
    aimIdle: 'Pistol_Idle_Loop',
    aimUp: 'Pistol_Aim_Up',
    aimLevel: 'Pistol_Aim_Neutral',
    aimDown: 'Pistol_Aim_Down',
    shoot: 'Pistol_Shoot',
    reload: 'Pistol_Reload',
  },
  bow: {
    aimIdle: 'Bow_Aim_Neutral',
    aimUp: 'Bow_Aim_Up',
    aimLevel: 'Bow_Aim_Neutral',
    aimDown: 'Bow_Aim_Down',
    shoot: 'Bow_Shoot',
    reload: 'Bow_Notch',
  },
}

/**
 * **Animation states for a Quaternius UAL rig** (the Universal Animation
 * Library, on `cdn.tosijs.net/quaternius/`).
 *
 * The biped drives states by NAME — `walk`, `run`, `sneak` — and a rig supplies
 * whatever its animator called them. This is the translation for UAL, so
 * adopting that library is one line:
 *
 * ```js
 * b3dBiped({
 *   url: assetUrl('quaternius/UAL1_core.glb', 5),
 *   animationStates: ualAnimationStates(),
 * })
 * ```
 *
 * Two things it buys beyond names. Walking backwards is UAL's own backward
 * walk (`Walk_Bwd_Loop`; the walk played in reverse where the file lacks it)
 * and sneaking backwards its backward crouch; every gait (walk, jog, sprint,
 * crouch) plays at the speed you move, so the feet stay planted; and `sneak`
 * gets a crouch that holds at rest.
 *
 * Pass `extra` to add or override entries; a later entry with the same `name`
 * wins, so a project can retarget one state without restating the rest.
 */
/** The states a melee swing may take over: on the ground, not in the air or water. */
const MELEE_GROUND = new Set([
  'idle',
  'walk',
  'run',
  'sprint',
  'walkBackwards',
  'sneakBackwards',
  'strafeLeft',
  'strafeRight',
  'sneak',
  'sneakIdle',
  'sneakLeft',
  'sneakRight',
])

export function ualAnimationStates(extra: AnimStateSpec[] = []): AnimState[] {
  const base: AnimStateSpec[] = [
    { name: 'idle', animation: 'Idle_Loop', loop: true },
    { name: 'walk', animation: 'Walk_Loop', loop: true, metresPerSecond: 0.97 },
    {
      name: 'run',
      animation: 'Jog_Fwd_Loop',
      loop: true,
      metresPerSecond: 5.36,
    },
    {
      name: 'sprint',
      animation: 'Sprint_Loop',
      loop: true,
      metresPerSecond: 8.25,
    },
    // Ground covered, from UAL's root-motion files: a clip plays at the
    // speed the body moves (a backward JOG at walking speed slid the feet).
    {
      name: 'walkBackwards',
      animation: 'Walk_Bwd_Loop',
      loop: true,
      metresPerSecond: 1.05,
      fallback: {
        animation: 'Walk_Loop',
        backwards: true,
        loop: true,
        metresPerSecond: 0.97,
      },
    },
    {
      name: 'sneakBackwards',
      animation: 'Crouch_Bwd_Loop',
      loop: true,
      metresPerSecond: 0.75,
    },
    { name: 'strafeLeft', animation: 'Jog_Left_Loop', loop: true },
    { name: 'strafeRight', animation: 'Jog_Right_Loop', loop: true },
    {
      name: 'sneak',
      animation: 'Crouch_Fwd_Loop',
      loop: true,
      metresPerSecond: 0.75,
    },
    { name: 'sneakIdle', animation: 'Crouch_Idle_Loop', loop: true },
    { name: 'sneakLeft', animation: 'Crouch_Left_Loop', loop: true },
    { name: 'sneakRight', animation: 'Crouch_Right_Loop', loop: true },
    // No `sneakEnter` / `sneakExit`: UAL's `Crouch_Enter` / `Crouch_Exit` are
    // slower than the blend between the loops, which reads better. Add them to
    // your states to have a crouch at rest play them.
    // One clip per phase, which is why the jump can be done properly here:
    // `jump` is the wind-up, and the loop and landing are addressable.
    { name: 'jump', animation: 'Jump_Start', loop: false },
    { name: 'jumpLoop', animation: 'Jump_Loop', loop: true },
    { name: 'jumpLand', animation: 'Jump_Land', loop: false },
    // A landing from high up (`hardLanding`), and a fall that kills (`lethalFall`).
    { name: 'hardLand', animation: 'Roll', loop: false },
    { name: 'death', animation: 'Death01', loop: false },
    // Taking hits (`health`): three that take turns, and a blast's knockback.
    { name: 'hitChest', animation: 'Hit_Chest', loop: false },
    { name: 'hitStomach', animation: 'Hit_Stomach', loop: false },
    { name: 'hitHead', animation: 'Hit_Head', loop: false },
    { name: 'hitKnockback', animation: 'Hit_Knockback', loop: false },
    { name: 'hitShoulderL', animation: 'Hit_Shoulder_L', loop: false },
    { name: 'hitShoulderR', animation: 'Hit_Shoulder_R', loop: false },
    /*
    CLIMB clips are named for the HEIGHT they cover, not for the state that
    preceded them — which is why `mantle.mantleClip` picks one by measuring the
    ledge rather than by asking what the character was doing. A rig carrying
    only `ClimbLedge` still works; one carrying none falls back to the jump and
    the climb still happens, just plainly.

    Split across both megafiles: `ClimbLedge` is UAL1, `ClimbUp_1m`/`_2m` are
    UAL2. Listing all three is harmless — `setAnimationState` skips states whose
    clip the loaded GLB does not contain — so a rig gains the better ones simply
    by shipping them.
    */
    { name: 'ClimbLedge', animation: 'ClimbLedge', loop: false },
    { name: 'ClimbUp_1m', animation: 'ClimbUp_1m', loop: false },
    { name: 'ClimbUp_2m', animation: 'ClimbUp_2m', loop: false },
    { name: 'running-jump', animation: 'Jump_Loop', loop: false },
    { name: 'swim', animation: 'Swim_Fwd_Loop', loop: true },
    { name: 'tread-water', animation: 'Swim_Idle_Loop', loop: true },
    { name: 'dance', animation: 'Dance_Loop', loop: true },
    { name: 'pilot', animation: 'Driving_Loop', loop: true },
    { name: 'pickup', animation: 'Interact', loop: false },
    // Reaching down to the floor (a `<tosi-b3d-pickup>` lying low).
    { name: 'pickupLow', animation: 'PickUp_Kneeling', loop: false },
    // Kneeling to lift a lid (a `<tosi-b3d-chest>`).
    { name: 'chestOpen', animation: 'Chest_Open', loop: false },
    { name: 'look', animation: 'Idle_Loop', loop: true },
    // CONVERSATION (`<tosi-b3d-conversation>`): talking while a line plays,
    // and gestures a line can ask for by name.
    { name: 'talk', animation: 'Idle_Talking_Loop', loop: true },
    { name: 'yes', animation: 'Yes', loop: false },
    { name: 'no', animation: 'Idle_No_Loop', loop: false },
    { name: 'give', animation: 'Counter_Give', loop: false },
    { name: 'show', animation: 'Counter_Show', loop: false },
    { name: 'surprise', animation: 'Surprise', loop: false },
    { name: 'foldArms', animation: 'Idle_FoldArms_Loop', loop: true },
    /*
    THE GUNPLAY SET, and the three aim poses are not arbitrary — they are
    exactly the shape [[aim]]'s `aimPoseWeights` was written against: up, level,
    down, blended by pitch. That function has been exported and tested and had
    no caller since it was written; these are what it was waiting for.

    Named for the ROLE, not the weapon, so a rifle or bow set drops in by
    overriding four entries rather than by teaching the biped a second
    vocabulary. UAL2 ships `Bow_Aim_Up/Neutral/Down` + `Bow_Shoot` in precisely
    this shape.

    A rig without them degrades rather than breaks: `setAnimationState` skips a
    state whose clip the loaded GLB does not carry, so a character simply aims
    with his locomotion pose, which is what every character did until now.

    `UAL1_core.glb` on the CDN carries all six as of 2026-09-13 — they cost
    1.28 MB of its 6.28, the biggest single line in that subset, which is worth
    knowing before anyone trims it.
    */
    { name: 'aimIdle', animation: AIM_CLIPS.pistol.aimIdle, loop: true },
    { name: 'aimUp', animation: AIM_CLIPS.pistol.aimUp, loop: true },
    { name: 'aimLevel', animation: AIM_CLIPS.pistol.aimLevel, loop: true },
    { name: 'aimDown', animation: AIM_CLIPS.pistol.aimDown, loop: true },
    { name: 'shoot', animation: AIM_CLIPS.pistol.shoot, loop: false },
    { name: 'reload', animation: AIM_CLIPS.pistol.reload, loop: false },
    // MELEE, with a weapon held but not raised (see `holdingWeapon`): standing
    // still on guard, and one swing per pull of the trigger.
    { name: 'meleeIdle', animation: 'Sword_Idle', loop: true },
    { name: 'meleeAttack', animation: 'Sword_Attack', loop: false },
  ]
  const byName = new Map<string, AnimStateSpec>()
  for (const spec of [...base, ...extra]) {
    byName.set(spec.name ?? spec.animation, spec)
  }
  return AnimState.buildList(...byName.values())
}

/**
 * How far above the feet the collision body starts — everything below this is
 * walked over rather than collided with. Unity calls it Step Offset.
 */
/** Ratio-to-weight for a body with no swim pose to read a waterline from. */
const DEFAULT_BUOYANCY = 1.15

const STEP_OFFSET = 0.35
/** How high a lip the biped walks straight over instead of being stopped by. */
/** Half-height of the collision capsule standing, and crouched. */
const STAND_HALF = 0.75
const CROUCH_HALF = 0.45
const STEP_UP = 0.5
/** How far the ground may drop before it becomes a FALL rather than a step. */
const STEP_DOWN = 0.6
const ICE_GROUP = ['ice'] as const
/**
 * Vertical kick while swimming, m/s². Enough to beat buoyancy comfortably
 * (which is ~1.5 m/s² of upward push at full submersion) without feeling like a
 * jetpack.
 */
const SWIM_THRUST = 6
// How far above the head bone the water sits, metres: treading (water at the
// jaw, the head out) and stroking (over the back, the head breaking).
const TREAD_SINK = 0.1
const SWIM_SINK = 0.12
/** Local +Z. Allocated once — this is read every frame while swimming. */
const LOCAL_FORWARD = new BABYLON.Vector3(0, 0, 1)
/** Scratch for the yaw read-back; never allocate inside the per-frame loop. */
const _fwdScratch = new BABYLON.Vector3()
/** Scratch for the derived right axis, same reason. */
const _rightScratch = new BABYLON.Vector3()

/*
MakeHuman's pack and the hair library, once per scene however many
characters it has.
*/
const characterAssets = new WeakMap<BABYLON.Scene, Promise<any>>()
function sharedAssets(
  scene: BABYLON.Scene,
  load: () => Promise<any>
): Promise<any> {
  let p = characterAssets.get(scene)
  if (p == null) {
    p = load()
    characterAssets.set(scene, p)
  }
  return p
}

export class B3dBiped extends B3dControllable {
  static preferredTagName = 'tosi-b3d-biped'
  // Attributes read directly as `this.x` (the rest go through `as any`).
  declare url: string
  declare player: boolean
  declare blendSeconds: number

  static initAttributes = {
    ...B3dControllable.initAttributes,
    url: '',
    // A character file's URL (the character builder's export): the character
    // is made from it, and UAL's clips (from `animations`) are retargeted onto it.
    character: '',
    // Where a character's clips come from: a GLB of UAL-named clips.
    animations: '',
    // Optional skin texture URL applied to the model's `skin` material. Kenney
    // characters ship textureless with one `skin` material + separate skin PNGs,
    // so reskinning is just swapping this albedo texture.
    skin: '',
    // Uniform scale applied to the loaded model. Handy when an asset imports at the
    // wrong size (Kenney FBX characters come in ~2x too big; 0.48 ≈ 1.8m) — though
    // baking scale into the conversion is preferred so every consumer gets it right.
    scale: 1,
    player: false,
    cameraType: 'none',
    animation: '',
    animationSpeed: 1,
    // Seconds every animation change eases over (see `_ease`).
    blendSeconds: 0.25,
    initialState: 'idle',
    turnSpeed: 180,
    forwardSpeed: 1.3,
    runSpeed: 7,
    backwardSpeed: 1,
    /*
    CAMERA FRAMING IS IN METRES, so it is scale-bound — and these were tuned
    against a 0.88 m rig. At human scale (1.8 m, see CLAUDE.md → "Scale") the
    old numbers put the camera at chest height two metres back, which frames
    the character's shoulders and not the world. Roughly doubled, which is the
    ratio between the rigs.

    Note `eyeHeight` below was ALREADY 1.6 — a human number on a half-height
    character. That mismatch is the tell that the defaults were written for a
    person and the rig drifted, which is the argument for standardising on 1.8 m
    rather than retuning everything down.
    */
    cameraHeightOffset: 2,
    cameraTargetHeight: 1.4,
    cameraMinFollowDistance: 4,
    cameraMaxFollowDistance: 10,
    // Void-catch backstop: a biped never falls below this Y. It's a last resort for
    // scenes with NO collidable ground at all (a GLB floor not named `_collide`), so
    // set it DEEP — not at walking level. At 0 it would act as an invisible floor,
    // pinning the biped above any sub-zero terrain and sealing water/pits. Real
    // collidable ground (terrain, seabed) grounds the biped normally above this.
    // Scenes that genuinely want a shallow floor can raise it.
    groundY: -1000,
    // Eye height for the first-person camera (the view button toggles between
    // third-person over-the-shoulder and this).
    eyeHeight: 1.6,
    /** Degrees per second the right stick swings the view. */
    lookRate: 120,
    /**
     * `'on'` gives the character an AIM that is separate from its facing.
     *
     * Off (the default), the right stick turns the body and the two are the
     * same thing — which is the right feel for a character who is simply
     * walking around, and is what every existing demo expects. On, the stick
     * moves the aim, the shoulders lead and the feet follow (see [[aim]]), and
     * `aimDirection` becomes the thing a weapon fires along.
     *
     * A mode rather than always-on because it is a real change of feel, not an
     * improvement: a twist that the body only partly follows is exactly wrong
     * for someone crossing a room and exactly right for someone holding a gun.
     *
     * **Nesting a weapon turns it on regardless**, which is the same statement
     * from the other end: a character holding a gun is aiming, and requiring
     * the attribute as well would let the two disagree.
     */
    aiming: 'off' as 'on' | 'off',
    /** Twist held with the feet planted, degrees. See [[aim]]'s two thresholds. */
    /*
    ZERO, so the aim and the body cannot disagree.

    It was 45 — the aim could sit forty-five degrees off the body before
    `bodyCatchUp` turned anything. Combined with a weapon bolted to the body,
    that gave THREE different directions at once, which is exactly how it was
    reported: "shots aren't going in the direction I'm facing, the character is
    facing, or the gun is facing." All three were true.

    Tonio's model is the fix: *"if you're not in first person view then aim is
    basically where you're pointing, possibly offset by the right stick."* The
    offset is the flourish, not the mechanism — so the body follows the aim
    immediately by default, and a project that wants a lazier torso can set this
    back up.
    */
    aimFreeYaw: 0,
    /** The spine's limit. Past this the body is dragged round. */
    aimMaxYaw: 90,
    /** How far up/down the look can go, degrees. */
    maxLookPitch: 70,
    /** While aiming: the sticks' response curve (1 linear, 2 fine near centre). */
    aimCurve: 2,
    /** While aiming: how much the aim slows on a target (0 off, 1 stops it). */
    aimAssist: 0.5,
    /** While aiming: stick deflection past which a locked aim lets go (0 = no locking). */
    aimBreakout: 0.7,
    /**
     * In a headset, what aims a raised gun or bow: the `'hand'` holding it, or
     * the right `'stick'` (as on a screen). Without a tracked hand, the stick.
     */
    xrAim: 'hand',
    /*
    NOT INVERTED, which is a changed default and the direct cause of a bug
    report: "when I fire it just fires into my feet".

    It used to default `'on'`, so pushing the stick up lowered the view — the
    AIRCRAFT convention, where you pull back to climb, and the right one for a
    thing you fly. A character is not a thing you fly. Aim follows the view, so
    inverted look means pushing up aims DOWN, and a player lining up a shot
    puts it in the dirt in front of them. Measured before the change: stick up
    gave pitch +70° and an aim direction of y = -0.94.

    The land/water consistency note below still stands — it is about the control
    not changing sense when you get your feet wet, which it still does not. That
    was never an argument for which sense it starts in.
    */
    /**
     * How far in FRONT of the head bone the first-person eye sits, in metres.
     *
     * Enough to put the face behind the near plane while walking, and no more:
     * every centimetre here is a centimetre your viewpoint leads your body by,
     * which is what makes a too-large value feel like floating.
     */
    eyeForward: 0.13,
    /**
     * Invert the right stick's vertical. **Off by default**: pushing the stick
     * up looks (and aims) up. `'on'` gives the inverted, aircraft-style mapping,
     * where pushing the stick away tips the view down.
     *
     * A string enum rather than a boolean because an absent boolean attribute
     * is false, so a default-true boolean can never turn on (and tosijs now
     * throws on one) — see CLAUDE.md.
     */
    invertLookY: 'off' as 'on' | 'off',
    /**
     * Never let the follow camera drop below this above the character's feet.
     * Pitch drives the camera's HEIGHT, so looking up walks it downward — and
     * without a floor it ends up underground, which reads as the world
     * vanishing. Metres.
     */
    cameraMinHeight: 0.5,
    /**
     * Upward speed at take-off, m/s. The jump is instant (no wind-up), and the
     * physics decides it: the start, loop and land clips each play for as long
     * as they are true, so the jump is never a consequence of whatever the
     * animator exported.
     */
    jumpSpeed: 4.5,

    /** Fraction of walking speed while sneaking. */
    sneakSpeed: 0.4,
    /** What pushing forward does: walk, jog or run (the left stick's click cycles it). */
    pace: 'walk',
    /** Sidestep speed as a fraction of walking. Slower than forward on purpose. */
    strafeSpeed: 0.75,
    /**
     * `'on'` to sidestep with the left stick, `'off'` (default) to turn with it
     * instead — both sticks then steer and the sidestep clips never play.
     *
     * Off by default on principle rather than as a workaround: strafing is a
     * shooter idiom that reads oddly on a character meant to move like a
     * person. That it also avoids the weakest clips in the Quaternius set is a
     * bonus, not the reason.
     *
     * A string enum rather than a boolean because a boolean attribute cannot
     * default to true, and the useful default here is "strafing off".
     */
    /**
     * **How high a ledge the character can pull itself onto, metres.** Below
     * `STEP_UP` (0.5) the walking code just steps up; above this it is a wall.
     *
     * `2.2` is a touch over shoulder height on a 1.83 m rig — a decent mantle
     * for someone athletic. Lower it for a heavier or clumsier character; that
     * is the mobility half of the skill dial AI-DESIGN argues for, and it costs
     * nothing to expose because the band it defines is read from geometry
     * rather than painted onto it.
     */
    climbReach: 2.2,
    /**
     * **Metres of drop past which a landing is hard**: a heavy landing clip
     * (`hardLand`) that holds you still while it plays. The drop is from the
     * top of the flight to where you land, so a jump on flat ground is never
     * hard. `0` (auto) is 1.5 body heights, 2.7 m for a 1.8 m person.
     */
    hardLanding: 0,
    /**
     * **Metres of drop that kill you on landing.** `0` (the default) means no
     * fall kills: a death needs an exit, so a scene that has one
     * (`<tosi-b3d-death>`) asks for it. A lethal landing plays `death` where
     * you land, halts the biped and dispatches a bubbling `crash` event
     * (`detail: { cause: 'fall', drop }`), which `<tosi-b3d-death>` answers.
     * Water breaks a fall.
     */
    lethalFall: 0,
    /**
     * **Hit points.** `0` (the default) means nothing can hurt this biped.
     * Above 0 it is a target for warheads and shots like any destroyable
     * (`destroyable-behavior`): a hit plays a hit clip and holds it still for
     * the clip's length; at 0 it plays `death` where it stands and dispatches
     * a bubbling `destroyed` event, which `<tosi-b3d-death>` answers. Read
     * what is left from `hp`.
     */
    health: 0,
    /** What a sword stroke does to each thing it reaches (see `strokeRules`). */
    meleeDamage: 25,
    /** How far a sword stroke reaches, metres from the swinger's centre. */
    meleeReach: 1.8,
    /** The arc a sword stroke sweeps, degrees, centred on the way you face. */
    meleeArc: 120,
    springs: 'on',
    /** Hit points regained per second, starting `healthRegenDelay` s after the last hit. */
    healthRegen: 0,
    healthRegenDelay: 5,
    /**
     * **How deep the water gets before you swim, as a fraction of standing
     * height.** Below this you wade — feet on the bottom, walking; above it
     * buoyancy takes over.
     *
     * `0.45` is about 0.8 m on a 1.83 m rig. Tonio set the band: *"make it
     * about 0.4-0.5 (it's hard to swim in water less than waist deep)"* — which
     * is the real constraint. Swimming shallower than that is not a choice a
     * person gets to make; the bottom is in the way.
     *
     * A fraction rather than metres because it is a fact about the BODY — a
     * smaller character should start swimming sooner in the same pond, and a
     * fraction tracks that for free. Metres would be right for a fact about the
     * WORLD; the two are easy to confuse and worth keeping apart.
     *
     * Hysteresis, so the boundary does not flicker: you START swimming a bit
     * deeper than this (1.3 × `wadeDepth`, about 0.59 of your height at the
     * default) and stop once the water drops back to `wadeDepth` itself; see
     * `buoyancy.isSwimming`.
     */
    wadeDepth: 0.45,
    strafing: 'off',
    /**
     * **How high this figure rides in the water, in METRES.** `0` (default)
     * puts the waterline at the head — what swimming means — and it is a
     * straight vertical offset from there: `0.1` floats ten centimetres
     * higher, `-0.1` ten lower.
     *
     * Metres rather than a dimensionless multiplier because a multiplier is not
     * authorable — its effect depends on how tall the pose happens to be, so
     * the same number means different things for a tread and a crawl, and you
     * tune it by bisection. An offset is the thing you actually want to say:
     * *this figure sits a bit lower in the water.* Tonio: *"we can keep
     * buoyancy as a strict z offset for a given figure in water."*
     *
     * It is per-FIGURE, which is the useful axis — a heavy pack, armour, a
     * different body — and it composes with any animation set, because the
     * anchor it offsets from is measured rather than authored.
     */
    buoyancy: 0,
  }

  entries?: BABYLON.InstantiatedEntries
  camera?: BABYLON.Camera
  /** Camera mode, toggled by the view button: third-person over-the-shoulder
   * ('chase') or first-person ('fpv', at the head with the body hidden — keep
   * first-person parts via a `_fpv` mesh name). Read by the XR rig too. */
  cameraView: 'chase' | 'fpv' = 'chase'
  private fpvCamera: BABYLON.FreeCamera | null = null
  private headNode: BABYLON.TransformNode | null = null
  private viewWasPressed = false
  private hiddenBody: BABYLON.AbstractMesh[] = []

  /** XR/chase camera params, computed from the model bounds in render(). The
   * chase rig interpolates height (eyeHeight→chaseHeight) and distance with the
   * zoom intent, so zooming in drops to head height and out pulls back/up. */
  chaseHeight = 2.5
  chaseDistance = 3.5
  private _eyePos = new BABYLON.Vector3()
  /** Eye position for first-person: the head bone (or eyeHeight fallback) nudged
   * up + forward to roughly the eyes, so the camera sits at the eyes rather than
   * the neck / head-bone base — which would leave the head & neck in front of the
   * view. Returns a cached vector — read it now, don't retain.
   *
   * ALONG THE HEAD'S OWN AXES, not the body's. A sprint leans the head 22°
   * forward and a swim far more, and an offset along the body's level facing
   * left the eye inside the skull: in first person the back of your own head
   * filled the screen as you ran (Tonio: "first person view when swimming is a
   * disaster and it's still a big problem when running"). The UAL head bone's
   * forward is the face's, measured. Only the eye's POSITION follows the head;
   * the view's orientation does not (no bob in the rotation, no roll). */
  getHeadPosition(extraForward = 0): BABYLON.Vector3 | null {
    if (this.mesh == null) return null
    const EYE_FWD = 0.12
    // The head bone is at the base of the skull; the eyes are ~10 cm up it.
    const EYE_UP = 0.1
    if (this.headNode != null) {
      const hp = this.headNode.getAbsolutePosition()
      const hf = this.headNode.forward
      const hu = this.headNode.up
      const fwd = EYE_FWD + extraForward
      this._eyePos.set(
        hp.x + hf.x * fwd + hu.x * EYE_UP,
        hp.y + hf.y * fwd + hu.y * EYE_UP,
        hp.z + hf.z * fwd + hu.z * EYE_UP
      )
    } else {
      const f = this.mesh.forward
      const o = this.mesh.getAbsolutePosition()
      this._eyePos.set(
        o.x + f.x * (EYE_FWD + extraForward),
        o.y + (this as any).eyeHeight,
        o.z + f.z * (EYE_FWD + extraForward)
      )
    }
    return this._eyePos
  }
  xrStuff?: XRStuff
  private xrInputProvider?: XRInputProvider
  animationState?: AnimState
  animationGroup?: BABYLON.AnimationGroup
  /** Measured vertical extent of the body per animation clip. See `_poseExtent`. */
  private _poseCache = new Map<
    string,
    { bottom: number; height: number; head: number | null }
  >()
  /** Seconds the current clip has been playing — a pose needs settling before measuring. */
  private _poseAge = 0
  /**
   * The climb in progress, if any — a COMMITTED transition. Time-boxed by the
   * clip and always exited, so it is not a mode you can be stuck in (the
   * distinction MOBILITY-DESIGN draws about cover applies here too).
   */
  /** Seconds until the ledge probe may run again — see the note at `_tryMantle`. */
  private _ledgeCooldown = 0
  private _mantle: {
    t: number
    dur: number
    from: BABYLON.Vector3
    to: BABYLON.Vector3
    /** What is being climbed onto, and where it was when the climb began. */
    surface: BABYLON.AbstractMesh | null
    surfaceAt: BABYLON.Vector3 | null
  } | null = null
  /** Samples in flight for the clip being measured — see `_currentPose`. */
  private _poseAccum: {
    key: string
    n: number
    bottom: number
    height: number
    head: number
    headN: number
    next: number
  } | null = null
  /** Last measured pose that hangs below its root, i.e. a swim pose. See the note in water. */
  private _lastSwimPose: {
    bottom: number
    height: number
    head: number | null
  } | null = null
  gameController?: GameController
  // XR camera: zoom goes from (1 back, 1 up) to (5 back, 2 up), default (2 back, 1.25 up)
  /**
   * Downward speed while airborne, m/s. One value per element rather than per
   * root node: a character GLB has a single root, and sharing it across two
   * would only matter for a rig that does not exist.
   */
  private _fallVel = 0
  /** True while in the water and off the bottom — see `buoyancy.isSwimming`. */
  private _swimming = false
  /** Held aim while swimming, DEGREES, positive down — see `swim-aim.ts`. */
  private _swimAim = 0
  /** The pitch actually applied to the body, eased toward `_swimAim`. */
  private _swimPitch = 0
  /** Whether the body carried a pitch last frame, so unwinding runs to zero. */
  private _swimWasPitched = false
  /** Body yaw in radians while pitched — integrated, never read back. */
  private _bodyYaw = 0
  /**
   * Camera/body pitch in degrees, positive up. There is no `_lookYaw`: the
   * right stick turns the BODY now, so the camera has no yaw of its own.
   */
  private _lookPitch = 0
  /** Aim-down-sights, 0..1, eased. See the note where it is driven. */
  private _ads = 0
  /** Sights up right now — the aim layer and the camera both read it. */
  get aimingDownSights(): boolean {
    return this._ads > 0.5
  }
  /**
   * Where the upper body is pointing, RELATIVE to the facing — see [[aim]].
   *
   * Only meaningful while `aiming` is on. It is relative on purpose: it is the
   * number a bone mask wants, and it bounds itself.
   */
  private _aim: Aim = { yawDeg: 0, pitchDeg: 0 }

  /**
   * Is the character holding something it points?
   *
   * A getter rather than a stored flag, so it cannot drift from the attribute
   * that decides it — and so that a nested weapon can eventually force it on
   * without a second source of truth.
   *
   * ⚠️ Note for anyone editing this class: tosijs `Component` carries an index
   * signature, so `this._isAming` would have TYPE-CHECKED and silently read
   * `undefined`. `bun run typecheck` will not save you from a misspelt private
   * member here. (Found the hard way, thirty seconds after writing the code
   * above that uses it.)
   */
  /**
   * Weapon RAISED — the gunplay half of the two modes.
   *
   * Tonio: *"I should be able to toggle between walking and gunplay mode, and
   * be aiming when I am in gunplay."* So this is one flag with two jobs: it is
   * what the aim solver keys off, and it is what tells `bipedMapping` whether
   * the right trigger fires or sprints.
   *
   * Toggled, not held — `input.weapon` is edge-detected — so you can walk
   * around with the gun up without holding a button down, which is the thing a
   * hold-to-aim scheme cannot do.
   */
  gunplay = false
  private weaponWasPressed = false
  private _reloadWasPressed = false
  /**
   * What the weapon button does, when a game decides (JS only). Called with
   * whether the button asks for the weapon UP; the game moves it (draw from
   * the hip, holster it) and calls `setGunplay` if and when it is in hand.
   * Unset, the button toggles `gunplay` as before.
   */
  whenWeapon: ((up: boolean) => void) | null = null
  /**
   * A MELEE weapon is in hand (a sword): it stays visible with gunplay off
   * (lowered weapons are otherwise hidden, see `_showWeapons`), standing still
   * is `meleeIdle` (UAL's `Sword_Idle`), and the right trigger swings
   * (`meleeAttack`, `Sword_Attack`, played through) instead of sprinting.
   * JS only; the game sets it when what is in hand changes.
   */
  get holdingWeapon(): boolean {
    return this._holdingWeapon
  }
  set holdingWeapon(on: boolean) {
    this._holdingWeapon = on
    this._showWeapons(this.gunplay)
  }
  private _holdingWeapon = false

  /**
   * Put the weapon up or down.
   *
   * Public because an AI, a cutscene or a pickup all want to do it, and because
   * a mode a consumer cannot set is a mode they have to fight.
   */
  setGunplay(on: boolean): void {
    /*
    RAISING THE WEAPON AIMS STRAIGHT AHEAD. The aim is the look pitch, and the
    look pitch is whatever it was left at: walking around looking at the
    ground, or the last dive, so the gun came up pointing at your feet. Tonio:
    "It seems quite common for it to be aiming at your feet which is weird."
    Levelled only on the way UP (lowering it leaves the view alone), and in a
    headset too: there the right stick still sets the look pitch the aim reads.
    */
    if (on && !this.gunplay) this._lookPitch = 0
    this.gunplay = on
    this._showWeapons(on)
  }

  /**
   * A LOWERED WEAPON IS NOT A VISIBLE WEAPON.
   *
   * Without a hip socket there is nowhere to holster it TO, and a gun mounted
   * at the offset that puts it in the hands of the ready stance stays exactly
   * there when the hands go down — hanging at chest height in front of a
   * character who is plainly not holding it. Tonio: "The gun is just floating
   * in the air."
   *
   * Hiding it is the honest answer for now and not a fudge: a holstered weapon
   * you cannot see is a weapon on your back, which is where it would be. What
   * it costs is the thing a socket buys — seeing it swing at the hip as you
   * walk — and that is already on the list.
   */
  private _showWeapons(visible: boolean): void {
    const shown = visible || this._holdingWeapon
    for (const w of this._weapons()) w.mesh?.setEnabled(shown)
  }

  /**
   * POINT THE WEAPON WHERE THE SHOT GOES.
   *
   * A nested launcher is parented to the character's root at a fixed offset, so
   * it pointed wherever the BODY pointed and took no notice of the aim. Aim up
   * and the round left along the aim while the barrel stayed level — the gun
   * visibly disagreeing with its own shot, which is the least forgivable thing
   * a weapon can do.
   *
   * Rotation only, not position: the weapon does not orbit the shoulder, it
   * pivots roughly where it is held. At the small offsets a held weapon uses
   * that is indistinguishable from correct and it costs nothing.
   *
   * ⚠️ The pitch sign is NOT negated, which is the opposite of what the
   * first-person camera needs and was wrong on the first attempt. The weapon
   * hangs under the character's `__root__`, which carries the glTF handedness
   * mirror, so a local X rotation there reads the other way round from one on a
   * camera in world space. Measured rather than reasoned: with the aim at
   * y = +0.94 the negated version pointed the barrel at y = -0.94 — same
   * magnitude, opposite sign, which is the signature of exactly this.
   */
  private _aimWeapons(): void {
    for (const w of this._weapons()) {
      /*
      A SOCKETED WEAPON IS ORIENTED BY `rx`/`ry`/`rz` ON THE LAUNCHER, not here.

      Not because the hand aims it — it does not. Measured on this rig, the hand
      bone's +Y is the body's forward and its +Z is UP, so a weapon built
      barrel-along-+Z points at the sky. Invisible in third person; unmissable
      down the sights. Tonio: "you can now see the gun is mis-positioned."

      But this is the wrong place to fix it. `b3dLauncher` extends
      `AbstractMesh`, which writes `rotationQuaternion` from those attributes
      EVERY FRAME, so anything written here is stamped over on the next one. I
      tried twice before checking — once composing a world quaternion, once via
      direction transforms to dodge the handedness mirror — and both were
      correct arithmetic into a value with a shorter life than a frame.

      So the correction lives on the element (`rx: -90` for this rig) where it
      survives, and the real answer is an authored `_grip` node carrying the
      orientation, which makes it the model's business rather than every
      consumer's. See `b3d-launcher` → "Authoring a weapon mesh".
      */
      if (w.socketed === true) continue
      const m = w.mesh as unknown as
        | {
            rotation?: BABYLON.Vector3
            rotationQuaternion?: BABYLON.Quaternion | null
          }
        | undefined
      if (m?.rotation == null) continue
      // A quaternion would win over euler angles if one were set — clear it.
      if (m.rotationQuaternion != null) m.rotationQuaternion = null
      m.rotation.set(
        this._aim.pitchDeg * DEG_TO_RAD,
        this._aim.yawDeg * DEG_TO_RAD,
        0
      )
    }
  }

  /**
   * OUR mapping, so the right trigger can mean two things.
   *
   * A closure over `this` rather than a mode passed at wiring time, because
   * `focusEntity` calls `setMapping` ONCE — a mapping captured then would hold
   * whichever mode was current at focus and never change. Reading `this.gunplay`
   * inside the closure means the trigger's meaning follows the weapon.
   *
   * A FIELD, not an accessor: the base class declares `inputMapping` as a
   * property, and TypeScript will not let a subclass override one with a getter
   * (TS2611). An arrow field binds `this` and reads the mode live, which is all
   * the getter was for.
   */
  inputMapping = Object.assign(
    (pad: VirtualGamepad, dt: number): ControlInput =>
      // A melee weapon takes the trigger too: it swings rather than sprints.
      bipedMapping(pad, dt, this.gunplay || this._holdingWeapon),
    // The keyboard keeps its keys (see bipedMapping's `keyboard`).
    { keyboard: (bipedMapping as InputMapping).keyboard }
  )
  inputLabels = bipedMappingDescriptor.labels

  /**
   * Aiming right now.
   *
   * Gunplay is the answer when the character has a weapon up. `aiming: 'on'`
   * still forces it for a rig that should always track — a turret operator, a
   * demo about the aim solver itself — so the attribute became an OVERRIDE
   * rather than the whole story.
   *
   * It used to also return true merely because the character was carrying
   * something with a `fire` method, which made "armed" and "aiming" the same
   * fact and left no way to walk with the gun down.
   */
  private get _isAiming(): boolean {
    return this.gunplay || !isOff((this as any).aiming)
  }

  /**
   * The right stick is aiming, so a headset's chase view leaves it alone (as
   * it does a tank's): otherwise tilting the aim also zoomed the camera, from
   * five metres behind you to one, and turning it peeked. Lower the weapon and
   * the stick is the camera's again, where you left it.
   */
  get stickAims(): boolean {
    return this._isAiming && this._viewYaw == null
  }

  /*
  AIMING BY HAND, in a headset: the gun points where the hand that holds it
  points. With the stick alone, aiming sideways turned the body and the body
  carried your view round with it, so you could not look one way and shoot
  another (Tonio: "moving your POV and aiming get tied together").

  Three parts. The ray from the hand finds what you point at, and the aim is
  from the character's shoulder to THAT, so in a chase view, where your hand is
  metres behind the character, the shot still lands where you point. The body
  turns to follow the gun, as it does for the stick, with more slack standing.
  And the VIEW has a heading of its own (`chaseHeading`), which only the stick
  turns; walking goes by it (`viewMove`). A view that followed the body would
  spin for ever: the body turns to the hand, the view to the body, and the
  hand, being in the view, turns with it.
  */
  /** The view's own heading while a hand aims, degrees; null, it is the body's. */
  private _viewYaw: number | null = null
  /** The world direction the hand asks for, smoothed; null, no hand is aiming. */
  private _handAim: BABYLON.Vector3 | null = null
  /** Where your two hands are, for the character's in first person (null, not tracked). */
  private _handAt: BABYLON.Vector3 | null = null
  private _otherHandAt: BABYLON.Vector3 | null = null
  private _handRay = new BABYLON.Ray(
    BABYLON.Vector3.Zero(),
    BABYLON.Vector3.Forward(),
    1
  )
  private _handPick = new BABYLON.Ray(
    BABYLON.Vector3.Zero(),
    BABYLON.Vector3.Forward(),
    1
  )

  /** The tracked hand that holds the raised weapon, or null: then the stick aims. */
  private _aimingHand(): BABYLON.WebXRInputSource | null {
    if (!this.owner?.xrActive || !this.player || !this.gunplay) return null
    if (this._swimming || (this as any).xrAim === 'stick') return null
    const socket = (this._weapons()[0] as { socket?: string } | undefined)
      ?.socket
    // A bow is in the left hand; anything else that is raised is in the right.
    const side = socket === 'left-hand' ? 'left' : 'right'
    return (
      this.owner.xrHelper?.input?.controllers?.find(
        (c) => c.inputSource?.handedness === side && c.pointer != null
      ) ?? null
    )
  }

  /**
   * The hand whose pointing aims the raised weapon in a headset, or null. The
   * scene keeps its pointer's beam on that hand (b3d-utils' `aimingPointer`).
   */
  get aimHand(): 'left' | 'right' | null {
    const h = this._aimingHand()?.inputSource.handedness
    return h === 'left' || h === 'right' ? h : null
  }

  /** Read the hand and turn the sticks from the view's terms into the body's. */
  private _aimByHand(input: ControlInput, dt: number): ControlInput {
    const node = this._rootNode()
    const hand = this._aimingHand()
    if (node == null || (hand == null && this._viewYaw == null)) {
      this._handAim = null
      return input
    }
    const facing = (Math.atan2(node.forward.x, node.forward.z) * 180) / Math.PI
    this._viewYaw ??= wrapDeg(facing)
    if (hand == null || this.owner?.scene == null) {
      this._handAim = null
      // Lowered (or the session ended): the body comes round to the view, not
      // the view to the body, and then they are one again.
      if (
        !this.owner?.xrActive ||
        Math.abs(wrapDeg(this._viewYaw - facing)) < 1
      )
        this._viewYaw = null
    } else {
      const want = this._handWants(hand, this.owner.scene, node)
      const k = this._handAim == null ? 1 : 1 - Math.exp(-30 * dt)
      const now = this._handAim ?? want.clone()
      now.addInPlace(want.subtract(now).scaleInPlace(k))
      this._handAim = now.lengthSquared() > 1e-9 ? now.normalize() : want
    }
    if (this._viewYaw == null) return input
    // With strafing off the left stick turns too, and here that is the view.
    const turns = isOff((this as any).strafing)
    const turn = (input.turn ?? 0) + (turns ? input.strafe ?? 0 : 0)
    this._viewYaw = wrapDeg(
      this._viewYaw +
        Math.max(-1, Math.min(1, turn)) * dt * Number((this as any).turnSpeed)
    )
    return {
      ...input,
      ...viewMove(
        {
          forward: input.forward ?? 0,
          strafe: turns ? 0 : input.strafe ?? 0,
        },
        this._viewYaw,
        facing,
        {
          back:
            Number((this as any).backwardSpeed) /
            Number((this as any).forwardSpeed),
          side: Number((this as any).strafeSpeed),
        }
      ),
      turn: 0,
      // The hand says how high; up and down on the stick is the camera's.
      lookY: 0,
    }
  }

  /**
   * Your two hands, now: read as the arms are posed, since the view has moved
   * with the character since the aim was, and a gun a step behind your hand
   * trails it as you walk.
   */
  private _trackHands(): void {
    const hand = this._handAim != null ? this._aimingHand() : null
    const at = (h: BABYLON.WebXRInputSource) =>
      freshWorldMatrix(h.grip ?? h.pointer).getTranslation()
    this._handAt = hand != null ? at(hand) : null
    const other =
      hand != null
        ? this.owner?.xrHelper?.input?.controllers?.find(
            (c) => c !== hand && c.pointer != null
          )
        : null
    this._otherHandAt = other != null ? at(other) : null
  }

  /** From the character's shoulder to what the hand's ray lands on. */
  private _handWants(
    hand: BABYLON.WebXRInputSource,
    scene: BABYLON.Scene,
    node: BABYLON.TransformNode
  ): BABYLON.Vector3 {
    freshWorldMatrix(hand.pointer)
    hand.getWorldPointerRayToRef(this._handRay)
    const { origin, direction } = this._handRay
    const from = this.aimOrigin
    /*
    PAST THE CHARACTER. In a chase view the hand is behind them, and what is
    between (the ground at your feet, a wall you look over) is not what you are
    pointing at.
    */
    const past = Math.max(
      0.3,
      BABYLON.Vector3.Dot(from.subtract(origin), direction) + 0.6
    )
    const reach = 80
    this._handPick.origin.copyFrom(origin).addInPlace(direction.scale(past))
    this._handPick.direction.copyFrom(direction)
    this._handPick.length = reach
    const hit = scene.pickWithRay(
      this._handPick,
      collidable((m) => m === node || m.isDescendantOf(node))
    )
    const at =
      hit?.hit && hit.pickedPoint != null
        ? hit.pickedPoint
        : origin.add(direction.scale(past + reach))
    const to = at.subtract(from)
    // Right at the shoulder there is no line to it: point as the hand does.
    if (to.lengthSquared() < 0.25) return direction.clone()
    /*
    ... AND HIGH ENOUGH TO GET THERE. A round drops on its way (30 cm over 25 m
    for the pistol, metres for an arrow), so a gun laid straight on something
    small and far shot under it. Out of range, or at the sky, it points.
    */
    const weapon = this._weapons()[0] as unknown as {
      ballisticParams?: BallisticParams
      muzzleSpeed?: number
    }
    const drop = weapon?.ballisticParams?.gravity.y
    const lay =
      hit?.hit && drop != null
        ? ballisticAim(
            from,
            at,
            weapon.muzzleSpeed ?? 40,
            drop,
            weapon.ballisticParams
          )
        : null
    return lay != null
      ? new BABYLON.Vector3(lay.x, lay.y, lay.z)
      : to.normalize()
  }

  /**
   * The headset view's heading, radians, while a hand aims: the stick turns it
   * and the body does not. Null: the view follows the facing.
   */
  chaseHeading(): number | null {
    return this._viewYaw == null ? null : (this._viewYaw * Math.PI) / 180
  }

  /*
  WHAT THIS CHARACTER IS CARRYING.

  Duck-typed — anything nested with a `fire` method — rather than matched on a
  tag name, which is the same rule `findB3dOwner` uses and for the same reason:
  a consumer may have registered the element under a name of its own.

  Cached with a short life, because this runs while the trigger is held and
  `querySelectorAll('*')` every frame is how a character controller starts
  showing up in a profile. Half a second means a weapon picked up at runtime
  works without anyone having to remember to tell us.
  */
  private _weaponCache: Array<{
    fire: (...args: any[]) => unknown
    mesh?: { setEnabled: (on: boolean) => void }
    socketed?: boolean
  }> = []
  private _weaponCacheAge = Infinity
  private _weapons(): Array<{
    fire: (...args: any[]) => unknown
    mesh?: { setEnabled: (on: boolean) => void }
    socketed?: boolean
  }> {
    if (this._weaponCacheAge < 0.5) return this._weaponCache
    this._weaponCacheAge = 0
    this._weaponCache = [...this.querySelectorAll('*')].filter(
      (el) => typeof (el as any).fire === 'function'
    ) as unknown as Array<{ fire: (...args: any[]) => unknown }>
    return this._weaponCache
  }

  /**
   * WHERE THE ROUND WILL ACTUALLY LAND — a marker in the world, not a dot on
   * the screen.
   *
   * Tonio: *"I don't seem to be able to aim."* The aiming was working; there
   * was simply no way to see it. Everything he fired hit the nearest cover and
   * that was all the feedback there was.
   *
   * A world-space marker rather than a screen-centre crosshair, for three
   * reasons that all point the same way. In third person the camera is not the
   * gun, so a centre dot is a lie about where the round goes. With drop, it is
   * a lie even in first person — the point of using `predictPath` is that the
   * marker sinks as the range grows, which is the whole reason a lobbed weapon
   * is interesting to aim. And a screen-space overlay does not exist in a
   * headset, where a thing in the world is exactly what you want.
   *
   * Prediction IS simulation here: the same `predictPath` the bomb sight uses,
   * fed the same `ballisticParams` from the same weapon. A sight that
   * approximates its own projectile is a sight that lies at the ranges you care
   * about.
   */
  private _reticle: BABYLON.Mesh | null = null
  private _reticleScratch: { pos: Vec3; vel: Vec3 } = {
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
  }

  /** The aim's rate factor from what it is crossing (see aim-assist). */
  /** What there is to aim at: other living bipeds that can be hurt, and destroyables. */
  private _aimCandidates(): (AimTarget & {
    id: Element
    root: BABYLON.Node | null
  })[] {
    const out: (AimTarget & { id: Element; root: BABYLON.Node | null })[] = []
    if (this.owner == null) return out
    for (const el of this.owner.querySelectorAll('tosi-b3d-biped')) {
      const b = el as unknown as B3dBiped
      if (b === this || b.halted || b.destroyable == null) continue
      const p = (b.aimTarget ?? b.mesh)?.getAbsolutePosition()
      if (p)
        out.push({
          at: p,
          radius: 0.35,
          id: el,
          root: b.entries?.rootNodes?.[0] ?? b.mesh ?? null,
        })
    }
    for (const el of this.owner.querySelectorAll('tosi-b3d-destroyable')) {
      const d = el as unknown as {
        mesh?: BABYLON.AbstractMesh | null
        dead?: boolean
      }
      if (d.mesh == null || d.dead) continue
      out.push({
        at: d.mesh.getAbsolutePosition(),
        radius: d.mesh.getBoundingInfo().boundingSphere.radiusWorld || 0.5,
        id: el,
        root: d.mesh,
      })
    }
    return out
  }

  private _aimFriction(strength: number): number {
    if (!(strength > 0) || this.owner == null) return 1
    const targets = this._aimCandidates()
    if (targets.length === 0) return 1
    return aimFriction(this.aimOrigin, this.aimDirection, targets, strength)
  }

  private _aimLock: AimLock & { id?: unknown } = { ...NO_LOCK }

  /**
   * Sticky aim's frame: the targets as angles from the aim's origin (within
   * 60 m, and a line-of-sight test only for those near the aim), then
   * `stickyAim`. Returns the world aim to use, or null to aim freely.
   */
  private _stickyAim(
    stick: { x: number; y: number },
    facingDeg: number,
    dt: number
  ): { yawDeg: number; pitchDeg: number } | null {
    const scene = this.owner?.scene
    const breakout = Number((this as any).aimBreakout)
    if (
      scene == null ||
      !(breakout > 0) ||
      !(Number((this as any).aimAssist) > 0)
    ) {
      this._aimLock = { ...NO_LOCK }
      return null
    }
    const origin = this.aimOrigin
    const aim = {
      yawDeg: wrapDeg(facingDeg + this._aim.yawDeg),
      pitchDeg: this._aim.pitchDeg,
    }
    const self = this.entries?.rootNodes?.[0]
    const targets: (AngularTarget & { id: unknown })[] = []
    for (const c of this._aimCandidates()) {
      const dx = c.at.x - origin.x
      const dy = c.at.y - origin.y
      const dz = c.at.z - origin.z
      const flat = Math.hypot(dx, dz)
      const dist = Math.hypot(flat, dy)
      if (dist > 60 || dist < 0.5) continue
      const t: AngularTarget & { id: unknown } = {
        id: c.id,
        yawDeg: (Math.atan2(dx, dz) * 180) / Math.PI,
        pitchDeg: (-Math.atan2(dy, flat) * 180) / Math.PI,
        radiusDeg: (Math.atan2(c.radius, dist) * 180) / Math.PI,
        // Only one near the aim is tested, and only those can be caught.
        clear: c.id === this._aimLock.id,
      }
      const off = Math.hypot(
        wrapDeg(aim.yawDeg - t.yawDeg),
        aim.pitchDeg - t.pitchDeg
      )
      if (off < 12 && c.id !== this._aimLock.id) {
        // Nothing solid in the way (it, and we, don't count).
        const dir = new BABYLON.Vector3(dx / dist, dy / dist, dz / dist)
        const hit = scene.pickWithRay(
          new BABYLON.Ray(origin, dir, dist - c.radius),
          (m) =>
            m.isPickable !== false &&
            m.isEnabled() &&
            m.isVisible &&
            m.getTotalVertices() > 0 &&
            !(self != null && m.isDescendantOf(self)) &&
            !(c.root != null && (m === c.root || m.isDescendantOf(c.root)))
        )
        t.clear = hit?.hit !== true
      }
      targets.push(t)
    }
    const r = stickyAim(
      this._aimLock,
      { aim, stick, targets, dt },
      { breakout }
    )
    this._aimLock = r.lock
    return r.aim
  }

  private _updateReticle(scene: BABYLON.Scene): void {
    const show = this.gunplay && this.player
    if (!show) {
      if (this._reticle != null) this._reticle.setEnabled(false)
      return
    }
    const weapon = this._weapons()[0] as unknown as {
      ballisticParams?: BallisticParams
      muzzleSpeed?: number
    }
    if (weapon?.ballisticParams == null) {
      if (this._reticle != null) this._reticle.setEnabled(false)
      return
    }
    if (this._reticle == null) {
      /*
      A TORUS, deliberately: a ring reads as a sight at any distance because
      you see THROUGH it, where a disc occludes the thing you are aiming at —
      which is the one thing a sight must never do.
      */
      this._reticle = BABYLON.MeshBuilder.CreateTorus(
        'aim-reticle',
        { diameter: 0.34, thickness: 0.045, tessellation: 20 },
        scene
      )
      const mat = new BABYLON.StandardMaterial('aim-reticle-mat', scene)
      mat.emissiveColor = new BABYLON.Color3(1, 0.85, 0.35)
      mat.disableLighting = true
      // Drawn over whatever it lands on. A sight occluded by the wall it is
      // sitting on is a sight you cannot use against cover, which is most of
      // what this arena is made of.
      mat.zOffset = -8
      this._reticle.material = mat
      this._reticle.isPickable = false
      // It moves every frame and its bounds are never synced, so it is never
      // culled: the bounds stayed where it was made, and the sight vanished
      // whenever that spot was out of view (in a headset, out of one eye's).
      this._reticle.doNotSyncBoundingInfo = true
      this._reticle.alwaysSelectAsActiveMesh = true
      markUiMesh(this._reticle)
    }

    const origin = this.aimOrigin
    const dir = this.aimDirection
    const speed = weapon.muzzleSpeed ?? 40
    const st = this._reticleScratch
    st.pos.x = origin.x
    st.pos.y = origin.y
    st.pos.z = origin.z
    st.vel.x = dir.x * speed
    st.vel.y = dir.y * speed
    st.vel.z = dir.z * speed

    /*
    The hit test is a RAY PER STEP, not a point-in-solid test, because at 45 m/s
    and a 40ms step the round covers nearly two metres between samples and would
    tunnel straight through any wall thinner than that — which is every wall in
    the playground.

    The path is stepped three times as finely as it is tested: in 40ms steps it
    ran below the round it predicts, 13cm at 25m for an arrow.
    */
    const node = this._rootNode()
    let prev = { ...st.pos }
    let step = 0
    const { impact, points } = predictPath(st, weapon.ballisticParams, {
      dt: 1 / 75,
      maxSteps: 120,
      hitTest: (pos) => {
        if (++step % 3 !== 0) return false
        const dx = pos.x - prev.x
        const dy = pos.y - prev.y
        const dz = pos.z - prev.z
        const len = Math.hypot(dx, dy, dz)
        prev = { ...pos }
        if (len <= 0) return false
        this._aimRay.origin.set(prev.x - dx, prev.y - dy, prev.z - dz)
        this._aimRay.direction.set(dx / len, dy / len, dz / len)
        this._aimRay.length = len
        const hit = scene.pickWithRay(
          this._aimRay,
          collidable((m) => m === node || m.isDescendantOf(node!))
        )
        if (hit?.hit && hit.pickedPoint != null) {
          this._aimHit.copyFrom(hit.pickedPoint)
          this._aimNormal.copyFrom(hit.getNormal(true) ?? BABYLON.Vector3.Up())
          return true
        }
        return false
      },
    })

    this._reticle.setEnabled(true)
    if (impact != null) {
      // Lifted off the surface, and LYING ON IT — a ring standing upright in a
      // wall is half buried, and the half you can see is the half that tells
      // you nothing.
      this._reticle.position
        .copyFrom(this._aimHit)
        .addInPlace(this._aimNormal.scale(0.02))
      const up = BABYLON.Vector3.Up()
      const axis = BABYLON.Vector3.Cross(up, this._aimNormal)
      const angle = Math.acos(
        Math.max(-1, Math.min(1, BABYLON.Vector3.Dot(up, this._aimNormal)))
      )
      this._reticle.rotationQuaternion =
        axis.lengthSquared() > 1e-8
          ? BABYLON.Quaternion.RotationAxis(axis.normalize(), angle)
          : BABYLON.Quaternion.Identity()
    } else {
      /*
      Nothing in range: park it at the END OF THE ARC, facing the shooter, so it
      still says which way the gun is pointing.

      `points[points.length - 1]`, NOT `st`. `predictPath` copies the state it is
      given and integrates the copy — it does not mutate the caller's — so
      reading `st` back gives the muzzle, and the ring sat 0.3m in front of the
      character's chest looking like the aim was broken rather than the readback.
      */
      const end = points[points.length - 1] ?? st.pos
      this._reticle.position.set(end.x, end.y, end.z)
      this._reticle.rotationQuaternion = BABYLON.Quaternion.RotationAxis(
        BABYLON.Vector3.Cross(BABYLON.Vector3.Up(), dir).normalize(),
        Math.PI / 2
      )
    }
  }
  private _aimRay = new BABYLON.Ray(
    BABYLON.Vector3.Zero(),
    BABYLON.Vector3.Forward(),
    1
  )
  private _aimHit = BABYLON.Vector3.Zero()
  private _aimNormal = BABYLON.Vector3.Up()

  /**
   * Fire everything this character is holding, along its AIM.
   *
   * Called while the trigger is held rather than on the press: a launcher
   * governs its own fire rate, so this gives single shots and full auto from
   * one line, with the weapon deciding which it is.
   *
   * The direction is the character's, not the weapon mesh's. A gun parented to
   * a hand inherits whatever the animation is doing with that hand, and rounds
   * that follow a reload flourish across the room are the single most
   * recognisable symptom of firing along the wrong transform.
   */
  private _fireWeapons(): void {
    const weapons = this._weapons()
    if (weapons.length === 0) return
    const dir = this.aimDirection
    const origin = this.aimOrigin
    let fired = false
    for (const w of weapons) fired = w.fire(dir, origin) !== false || fired
    /*
    Only on a shot that ACTUALLY happened. `fire` returns false on cooldown or
    an empty magazine, and re-triggering the recoil pose on every frame of a
    held trigger would animate a weapon that is not firing — which looks exactly
    like a jammed one.
    */
    if (fired) {
      this._shootFor = 0.18
      this._rumble('shot')
    }
  }

  /**
   * The transform everything here is relative to.
   *
   * The same one the update loop drives — `entries.rootNodes[0]` — rather than
   * `this.mesh`, which for a loaded GLB is a child and carries the model's own
   * baked orientation. Two different answers to "which way is he facing" is how
   * a weapon ends up firing out of somebody's hip.
   */
  private _rootNode(): BABYLON.TransformNode | null {
    return (
      (this.entries?.rootNodes?.[0] as BABYLON.TransformNode | undefined) ??
      (this.mesh as BABYLON.TransformNode | undefined) ??
      null
    )
  }

  /** Chase-camera state carried between frames — see `camera-fit.ts`. */
  private _camFit: ChaseFit = { distance: 5, height: 2, firstPerson: false }
  /** WE forced first person, so we may hand the view back when it clears. */
  private _camForcedFpv = false
  /** Where the camera's subject was last frame (null: the camera is new). */
  private _camSubjectAt: BABYLON.Vector3 | null = null
  private _camRay = new BABYLON.Ray(
    BABYLON.Vector3.Zero(),
    BABYLON.Vector3.Forward(),
    1
  )

  /**
   * How far the camera may sit behind, before something is in the way.
   *
   * One ray, from the subject's shoulder toward where the camera WANTS to be —
   * not from the camera, which is the version that cannot tell "the wall is
   * between us" from "the camera is already inside the wall".
   *
   * Returns `Infinity` for a clear view, which is what `fitChase` reads as
   * "sit where you were asked to".
   */
  private _cameraObstruction(
    node: BABYLON.TransformNode,
    radius: number,
    height: number
  ): number {
    const scene = this.owner?.scene
    if (scene == null) return Infinity
    // From what the camera looks at to where it will be: the follow camera
    // sits `height` above its target, not above the feet. Measured from the
    // feet, the ray went through a doorway while the camera sat over the wall.
    const origin = node.absolutePosition.clone()
    origin.y += (this as any).cameraTargetHeight ?? 1.4
    const back = node.forward.scale(-radius)
    const target = origin.add(back)
    target.y = origin.y + height
    const to = target.subtract(origin)
    const len = to.length()
    if (!(len > 0.01)) return Infinity
    this._camRay.origin.copyFrom(origin)
    this._camRay.direction.copyFrom(to.scaleInPlace(1 / len))
    this._camRay.length = len
    /*
    EXCLUDE OURSELF, or the character's own shoulder is the obstruction and the
    camera lives permanently inside its own head. `isDescendantOf` covers the
    whole loaded rig without anyone having to enumerate its meshes.
    */
    const root = this.entries?.rootNodes?.[0]
    const hit = scene.pickWithRay(
      this._camRay,
      (m) =>
        m.isPickable !== false &&
        m.isEnabled() &&
        // A hull you can't see (a door's or a pickup's touch target) hides nothing.
        m.isVisible &&
        m.visibility > 0 &&
        m.getTotalVertices() > 0 &&
        !(root != null && m.isDescendantOf(root))
    )
    return hit?.hit === true ? hit.distance : Infinity
  }

  private _wallRay = new BABYLON.Ray(
    BABYLON.Vector3.Zero(),
    BABYLON.Vector3.Forward(),
    1
  )
  /** Something you can see is between `from` (what the camera looks at) and the camera. */
  private _seenThroughWall(
    from: BABYLON.Vector3,
    cam: BABYLON.Vector3
  ): boolean {
    const scene = this.owner?.scene
    if (scene == null) return false
    const d = cam.subtract(from)
    const len = d.length()
    if (!(len > 0.3)) return false
    this._wallRay.origin.copyFrom(from)
    this._wallRay.direction.copyFrom(d.scaleInPlace(1 / len))
    this._wallRay.length = len
    const root = this.entries?.rootNodes?.[0]
    return (
      scene.pickWithRay(
        this._wallRay,
        (m) =>
          m.isPickable !== false &&
          m.isEnabled() &&
          m.isVisible &&
          m.visibility > 0 &&
          m.getTotalVertices() > 0 &&
          !(root != null && m.isDescendantOf(root))
      )?.hit === true
    )
  }

  /**
   * The medium boundary the camera should not sit in, if there is one.
   *
   * `MEDIUM-DESIGN` §6a: a frame is uniformly one medium, so a camera straddling
   * the waterline shows air fog over an underwater world. Until there is a
   * per-pixel answer, the fix is Manta's — be decidedly one side or the other —
   * and expressed as a band it is just another camera constraint.
   *
   * The band is widened past the medium's own transition, because sitting just
   * outside a fog ramp still looks wrong; you want to be clearly under.
   */
  private _cameraBand(): Band | null {
    const media = this.owner?.media
    if (media == null || media.length === 0) return null
    for (const m of media) {
      if (m.kind !== 'plane') continue
      const half = Math.max(0.35, (m.band ?? 0.4) * 1.5)
      return { low: m.y - half, high: m.y + half }
    }
    return null
  }

  /** Where the upper body points, RELATIVE to the facing. Degrees; see [[aim]]. */
  get aim(): Aim {
    return { ...this._aim }
  }

  /**
   * The world direction the character is aiming — what a weapon fires along.
   *
   * Derived from the facing plus the twist rather than from any mesh's
   * orientation, so it is correct before a weapon exists and cannot disagree
   * with one that does.
   */
  get aimDirection(): BABYLON.Vector3 {
    const node = this._rootNode()
    const facing =
      node != null
        ? (Math.atan2(node.forward.x, node.forward.z) * 180) / Math.PI
        : 0
    const d = aimToDirection(wrapDeg(facing), this._aim)
    return new BABYLON.Vector3(d.x, d.y, d.z)
  }

  /**
   * Where a shot leaves from — shoulder height, on the aim side of the body.
   *
   * Not the character's origin (that is between the feet, and a round fired
   * from there starts inside the floor) and not the camera (which is metres
   * behind in third person, so its line and the character's differ by enough to
   * clear cover the character is behind).
   */
  get aimOrigin(): BABYLON.Vector3 {
    const node = this._rootNode()
    const base =
      node != null ? node.absolutePosition.clone() : BABYLON.Vector3.Zero()
    const dir = this.aimDirection
    base.y += (this as any).height != null ? (this as any).height * 0.8 : 1.45
    return base.add(dir.scale(0.35))
  }
  private _sneaking = false
  /** Playing the sprint clip (held until the speed drops back a little). */
  private _sprinting = false
  /** Held the jump button while grounded: winding up, not yet launched. */
  private _jumpWasDown = false
  /** Off the ground and not in water — the jump clip owns the animation. */
  private _inAir = false
  private _jumpClip: 'jump' | 'running-jump' = 'jump'
  /**
   * Which phase of the three-part jump is showing. `Jump_Start` is a takeoff,
   * `Jump_Loop` holds you in the air however long the arc lasts, `Jump_Land`
   * plays on touchdown — so the clips no longer have to be stretched to fit the
   * flight, which is what `speedRatio` retiming was compensating for.
   */
  private _airPhase: 'start' | 'loop' | 'land' | null = null
  /** The highest the body has been since it left the ground (the drop is from here). */
  private _airTopY = 0
  /** The landing playing is a hard one: the `hardLand` clip, standing still. */
  private _hardLanding = false
  /** The one-off clip playing (a hit, a pickup), and how long it has left (it holds the biped still). */
  private _actionClip = ''
  private _actionLeft = 0
  private _hits = 0
  /** Its health in the scene's combat world, when `health` is above 0. */
  destroyable: DestroyableBehavior | null = null
  /**
   * The point an enemy aims at: a node at chest height under the root, which
   * stands at the feet. A turret or an AI tracks this.
   */
  aimTarget: BABYLON.TransformNode | null = null

  /** Hit points left (Infinity when `health` is 0, so nothing can hurt it). */
  get hp(): number {
    if (this.destroyable == null) return Infinity
    return this.owner?.combat.get(this.destroyable.combatId)?.hp.value ?? 0
  }

  /**
   * What a hit does by where it lands: a head shot hurts more than a hand.
   * Only hits that say where (a direct-hit round's `Cause.at`) are scaled; a
   * blast or a blow is the trunk.
   */
  hitScale: Record<HitRegion, number> = { head: 2.5, trunk: 1, limb: 0.5 }

  /**
   * When a press during a sword stroke restarts it, queues a follow-up or
   * chains at once, and when the blow lands, as fractions of the stroke
   * ([melee stroke](/melee-stroke/)).
   */
  strokeRules: StrokeRules = { ...STROKE_RULES }

  /**
   * Which part of the body a world point is on: the HEAD (round the head
   * bone), the TRUNK (close to the axis from the hips to the neck) or a LIMB
   * (anything else: arms out from the trunk, legs below the hips). Measured
   * from the head node, so a crouch moves the regions with it.
   */
  hitRegion(at: { x: number; y: number; z: number }): HitRegion {
    const root = this.mesh
    if (root == null) return 'trunk'
    const feet = root.getAbsolutePosition()
    const head =
      this.headNode?.getAbsolutePosition() ??
      feet.add(new BABYLON.Vector3(0, (this as any).eyeHeight || 1.6, 0))
    const tall = head.y - feet.y
    if (tall < 0.2) return 'trunk'
    // A person's head bone is about 1.6 m up; everything scales from that.
    const s = tall / 1.6
    const skull = { x: head.x, y: head.y + 0.08 * s, z: head.z }
    if (Math.hypot(at.x - skull.x, at.y - skull.y, at.z - skull.z) < 0.17 * s)
      return 'head'
    const t = (at.y - feet.y) / tall
    if (t < 0.5 || t > 1.05) return 'limb'
    // The axis from the hips (over the feet) to the neck (under the head).
    const u = (t - 0.5) / 0.5
    const ax = feet.x + (head.x - feet.x) * u
    const az = feet.z + (head.z - feet.z) * u
    return Math.hypot(at.x - ax, at.z - az) < 0.2 * s ? 'trunk' : 'limb'
  }

  /** Heal it by `amount`, up to its `health` (a first-aid kit, a potion; nothing once dead). */
  heal(amount: number): void {
    const d = this.destroyable
    if (d == null || this.halted) return
    this.owner?.combat.heal(d.combatId, amount)
  }

  /** Hurt this biped (no effect when `health` is 0 or it is already dead). */
  damage(amount: number, cause?: Cause): void {
    this.destroyable?.damage(amount, cause)
  }
  private _phaseLeft = 0

  /**
   * A fall that kills: the death clip where you landed, then halt (the clip
   * plays on; nothing moves the body), then a bubbling `crash` for
   * `<tosi-b3d-death>` or the game to answer.
   */
  private _dieFromFall(drop: number): void {
    this._fallDead()
    this._rumble('crash')
    this.dispatchEvent(
      new CustomEvent('crash', {
        bubbles: true,
        detail: { cause: 'fall', drop },
      })
    )
  }

  /** A buzz in the player's hands, when this biped is the player. */
  private _rumble(effect: RumbleName): void {
    if ((this as any).player) (this.owner as any)?.rumble?.(effect)
  }

  /** Down where it stands: the death clip, nothing more moves it. */
  private _fallDead(): void {
    this._airPhase = null
    this._hardLanding = false
    this._actionLeft = 0
    this._fallVel = 0
    this.diesInPlace = this._hasState('death')
    if (this.diesInPlace) {
      // Nothing else plays under a corpse: a one-shot leaves the loop it
      // started over running, and when the clip ended that loop stood the
      // body back up. The aim layer too: it plays its own copies, looping,
      // and a halted biped never updates it again.
      this._aimLayer?.stop()
      this._aimLayer?.dispose()
      this._aimLayer = null
      this._aimLayerKey = ''
      for (const g of this.entries?.animationGroups ?? []) g.stop()
      this.setAnimationState('death')
    }
    this.halt()
  }

  /**
   * A hit that lands: a blast knocks back, other hits take turns between
   * chest, stomach and head, so the same three hits never look alike. Not in
   * the air, in water or mid-climb, where a full-body clip would fight the
   * motion.
   */
  private _onHit(cause?: Cause): void {
    if (cause?.kind === 'blast' && this._hasState('hitKnockback')) {
      this.perform('hitKnockback')
      return
    }
    const region = cause?.at ? this.hitRegion(cause.at) : 'trunk'
    let clip = ['hitChest', 'hitStomach'][this._hits++ % 2]
    if (region === 'head') clip = 'hitHead'
    else if (region === 'limb' && cause?.at && this.mesh) {
      // Which side: the hit point against the body's right (facing +z, right is +x).
      const f = this.mesh.forward
      const p = this.mesh.getAbsolutePosition()
      const right = (cause.at.x - p.x) * f.z - (cause.at.z - p.z) * f.x
      clip = right > 0 ? 'hitShoulderR' : 'hitShoulderL'
    }
    this.perform(this._hasState(clip) ? clip : 'hitChest')
  }

  /**
   * Play a one-off clip (picking something up, opening a chest, a hit) and
   * stand still while it plays. Returns its length in seconds, or 0 when it
   * cannot play: the rig lacks the clip, or the biped is in the air, in water,
   * mid-climb or dead. For a game, an AI or a cutscene. `seconds` holds it
   * that long instead of the clip's length (a looping clip loops: talking for
   * as long as a line lasts).
   */
  perform(state: string, seconds?: number): number {
    if (this.halted || this._swimming || this._airPhase != null) return 0
    if (this._mantle != null) return 0
    const clip = this._clipSeconds(state)
    if (clip <= 0) return 0
    seconds = seconds != null && seconds > 0 ? seconds : clip
    this._actionClip = state
    this._actionLeft = seconds
    return seconds
  }

  /** Stop a `perform` early (a line cut short stops the talking). */
  endPerform(): void {
    this._actionLeft = 0
  }

  /** Health in the combat world, a chest-height aim point, once the model is in. */
  private _attachHealth(owner: B3d, height: number): void {
    const attrs = this as any
    this.aimTarget?.dispose()
    this.aimTarget = new BABYLON.TransformNode('biped-aim-target', owner.scene)
    this.aimTarget.parent = this.mesh!
    this.aimTarget.position.y = (height * 0.7) / (attrs.scale || 1)
    this.destroyable?.dispose()
    this.destroyable = null
    if (!(attrs.health > 0)) return
    // Set before anything can kill it: <tosi-b3d-death> reads it on `destroyed`.
    this.diesInPlace = this._hasState('death')
    const d = new DestroyableBehavior(
      owner,
      this,
      {
        capacity: attrs.health,
        regenRate: attrs.healthRegen || 0,
        regenDelay: attrs.healthRegenDelay,
        idBase: 'biped',
      },
      { meshOnDeath: 'keep', flash: false }
    )
    d.damageScale = (cause) =>
      cause?.at ? this.hitScale[this.hitRegion(cause.at)] ?? 1 : 1
    d.whenDamaged = (info) => {
      this._onHit(info.cause)
      this._rumble('hit')
      // For whoever drives it (an NPC brain turns on whoever hurt it).
      const region = info.cause?.at ? this.hitRegion(info.cause.at) : 'trunk'
      this.dispatchEvent(
        new CustomEvent('hurt', { detail: { ...info, region } })
      )
    }
    d.whenDestroyed = () => this._fallDead()
    d.attach()
    this.destroyable = d
  }

  /** The rig has this state AND the clip it names is loaded. */
  private _hasState(name: string): boolean {
    return this._clipSeconds(name) > 0
  }

  /**
   * How long an animation clip runs, in seconds — `0` if there is no such clip.
   *
   * `from`/`to` are FRAMES, so this needs the clip's own frame rate rather than
   * an assumed 60: a 24 fps export would otherwise read as two and a half times
   * too long and launch the character accordingly. `speedRatio` counts too,
   * since the biped scales playback by movement speed.
   */
  private _clipSeconds(name: string): number {
    /*
    Resolve the STATE name to its clip name first.

    States and clips are only the same string on a rig that happens to name its
    animations the way the biped names its states. Looking up `jump` directly
    found nothing on a rig whose clip is `Jump_Start`, so this returned 0, the
    start phase expired in the frame it began, and the takeoff never played.
    */
    const state = this.animationStates.find((st) => st.name === name)
    const clip = state?.animation ?? name
    const groups = this.entries?.animationGroups ?? []
    const g =
      groups.find((x) => x.name.replace(/^Clone of /, '') === clip) ??
      groups.find((x) => new RegExp(`(^|[^a-z])${clip}$`, 'i').test(x.name))
    if (g == null) return 0
    const fps = g.targetedAnimations[0]?.animation?.framePerSecond ?? 60
    const ratio = Math.abs(g.speedRatio) || 1
    return (g.to - g.from) / fps / ratio
  }
  private _sneakWas = false
  private _paceWas = false
  /*
  The pace now. Not written back to the \`pace\` attribute: setting an attribute
  re-renders the element, and an AbstractMesh's render puts the mesh back at
  its authored x, y, z (every click teleported you home). The attribute is the
  starting pace; a later change to it still applies.
  */
  private _pace: Pace = 'walk'
  private _paceAttr: Pace | null = null
  /** What pushing forward does now: 'walk', 'jog' or 'run'. */
  /** Where it is, and where it looks: along its aim, which a weapon up turns apart from the feet. */
  agentPose(): DriverPose | null {
    const pose = super.agentPose()
    if (pose == null) return null
    const aim = this.aimDirection
    return { ...pose, look: headingDeg(aim) }
  }

  /** On foot: an agent's `go` turns and walks, at these speeds. */
  agentGo(): WalkProfile {
    const a = this as unknown as {
      forwardSpeed: number
      runSpeed: number
      sneakSpeed: number
    }
    // Sneaking is slower and does not run.
    const walk = Number(a.forwardSpeed) * (this._sneaking ? a.sneakSpeed : 1)
    return this._sneaking
      ? { walk, run: walk, sprint: 0 }
      : { walk, run: Number(a.runSpeed), sprint: paceShare(this._pace) }
  }

  get currentPace(): Pace {
    return this._pace
  }
  /** The stance-change clip playing (`sneakEnter`/`sneakExit`), and its seconds left. */
  private _stanceClip = ''
  private _stanceLeft = 0
  /** Zoom 0..1, now integrated from the d-pad rather than read off a stick. */
  private _camZoom = 0
  private _waterEl:
    | {
        mesh?: BABYLON.TransformNode
        iceBearsAt?: (x: number, z: number) => boolean
      }
    | null
    | undefined
  /** Which side of weight-bearing ice we are on; see water-shore's `iceSide`. */
  private _iceSide: IceSide = 'none'

  /**
   * Surface height of the scene's water, or `null` if there is none.
   *
   * Looked up lazily and cached — `undefined` means "not asked yet", `null`
   * means "asked, no water", which is the common case and must cost nothing per
   * frame. Read from the MESH rather than the element's `y`: water is
   * viewer-centred and not origin-shifted, so the mesh is the honest answer.
   */
  private _waterSurfaceY(): number | null {
    if (this._waterEl === undefined) {
      this._waterEl =
        (this.owner?.querySelector('tosi-b3d-water') as B3dBiped['_waterEl']) ??
        null
    }
    const mesh = this._waterEl?.mesh
    return mesh ? mesh.absolutePosition.y : null
  }
  private xrCamZoom = 0.25 // 0 = closest, 1 = furthest

  animationStates = AnimState.buildList(
    { animation: 'idle', loop: true },
    { animation: 'walk', loop: true },
    { animation: 'sneak', loop: true },
    { animation: 'run', loop: true },
    { animation: 'climb', loop: true },
    { name: 'walkBackwards', animation: 'walk', backwards: true, loop: true },
    { animation: 'jump', loop: false },
    { animation: 'running-jump', loop: false },
    { animation: 'salute', loop: false },
    { animation: 'wave', loop: false, additive: true },
    { animation: 'tread-water', loop: true },
    { animation: 'swim', loop: true },
    { animation: 'talk', loop: true },
    { animation: 'look', loop: true },
    { animation: 'dance', loop: true },
    { animation: 'pickup', loop: false },
    { animation: 'pilot', loop: true }
  )

  /**
   * **How tall the body actually is, in the pose it is holding right now.**
   *
   * Returns the body's vertical extent relative to the root node — `bottom` is
   * how far BELOW the root the lowest point is, `height` the full span — or
   * `null` until a skinned mesh is available.
   *
   * This exists because the root node is only at the feet when the character is
   * STANDING. Measured on the Quaternius rig: `Idle_Loop` spans 0 → 1.78 above
   * the root, but `Swim_Idle_Loop` hangs the legs 1.37 m BELOW it and puts the
   * head just 0.24 m above. Treating the root as the feet therefore floated a
   * body that was not there and left the real head about 1.2 m under —
   * Tonio: *"the biped is much lower when treading water relative to the old
   * biped"*, which is exactly right and now measured rather than guessed.
   *
   * It also killed the `buoyancy` dial: getting that head out of the water
   * needed a submersion of 0.14, i.e. `buoyancy ≈ 7`, so raising it to 2 moved
   * the body and changed nothing anyone could see.
   *
   * **Measured, never authored.** A per-rig table of swim offsets would be the
   * obvious alternative and is the wrong shape — it is `_cover` painting by
   * another name (MOBILITY-DESIGN.md): a fact the geometry already knows, wired
   * by hand, silently wrong for the next animation set. Since the numbers here
   * come out of the pose itself, a Mixamo or Mocap rig with different
   * proportions floats correctly with no tuning.
   *
   * Cost is one CPU skinning pass per CLIP, cached forever after — not per
   * frame. `refreshBoundingInfo({applySkeleton:true})` is far too expensive to
   * run continuously.
   */
  private _poseExtent(): {
    bottom: number
    height: number
    head: number | null
  } | null {
    const node = this.entries?.rootNodes?.[0] as
      | BABYLON.TransformNode
      | undefined
    if (node == null || node.position == null) return null
    let lo = Infinity
    let hi = -Infinity
    for (const m of node.getChildMeshes()) {
      if (!m.skeleton || m.getTotalVertices() === 0) continue
      try {
        m.refreshBoundingInfo({ applySkeleton: true, applyMorph: true })
      } catch {
        // Older Babylon builds take a boolean here. A pose we cannot measure
        // must not throw — it falls back to the standing assumption.
        try {
          ;(m as any).refreshBoundingInfo(true)
        } catch {
          return null
        }
      }
      const bb = m.getBoundingInfo().boundingBox
      if (bb.minimumWorld.y < lo) lo = bb.minimumWorld.y
      if (bb.maximumWorld.y > hi) hi = bb.maximumWorld.y
    }
    if (!isFinite(lo) || !isFinite(hi) || hi <= lo) return null
    const scale = node.scaling?.y || 1
    return {
      bottom: (lo - node.position.y) / (scale || 1),
      height: (hi - lo) / (scale || 1),
      head: this._headOffset(node, scale || 1),
    }
  }

  /**
   * Height of the head bone above the root in the current pose, or `null` on a
   * rig with no findable head. See `_swimWaterline` for what it is for.
   */
  private _headOffset(
    node: BABYLON.TransformNode,
    scale: number
  ): number | null {
    for (const m of node.getChildMeshes()) {
      const bone = m.skeleton?.bones?.find((b) => /^head$/i.test(b.name))
      if (bone == null) continue
      return (bone.getAbsolutePosition(m).y - node.position.y) / scale
    }
    return null
  }

  /**
   * The extent for the clip currently playing, **averaged over a couple of
   * seconds** rather than sampled once, and cached per clip.
   *
   * Averaging is not polish, it is the difference between working and not. A
   * swim cycle is not a fixed shape: measured on `Swim_Fwd_Loop` (1.33 s), the
   * body's lowest point swings from −1.26 to −0.28 as the legs kick — nearly a
   * metre — and the head from −0.03 to +0.28. A single sample therefore lands
   * wherever the settle timer happens to fall, and since the waterline is
   * derived from `height / depth`, the shallow end of that swing produced a
   * buoyancy at the clamp and fired the swimmer out of the water. Tonio: *"I
   * seem to porpoise out of the water with a dead right stick"* — intermittent,
   * because it depended on the phase, which is exactly how it read.
   *
   * Returns the running mean while it accumulates, so the value is usable
   * immediately and merely gets better; it is committed to the cache once the
   * window closes.
   */
  private _currentPose(
    // Past the blend, so a pose is never measured mid-blend.
    settle = Math.max(0.25, Number(this.blendSeconds) + 0.1),
    window = 2,
    interval = 0.08
  ): { bottom: number; height: number; head: number | null } | null {
    const key = this.animationState?.animation ?? this.animationState?.name
    if (key == null) return null
    const hit = this._poseCache.get(key)
    if (hit != null) return hit
    if (this._poseAge < settle) return null
    let acc = this._poseAccum
    if (acc == null || acc.key !== key) {
      acc = this._poseAccum = {
        key,
        n: 0,
        bottom: 0,
        height: 0,
        head: 0,
        headN: 0,
        next: 0,
      }
    }
    // Spread the samples across the cycle rather than taking them back to back:
    // a skinning pass per frame for two seconds is a real cost, and adjacent
    // frames say almost the same thing anyway.
    if (this._poseAge >= acc.next) {
      acc.next = this._poseAge + interval
      const m = this._poseExtent()
      if (m != null) {
        acc.n++
        acc.bottom += m.bottom
        acc.height += m.height
        if (m.head != null) {
          acc.head += m.head
          acc.headN++
        }
      }
    }
    if (acc.n === 0) return null
    const mean = {
      bottom: acc.bottom / acc.n,
      height: acc.height / acc.n,
      head: acc.headN > 0 ? acc.head / acc.headN : null,
    }
    if (this._poseAge >= settle + window) this._poseCache.set(key, mean)
    return mean
  }

  /**
   * **Where the water should sit on this pose**, expressed as the buoyancy that
   * puts it there — a body rests at submersion `1 / buoyancy`, so the two are
   * the same statement.
   *
   * The anchor is the **head**, because that is what swimming IS: a swimmer
   * keeps their head at the surface, and does it by swimming rather than by
   * floating. That makes this a fact about the activity rather than about a
   * clip, so it holds for any humanoid rig — the head bone exists in all of
   * them — and needs no per-animation-set tuning.
   *
   * It also beats the two conventions it sits between, both of which we tried.
   * The root is not a reliable anchor because it means different things in
   * different clips (Tonio: *"the whole root means two completely different
   * things ... is quite problematic"*) — feet when standing, roughly waterline
   * when swimming. Taking it literally floated this rig at ARMPIT height, since
   * its root sits 73% up the treading pose: *"he's still floating way too
   * high."* Anchoring at the head instead puts the water at the neck with the
   * chin clear, which is what treading water looks like, and the same rule
   * leaves a front crawl's head breaking the surface.
   *
   * Falls back to the root convention on a rig with no head bone, and to a
   * plain physical ratio for a pose that does not hang below its root (i.e. a
   * standing one, where there is no waterline being declared at all).
   *
   * Clamped, because `height / depth` diverges as the depth approaches zero and
   * one mid-blend measurement would otherwise fire a swimmer out of the water.
   */
  private _swimWaterline(
    pose: { bottom: number; height: number; head: number | null } | null,
    riseMetres = 0
  ): number {
    if (pose == null || pose.bottom >= -0.01) return DEFAULT_BUOYANCY
    // Riding `riseMetres` higher is the same as the water sitting that much
    // lower on the body, which is the form the equilibrium wants.
    const waterline = (pose.head ?? 0) - riseMetres
    const submergedDepth = waterline - pose.bottom
    if (!(submergedDepth > 0.01)) return DEFAULT_BUOYANCY
    return Math.min(3, Math.max(1, pose.height / submergedDepth))
  }

  /**
   * **Look for a lip in front of the character.** Two rays: one forward at shin
   * height to find the face of the thing, one down from above the far side to
   * find what you would be standing on.
   *
   * Returns `null` when there is nothing to read. Everything it does return is
   * a MEASUREMENT — see `mantle.canMantle` for the decision, which is pure and
   * tested, and see MOBILITY-DESIGN for why a `_climbable` suffix would be a
   * bug rather than a shortcut.
   */
  private _readLedge(
    node: BABYLON.TransformNode,
    feetY: number,
    reach: number
  ): (LedgeReading & { surface: BABYLON.AbstractMesh | null }) | null {
    const scene = this.owner?.scene
    if (scene == null) return null
    const fwd = node.forward.clone()
    fwd.y = 0
    if (fwd.lengthSquared() < 1e-6) return null
    fwd.normalize()
    const filter = collidable((m) => m === node || !m.checkCollisions)

    /*
    1. Is there a face in front of us at all?

    SEVERAL heights, not one. A single shin-height ray is the obvious version
    and it is too fragile for real terrain: measured at a canal bank in the
    demo, the face existed only between 0.25 m and 1.25 m — undercut below,
    sloping away above — so a ray at 0.05 m passed clean underneath a wall the
    character was visibly stuck against, and the climb never even considered
    itself. Nothing was wrong except the height of one line.

    So sample up the reachable band and take the CLOSEST hit. That also handles
    the cases a fixed height cannot: overhangs, sloped banks, and a lip whose
    base is under water.
    */
    let face: BABYLON.PickingInfo | null = null
    let distance = Infinity
    let origin: BABYLON.Vector3 | null = null
    for (let h = 0.2; h <= reach; h += 0.4) {
      const from = new BABYLON.Vector3(
        node.position.x,
        feetY + h,
        node.position.z
      )
      const hit = scene.pickWithRay(
        new BABYLON.Ray(from, fwd, defaultMantleLimits.grabDistance),
        filter
      )
      if (!hit?.hit || hit.pickedPoint == null) continue
      const d = BABYLON.Vector3.Distance(from, hit.pickedPoint)
      if (d < distance) {
        distance = d
        face = hit
        origin = from
      }
    }
    if (face?.pickedPoint == null || origin == null) return null

    // 2. What is on top of it? Drop a ray just beyond the face, from above the
    //    highest we could possibly climb.
    const beyond = face.pickedPoint.add(fwd.scale(0.35))
    const top = scene.pickWithRay(
      new BABYLON.Ray(
        new BABYLON.Vector3(beyond.x, feetY + reach + 0.5, beyond.z),
        new BABYLON.Vector3(0, -1, 0),
        reach + 1
      ),
      filter
    )
    if (!top?.hit || top.pickedPoint == null) return null
    const height = top.pickedPoint.y - feetY

    // 3. Is there room to stand there, and floor to stand ON? A second drop
    //    further in distinguishes a ledge from the top of a fence.
    const inward = face.pickedPoint.add(fwd.scale(0.75))
    const landingHit = scene.pickWithRay(
      new BABYLON.Ray(
        new BABYLON.Vector3(inward.x, feetY + reach + 0.5, inward.z),
        new BABYLON.Vector3(0, -1, 0),
        reach + 1
      ),
      filter
    )
    const landing =
      landingHit?.hit &&
      landingHit.pickedPoint != null &&
      Math.abs(landingHit.pickedPoint.y - top.pickedPoint.y) < 0.3
        ? 0.75
        : 0
    const headHit = scene.pickWithRay(
      new BABYLON.Ray(
        top.pickedPoint.add(new BABYLON.Vector3(0, 0.05, 0)),
        new BABYLON.Vector3(0, 1, 0),
        defaultMantleLimits.clearance + 0.5
      ),
      filter
    )
    const headroom =
      headHit?.hit && headHit.pickedPoint != null
        ? headHit.pickedPoint.y - top.pickedPoint.y
        : defaultMantleLimits.clearance + 0.5

    return { height, distance, headroom, landing, surface: top.pickedMesh }
  }

  /**
   * Try to start a climb. Returns true if one began, in which case the caller
   * hands this frame over — a mantle owns the body until it finishes.
   */
  private _tryMantle(
    node: BABYLON.TransformNode,
    feetY: number,
    reach: number,
    stepUp: number
  ): boolean {
    const reading = this._readLedge(node, feetY, reach)
    if (reading == null) return false
    if (!canMantle(reading, { ...defaultMantleLimits, stepUp, reach }))
      return false

    const fwd = node.forward.clone()
    fwd.y = 0
    fwd.normalize()
    const from = node.position.clone()
    // Land far enough in that the character is standing ON the surface rather
    // than balanced on its edge.
    const to = new BABYLON.Vector3(
      from.x + fwd.x * (reading.distance + 0.6),
      from.y + reading.height,
      from.z + fwd.z * (reading.distance + 0.6)
    )

    const clip = mantleClip(
      reading.height,
      this.animationStates?.map((a: AnimState) => a.animation ?? a.name) ?? [],
      'jump'
    )
    this.setAnimationState(clip)
    // The clip's own length, so the climb retimes itself when the animation
    // set changes rather than needing a matching constant here.
    const dur = Math.max(0.4, Math.min(2.5, this._clipSeconds(clip) || 0.9))
    this._mantle = {
      t: 0,
      dur,
      from,
      to,
      surface: reading.surface,
      surfaceAt: reading.surface?.absolutePosition.clone() ?? null,
    }
    this._swimming = false
    this._fallVel = 0
    this._inAir = false
    return true
  }

  /**
   * The gun-ready version of a state, when there is one and the gun is up.
   *
   * Only `idle` has a full-body substitute — `Pistol_Idle_Loop` is a whole
   * stance, not a torso pose, and a character standing still with a weapon
   * stands DIFFERENTLY rather than standing normally with his arms edited. The
   * moving states keep their locomotion and take the aim pose as an upper-body
   * layer instead, because a walk cycle is still a walk cycle.
   */
  private _gunplayState(name: string): string {
    if (!this.gunplay && this._holdingWeapon) return this._meleeState(name)
    if (!this.gunplay) return name
    if (name !== 'idle') return name
    if (this._hasClip(this._clipOf('aimIdle'))) return 'aimIdle'
    /*
    SAY SO, ONCE, rather than quietly standing there.

    A rig without the gunplay clips degrades to its ordinary locomotion, which
    is the right behaviour and an awful diagnosis: the weapon appears in the
    hand, the aim works, the reticle moves, and the character simply does not
    change pose. Tonio hit exactly this and the cause was not the code at all —
    a browser holding a CACHED copy of `UAL1_core.glb` from before the clips
    were added to it. The CDN serves `immutable, max-age=31536000`, so an old
    copy is kept for a year and nothing about the page looks stale.

    "Weird it's working in electron but not chrome" is the signature, and it is
    worth recognising: a private Electron instance has no cache, so it fetched
    the new asset and the ordinary browser did not.
    */
    this._warnOnce(
      `b3d-biped: weapon raised, but ${this.url || 'this rig'} has no ` +
        `${this._clipOf(
          'aimIdle'
        )} — the character will aim in its walking pose. ` +
        `If the rig should have it, the asset is probably cached (hard-reload).`
    )
    return name
  }

  /** The clip a state plays (its name when it has no state). */
  private _clipOf(state: string): string {
    return (
      this.animationStates.find((st) => st.name === state)?.animation ?? state
    )
  }

  /**
   * Which clips the gunplay states play: `AIM_CLIPS.bow` for a bow, `.pistol`
   * (the default) for a gun. JS only; a game calls it when what is in hand
   * changes. A state whose clip the rig lacks is skipped as before.
   */
  setAimClips(clips: AimClips): void {
    let changed = false
    for (const st of this.animationStates) {
      const clip = clips[st.name as keyof AimClips]
      if (clip != null && st.animation !== clip) {
        st.animation = clip
        changed = true
      }
    }
    if (!changed) return
    // The layer and the stance pick the new clips on their next look.
    this._aimLayerKey = '\u0000'
    const now = this.animationState?.name
    if (now != null && now in clips) {
      this.animationState = undefined
      this.setAnimationState(now)
    }
  }

  private _warned = new Set<string>()
  private _warnOnce(message: string): void {
    if (this._warned.has(message)) return
    this._warned.add(message)
    console.warn(message)
  }

  private _hasClip(clip: string): boolean {
    const groups = this.entries?.animationGroups ?? []
    return groups.some((g) => g.name.replace(/^Clone of /, '') === clip)
  }

  /**
   * THE AIM POSE, layered on the upper body over whatever the legs are doing.
   *
   * [[aim]]'s `aimPoseWeights` picks it: three poses — up, level, down — chosen
   * by pitch, which is the shape the UAL pistol and bow sets both ship in. The
   * function has been exported and tested since the aim work landed and had no
   * caller; this is it.
   *
   * The dominant pose rather than a three-way blend, because `layerGroups`
   * splits ONE layer against one base and a true blend would mean three sets of
   * tiers rebuilt whenever the pitch moved. With a slew-limited aim the pose
   * changes rarely, and the tier rebuild is the expensive part — so the cheap
   * thing and the good-looking thing agree here.
   */
  private _aimLayer: LayeredAnimation | null = null
  private _aimLayerKey = ''

  private _updateAimLayer(): void {
    const skeleton = this.entries?.skeletons?.[0]
    const scene = this.owner?.scene
    if (skeleton == null || scene == null) return

    let layerClip = ''
    const shot = this._clipOf('shoot')
    if (this._shootFor > 0) {
      layerClip = shot
    } else if (this.gunplay) {
      const w = aimPoseWeights(this._aim.pitchDeg)
      layerClip = this._clipOf(
        w.up > w.level && w.up > w.down
          ? 'aimUp'
          : w.down > w.level
          ? 'aimDown'
          : 'aimLevel'
      )
    }
    const baseGroup = this.animationGroup
    const baseClip = baseGroup?.name.replace(/^Clone of /, '') ?? ''
    // The gun-ready idle IS the pose; layering one over it fights itself.
    if (layerClip !== shot && baseClip === this._clipOf('aimIdle')) {
      layerClip = ''
    }
    const key = layerClip === '' ? '' : `${baseClip}|${layerClip}`
    if (key === this._aimLayerKey) return
    this._aimLayerKey = key
    this._aimLayer?.stop()
    this._aimLayer?.dispose()
    this._aimLayer = null
    if (layerClip === '' || baseGroup == null) {
      // Back to plain locomotion — restart it, because the tiers were playing
      // in its place and it was left stopped.
      if (baseGroup != null && !baseGroup.isPlaying) {
        baseGroup.start(this.animationState?.loop ?? true)
      }
      return
    }
    const groups = this.entries?.animationGroups ?? []
    const layerGroup = groups.find(
      (g) => g.name.replace(/^Clone of /, '') === layerClip
    )
    if (layerGroup == null) return
    this._ease(baseGroup)
    this._ease(layerGroup)
    baseGroup.stop()
    this._aimLayer = layerOnUpperBody(scene, skeleton, baseGroup, layerGroup)
    this._aimLayer?.play(layerClip !== shot)
  }

  /*
  THE GUN POINTS WHERE THE AIM GOES, whatever the legs are doing. The aim
  poses are drawn standing; over a crouch they lean with its hips (the gun
  pointed 56° down at a level aim) and even standing it sat 11° low. So after
  the clips have posed the body, `aimSpine` turns the spine until the held
  weapon points along `aimDirection`. Eased in and out over `blendSeconds`.
  */
  private _aimIkObs: BABYLON.Nullable<BABYLON.Observer<BABYLON.Scene>> = null
  private _aimIkWeight = 0
  private _aimIkChain: BABYLON.TransformNode[] | null = null
  private _aimIkOf: BABYLON.Skeleton | null = null

  private _aimIk(scene: BABYLON.Scene): void {
    const skeleton = this.entries?.skeletons?.[0] ?? null
    const held = this._weapons().find((w) => w.socketed === true)?.mesh as
      | BABYLON.TransformNode
      | undefined
    const want = this.gunplay && held != null && !this._swimming ? 1 : 0
    const blend = Math.max(0, (this as any).blendSeconds ?? 0.25)
    const dt = sceneDelta(scene)
    this._aimIkWeight =
      blend > 0
        ? want > this._aimIkWeight
          ? Math.min(want, this._aimIkWeight + dt / blend)
          : Math.max(want, this._aimIkWeight - dt / blend)
        : want
    if (this._aimIkWeight <= 0 || skeleton == null || held == null) return
    if (this._aimIkOf !== skeleton) {
      this._aimIkOf = skeleton
      const node = (names: string[]) => {
        const bone = skeleton.bones.find((b) => names.includes(b.name))
        return bone?.getTransformNode() ?? null
      }
      const chain = [
        node(['spine_01', 'mixamorig:Spine', 'Spine']),
        node(['spine_02', 'mixamorig:Spine1', 'Spine1']),
        node(['spine_03', 'mixamorig:Spine2', 'Spine2']),
      ].filter((n): n is BABYLON.TransformNode => n != null)
      this._aimIkChain = chain.length > 0 ? chain : null
    }
    if (this._aimIkChain == null) return
    aimSpine(this._aimIkChain, held, this.aimDirection, {
      weight: this._aimIkWeight,
    })
    const weapon = this._weapons().find((w) => w.socketed === true)
    this._trackHands()
    this._shoulderGun(skeleton, held, weapon, this._aimIkWeight)
  }

  /*
  A LONG GUN IS SHOULDERED. No CC0 set has rifle clips, so a rifle plays the
  pistol's aim, which already holds the gun in both hands, and the arms are
  corrected after it: the gun turns about its stock so the barrel lies along
  the aim and the stock sits in the right shoulder's pocket, the right hand
  follows the grip there, and the left hand reaches the foregrip. Each hand is
  a two-bone reach (`reachLimb`). A long gun is a `rifle` by its class
  (`holdClassOf(meshName)`) or a model with a `_foregrip` node; its `_stock`
  and `_foregrip` nodes, when it has them, say where those are, else they are
  read off its shape. While it reloads the left hand is the clip's.
  */
  private _longGuns = new WeakMap<
    BABYLON.TransformNode,
    {
      model: string
      gun: { stock: BABYLON.Vector3; foregrip: BABYLON.Vector3 } | null
    }
  >()

  private _longGun(
    held: BABYLON.TransformNode,
    weapon: unknown
  ): { stock: BABYLON.Vector3; foregrip: BABYLON.Vector3 } | null {
    const meshName = String((weapon as { meshName?: string })?.meshName ?? '')
    // One launcher swaps its model in place (the playground's), so by name too.
    const known = this._longGuns.get(held)
    if (known?.model === meshName) return known.gun
    const named = (sfx: string) => findSuffixed(held, [sfx])
    const fore = named('_foregrip')
    let found: { stock: BABYLON.Vector3; foregrip: BABYLON.Vector3 } | null =
      null
    if (fore != null || holdClassOf(meshName) === 'rifle') {
      held.computeWorldMatrix(true)
      const inv = held.getWorldMatrix().clone().invert()
      const local = (n: BABYLON.TransformNode) =>
        BABYLON.Vector3.TransformCoordinates(
          n.computeWorldMatrix(true).getTranslation(),
          inv
        )
      const min = new BABYLON.Vector3(Infinity, Infinity, Infinity)
      const max = min.scale(-1)
      const meshes = held.getChildMeshes(false)
      if (held instanceof BABYLON.AbstractMesh) meshes.push(held)
      for (const m of meshes) {
        const box = m.getBoundingInfo().boundingBox
        const toHeld = m.computeWorldMatrix(true).multiply(inv)
        for (const c of box.vectors) {
          const v = BABYLON.Vector3.TransformCoordinates(c, toHeld)
          min.minimizeInPlace(v)
          max.maximizeInPlace(v)
        }
      }
      if (Number.isFinite(min.z)) {
        const g = named('_grip')
        const grip = g != null ? local(g) : BABYLON.Vector3.Zero()
        const muzzle = named('_muzzle')
        const bore = muzzle != null ? local(muzzle).y : (min.y + max.y) / 2
        const stock = named('_stock')
        found = {
          stock:
            stock != null
              ? local(stock)
              : new BABYLON.Vector3(
                  (min.x + max.x) / 2,
                  bore * 0.85 + grip.y * 0.15,
                  min.z
                ),
          foregrip:
            fore != null
              ? local(fore)
              : new BABYLON.Vector3(
                  (min.x + max.x) / 2,
                  grip.y + (bore - grip.y) * 0.75,
                  grip.z + (max.z - grip.z) * 0.45
                ),
        }
      }
    }
    this._longGuns.set(held, { model: meshName, gun: found })
    return found
  }

  private _armNodes: {
    of: BABYLON.Skeleton
    nodes: Record<string, BABYLON.TransformNode | null>
  } | null = null

  private _shoulderGun(
    skeleton: BABYLON.Skeleton,
    held: BABYLON.TransformNode,
    weapon: unknown,
    weight: number
  ): void {
    const gun = this._longGun(held, weapon)
    /*
    IN FIRST PERSON THE GUN IS IN YOUR HAND: where the tracked hand is, not in
    the shoulder's pocket, with the character's arm reaching to it. A bow is
    held in the left and drawn by the right, and stays as the clips have it.
    */
    const inHand =
      this._handAim != null &&
      this.cameraView === 'fpv' &&
      (weapon as { socket?: string })?.socket !== 'left-hand'
        ? this._handAt
        : null
    if ((gun == null && inHand == null) || weight <= 0) return
    if (this._armNodes?.of !== skeleton) {
      const node = (names: string[]) =>
        skeleton.bones
          .find((b) => names.includes(b.name))
          ?.getTransformNode() ?? null
      const side = (ual: string, mixamo: string) =>
        node([ual, `mixamorig:${mixamo}`, mixamo])
      this._armNodes = {
        of: skeleton,
        nodes: {
          upR: side('upperarm_r', 'RightArm'),
          loR: side('lowerarm_r', 'RightForeArm'),
          handR: side('hand_r', 'RightHand'),
          upL: side('upperarm_l', 'LeftArm'),
          loL: side('lowerarm_l', 'LeftForeArm'),
          handL: side('hand_l', 'LeftHand'),
          palmL: side('middle_01_l', 'LeftHandMiddle1'),
          thumbL: side('thumb_01_l', 'LeftHandThumb1'),
        },
      }
    }
    const { upR, loR, handR, upL, loL, handL, palmL } = this._armNodes.nodes
    if (upR == null || loR == null || handR == null) return
    if (upL == null || loL == null || handL == null) return
    const at = (n: BABYLON.TransformNode) => n.getAbsolutePosition().clone()
    const aim = this.aimDirection.clone().normalize()
    const level = new BABYLON.Vector3(aim.x, 0, aim.z)
    if (level.lengthSquared() > 1e-9) level.normalize()
    /*
    BLADED: the left shoulder leads, so the left hand reaches the foregrip.
    The pistol's aim squares the shoulders to the target or turns the left one
    back, which left a rifle's foregrip a forearm out of reach. The spine
    turns about the vertical, a share each, until the shoulder line is
    `BLADE` past square; the neck turns back so the head stays on the aim.
    */
    const chain = this._aimIkChain ?? []
    const line0 = at(upL).subtract(at(upR))
    line0.y = 0
    if (
      gun != null &&
      chain.length > 0 &&
      line0.lengthSquared() > 1e-9 &&
      level.lengthSquared() > 0
    ) {
      line0.normalize()
      const lateral = line0.subtract(
        level.scale(BABYLON.Vector3.Dot(line0, level))
      )
      if (lateral.lengthSquared() > 1e-9) {
        lateral.normalize()
        const BLADE = (35 * Math.PI) / 180
        const want = lateral
          .scale(Math.cos(BLADE))
          .add(level.scale(Math.sin(BLADE)))
        const cross = BABYLON.Vector3.Cross(line0, want)
        const angle =
          Math.atan2(cross.y, BABYLON.Vector3.Dot(line0, want)) * weight
        for (const bone of chain)
          turnAbout(bone, BABYLON.Axis.Y, angle / chain.length)
        const neck =
          skeleton.bones
            .find((b) => ['neck_01', 'mixamorig:Neck', 'Neck'].includes(b.name))
            ?.getTransformNode() ?? null
        if (neck != null) turnAbout(neck, BABYLON.Axis.Y, -angle)
        const top = chain[0].parent as BABYLON.TransformNode | null
        top?.computeWorldMatrix(true)
        for (const n of top?.getDescendants(false) ?? [])
          (n as BABYLON.TransformNode).computeWorldMatrix?.(true)
      }
    }
    const W = held.computeWorldMatrix(true).clone()
    const shoulderR = at(upR)
    const shoulderL = at(upL)
    const across = shoulderL.subtract(shoulderR)
    const width = across.length()
    if (width < 1e-6) return
    const right = across.scale(-1 / width)
    // The shoulder's pocket: in from the joint, a little forward and down.
    const pocket = shoulderR
      .add(across.scale(0.22))
      .add(level.scale(width * 0.2))
      .add(new BABYLON.Vector3(0, -width * 0.05, 0))
    // Turn the gun about its stock: the barrel along the aim, its top up.
    const fwd = W.getRow(2)!.toVector3().normalize()
    const q1 = new BABYLON.Quaternion()
    BABYLON.Quaternion.FromUnitVectorsToRef(fwd, aim, q1)
    const top = W.getRow(1)!.toVector3().normalize()
    const topNow = top.applyRotationQuaternion(q1)
    const flat = (v: BABYLON.Vector3) =>
      v.subtract(aim.scale(BABYLON.Vector3.Dot(v, aim)))
    const a = flat(topNow)
    const b = flat(BABYLON.Axis.Y)
    const turn = new BABYLON.Matrix()
    q1.toRotationMatrix(turn)
    if (a.lengthSquared() > 1e-9 && b.lengthSquared() > 1e-9) {
      const q2 = new BABYLON.Quaternion()
      BABYLON.Quaternion.FromUnitVectorsToRef(a.normalize(), b.normalize(), q2)
      const roll = new BABYLON.Matrix()
      q2.toRotationMatrix(roll)
      turn.multiplyToRef(roll, turn)
    }
    // ... and about the hand instead, when it is your hand that has it.
    const pivot =
      inHand != null
        ? at(handR)
        : BABYLON.Vector3.TransformCoordinates(gun!.stock, W)
    const seat = inHand ?? pocket
    const W2 = W.multiply(
      BABYLON.Matrix.Translation(-pivot.x, -pivot.y, -pivot.z)
    )
      .multiply(turn)
      .multiply(BABYLON.Matrix.Translation(seat.x, seat.y, seat.z))
    // The hand keeps its hold: the hand's place that puts the gun at W2.
    const H = handR.computeWorldMatrix(true)
    const H2 = H.multiply(W.clone().invert()).multiply(W2)
    const down = new BABYLON.Vector3(0, -1, 0)
    reachLimb(
      upR,
      loR,
      handR,
      H2.getTranslation(),
      down.add(right.scale(0.6)),
      {
        weight,
      }
    )
    setWorldRotation(handR, H2, weight)
    for (const n of handR.getDescendants(false))
      (n as BABYLON.TransformNode).computeWorldMatrix?.(true)
    if ((weapon as { reloading?: boolean })?.reloading === true) return
    if (gun == null) {
      // One-handed: the other hand is where your other hand is.
      if (this._otherHandAt != null)
        reachLimb(
          upL,
          loL,
          handL,
          this._otherHandAt,
          down.subtract(right.scale(0.6)),
          { weight }
        )
      return
    }
    const G = held.getWorldMatrix()
    const foregrip = BABYLON.Vector3.TransformCoordinates(gun.foregrip, G)
    /*
    THE LEFT PALM UNDER THE HANDGUARD, facing up into it, fingers across
    toward the far side. The hand's own frame is read from the clip (fingers
    from wrist to the middle knuckle, the palm's normal from the thumb), so
    no rig's bone axes are assumed, and the turn is the one that takes that
    frame onto the wanted one.
    */
    const thumbL = this._armNodes.nodes.thumbL
    const wrist = at(handL)
    const H0 = handL.computeWorldMatrix(true).clone()
    let turnL: BABYLON.Matrix | null = null
    let palmAt = BABYLON.Vector3.Zero()
    if (palmL != null && thumbL != null) {
      const fingers = at(palmL).subtract(wrist)
      const thumb = at(thumbL).subtract(wrist)
      const n0 = BABYLON.Vector3.Cross(thumb, fingers).normalize()
      const f0 = fingers.clone().normalize()
      const up = G.getRow(1)!.toVector3().normalize()
      const barrel = G.getRow(2)!.toVector3().normalize()
      const across = right.subtract(
        barrel.scale(BABYLON.Vector3.Dot(right, barrel))
      )
      const f1 = across.normalize().scale(0.8).add(barrel.scale(0.6))
      f1.subtractInPlace(up.scale(BABYLON.Vector3.Dot(f1, up))).normalize()
      const basis = (f: BABYLON.Vector3, n: BABYLON.Vector3) => {
        const side = BABYLON.Vector3.Cross(n, f).normalize()
        const m = BABYLON.Matrix.Identity()
        BABYLON.Matrix.FromXYZAxesToRef(f, n, side, m)
        return m
      }
      // n × f's triple product is n's part square to f.
      const from = basis(
        f0,
        BABYLON.Vector3.Cross(f0, BABYLON.Vector3.Cross(n0, f0)).normalize()
      )
      const to = basis(
        f1,
        BABYLON.Vector3.Cross(f1, BABYLON.Vector3.Cross(up, f1)).normalize()
      )
      turnL = from.clone().invert().multiply(to)
      // The palm's middle, just off the bones on the palm side.
      const palm = fingers.scale(0.5).add(n0.scale(width * 0.04))
      palmAt = BABYLON.Vector3.TransformNormal(palm, turnL)
    }
    reachLimb(
      upL,
      loL,
      handL,
      foregrip.subtract(palmAt),
      down.add(right.scale(-0.3)),
      {
        weight,
      }
    )
    if (turnL != null) {
      const p = H0.getTranslation()
      const H1 = H0.multiply(BABYLON.Matrix.Translation(-p.x, -p.y, -p.z))
        .multiply(turnL)
        .multiply(BABYLON.Matrix.Translation(p.x, p.y, p.z))
      setWorldRotation(handL, H1, weight)
    }
  }

  /** Seconds left of the one-shot fire pose. */
  private _shootFor = 0

  /*
  EVERY CLIP CHANGE IS EASED, not cut. Babylon's animation blending starts a
  clip from wherever each bone is now and eases it in, so standing to crouch,
  walk to run and the gun coming up all move rather than pop. It is set on the
  ANIMATIONS (an AnimationGroup passes it down), which the upper-body layer's
  tiers share, so the layer is eased too.

  Babylon's `blendingSpeed` is a step PER FRAME, so a fixed value is slower the
  slower the frame rate (0.2 took 300 ms at 20 fps). `_paceBlends` resets it
  from each frame's dt so a blend takes `blendSeconds` at any frame rate.
  `_currentPose` waits past it, so a pose is not measured mid-blend.
  */
  private _eased = new Set<BABYLON.AnimationGroup>()
  private _blendStep = 0

  private _ease(group: BABYLON.AnimationGroup | null | undefined): void {
    if (group == null || this._eased.has(group)) return
    this._eased.add(group)
    group.enableBlending = true
    group.blendingSpeed = this._blendStep || 0.2
  }

  private _paceBlends(dt: number): void {
    const seconds = Number(this.blendSeconds)
    const step = seconds > 0 ? Math.min(1, dt / seconds) : 1
    // Only when it moves noticeably: the setter walks every animation.
    if (Math.abs(step - this._blendStep) < this._blendStep * 0.1) return
    this._blendStep = step
    for (const group of this._eased) group.blendingSpeed = step
  }

  /**
   * The melee version of a state: a swing in progress takes the whole body
   * while on the ground (not mid-jump, swimming or climbing), and standing
   * still is on guard. A rig without the clips keeps its own states.
   */
  private _meleeState(name: string): string {
    if (this._stroke.t != null && MELEE_GROUND.has(name)) return 'meleeAttack'
    if (name === 'idle' && this._hasClip('Sword_Idle')) return 'meleeIdle'
    return name
  }
  /** The sword stroke's clock (melee-stroke). */
  private _stroke: StrokeState = idleStroke()
  private _swing(input: ControlInput, dt: number): void {
    const trigger =
      !this.gunplay && this._holdingWeapon && (input.shoot ?? 0) > 0.5
    if (trigger && !this._hasClip('Sword_Attack')) {
      this._warnOnce(
        `b3d-biped: melee attack, but ${this.url || 'this rig'} has no ` +
          `Sword_Attack clip. If it should, the asset is probably cached.`
      )
      return
    }
    const { state, start, hit } = strokeStep(
      this._stroke,
      { trigger, dt, duration: this._clipSeconds('Sword_Attack') || 1 },
      this.strokeRules
    )
    this._stroke = state
    // A stroke started over one in progress plays again from its start,
    // blended from the pose it was in rather than jumping.
    if (start && this.animationState?.name === 'meleeAttack') {
      const group = this.animationGroup
      if (group != null) {
        group.stop()
        group.start(false, 1, group.from, group.to)
      }
    }
    if (hit) this._strike()
  }

  /** The blow lands: hurt what is in reach and in front. */
  private _strike(): void {
    const mesh = this.mesh
    const scene = this.owner?.scene
    if (mesh == null || scene == null) return
    const me = mesh.getAbsolutePosition()
    const own = this.destroyable
    const candidates = liveDestroyables(scene)
      .filter(({ behavior }) => behavior !== own)
      .map(({ behavior, mesh: m }) => {
        const at = m.getAbsolutePosition()
        return { item: { behavior, at }, x: at.x, z: at.z }
      })
      .filter(({ item }) => Math.abs(item.at.y - me.y) < 2)
    const f = mesh.forward
    const heading = (Math.atan2(f.x, f.z) * 180) / Math.PI
    const hits = meleeTargets(me, heading, candidates, {
      reach: Number((this as any).meleeReach) || 1.8,
      arc: Number((this as any).meleeArc) || 120,
    })
    if (hits.length) this._rumble('blow')
    for (const { behavior } of hits)
      behavior.damage(Number((this as any).meleeDamage) || 0, {
        by: this.id || 'player',
        // No point given: a blow is a trunk hit (see hitScale).
        kind: 'direct',
      })
  }

  /** The index of the rig's clip named `animation` (exact name first). */
  private _clipIndex(animation: string): number {
    const groups = this.entries?.animationGroups ?? []
    const clipName = (n: string) => n.replace(/^Clone of /, '')
    const idx = groups.findIndex((g) => clipName(g.name) === animation)
    return idx >= 0 ? idx : groups.findIndex((g) => g.name.endsWith(animation))
  }

  private _playableFor: unknown = null
  private _playableCache = new Map<AnimState, AnimState>()
  /** A state as this rig plays it: its fallback where the rig lacks its clip. */
  private _playable(state: AnimState): AnimState {
    if (this._playableFor !== this.entries) {
      this._playableFor = this.entries
      this._playableCache.clear()
    }
    let clip = this._playableCache.get(state)
    if (clip == null) {
      const fb = state.fallback
      clip =
        fb != null &&
        this._clipIndex(state.animation) < 0 &&
        this._clipIndex(fb.animation) >= 0
          ? fb
          : state
      this._playableCache.set(state, clip)
    }
    return clip
  }

  /**
   * The speed ratio for a state at `travel` metres per second: matched to
   * the ground its clip covers where it says, else `otherwise`.
   */
  private _clipRate(name: string, travel: number, otherwise: number): number {
    const state = this.animationStates.find((st) => st.name === name)
    const mps = state != null ? this._playable(state).metresPerSecond : null
    return mps != null ? clipRate(travel, mps) : otherwise
  }

  setAnimationState(name: string, speed = 1) {
    name = this._gunplayState(name)
    // A swing and the guard play at their own speed, not the gait's.
    if (name === 'meleeAttack' || name === 'meleeIdle') speed = 1
    if (name == null) {
      throw new Error('setAnimationState failed, no animation name specified.')
    }
    if (
      this.animationState?.name === name ||
      this.animationState?.animation === name
    ) {
      // Babylon plays a clip backwards with a NEGATIVE ratio: a positive one
      // here turned a backwards state forwards from its second frame on.
      const back = this._playable(this.animationState).backwards
      this.animationGroup!.speedRatio = back ? -speed : speed
      return
    }
    if (this.entries == null) return
    // A new clip means a new pose; it must settle before it can be measured.
    this._poseAge = 0

    const newState = this.animationStates.find(
      (state) => state.name === name || state.animation === name
    )
    if (newState == null) {
      console.error(`setAnimationState: no state named "${name}"`)
      return
    }
    /*
    EXACT NAME FIRST, suffix only as a fallback.

    The lookup was `g.name.endsWith(animation)`, and a suffix match is ambiguous
    the moment one clip's name ends with another's. Quaternius exposes it
    immediately — asking for `Idle_Loop` played `Crouch_Idle_Loop`, because that
    ends with it and sorts earlier — but it was already latent in the stock set:
    `running-jump` ends with `jump`, so `setAnimationState('jump')` could match
    the running jump depending on array order.

    Babylon prefixes cloned groups with "Clone of ", so exactness has to be
    measured after stripping that. The suffix fallback stays for rigs whose
    exporter added some other prefix — permissive when it must be, precise when
    it can be.
    */
    const clip = this._playable(newState)
    const idx = this._clipIndex(clip.animation)
    if (idx === -1) {
      console.error(
        `setAnimationState: could not find animation "${clip.animation}"`
      )
      return
    }
    this.animationState = newState
    const loop = clip.loop
    const additive = clip.additive
    if (loop) {
      for (const ag of this.entries.animationGroups) {
        ag.stop()
      }
    }
    const animationGroup = this.entries.animationGroups[idx]
    this._ease(animationGroup)
    if (clip.backwards) {
      animationGroup.start(
        loop,
        speed,
        animationGroup.to,
        animationGroup.from,
        additive
      )
    } else {
      animationGroup.start(
        loop,
        speed,
        animationGroup.from,
        animationGroup.to,
        additive
      )
    }
    this.animationGroup = animationGroup
  }

  getCameraTarget(): BABYLON.Node | null {
    return this.entries?.rootNodes[0] ?? null
  }

  applyInput(input: ControlInput, dt: number) {
    if (this.entries == null) return
    const attrs = this as any
    this._poseAge += dt

    /*
    GROUND NOT BUILT YET IS NOT A CLIFF. A streaming terrain builds its tiles
    over many frames, and on a headset people loaded before the ground under
    them and fell through the world into the sea. Until there is ground here
    (or the terrain says none is coming), stand still.
    */
    {
      const at = (this.entries.rootNodes[0] as BABYLON.TransformNode).position
      if (this.owner?.groundPending?.(at.x, at.z)) {
        this._fallVel = 0
        return
      }
    }
    input = this._aimByHand(input, dt)

    /*
    A CLIMB IN PROGRESS OWNS THE BODY.

    Advance it and take the frame. It is time-boxed by the clip and always
    ends, so there is nothing to be stuck in — the property MOBILITY-DESIGN
    insists on for cover, and the reason this is a committed transition rather
    than a mode.
    */
    if (this._mantle != null) {
      const m = this._mantle
      m.t += dt / m.dur
      const node = this.entries.rootNodes[0] as BABYLON.TransformNode
      const p = mantlePath(
        m.from,
        m.to,
        m.t,
        CLIMB_PHASE.riseEnds,
        CLIMB_PHASE.moveStarts,
        CLIMB_PHASE.riseStarts
      )
      node.position.set(p.x, p.y, p.z)
      /*
      THE LEDGE MAY BE MOVING. The landing spot was measured when the climb
      began; a lift keeps rising for the second the climb takes, and arriving
      where its deck used to be put the body through the deck, waist deep,
      to be squeezed out slowly by the collider (Tonio: "a bit
      embarrassing"). So the landing travels with the thing being climbed,
      eased in with the rise so the start of the path stays where the feet are.
      */
      if (m.surface != null && m.surfaceAt != null && !m.surface.isDisposed()) {
        const moved = m.surface.absolutePosition.subtract(m.surfaceAt)
        const rise = m.to.y - m.from.y
        const k = Math.abs(rise) > 1e-3 ? (p.y - m.from.y) / rise : m.t
        node.position.addInPlace(moved.scaleInPlace(k))
      }
      if (m.t >= 1) {
        this._mantle = null
        this._fallVel = 0
      }
      return
    }

    /*
    WEAPON UP / DOWN (edge-detected), and it must be read BEFORE `shoot`, or
    the frame you raise the gun is a frame the trigger already means "fire" to
    the mapping and "sprint" to us.
    */
    const weaponPressed = (input.weapon ?? 0) > 0.5
    if (weaponPressed && !this.weaponWasPressed) {
      // A game that owns where the weapon IS (an inventory: on the hip, in
      // the hand) answers the button itself, and calls setGunplay.
      if (this.whenWeapon) this.whenWeapon(!this.gunplay)
      else this.setGunplay(!this.gunplay)
    }
    this.weaponWasPressed = weaponPressed
    /*
    RE-ASSERT IT, because a weapon arrives LATE. `b3d-launcher` loads its model
    a frame or more after the biped starts running, and `_weapons()` caches for
    half a second on top — so a weapon that did not exist when the mode was last
    set would come up visible on a holstered character and stay that way until
    someone toggled twice.
    */
    this._showWeapons(this.gunplay)
    /*
    A CROUCH HAS TO SHRINK THE BODY, not just the pose.

    The collision capsule was set once in `setupMesh` and never changed, so
    crouching lowered the camera and the animation and left a standing-sized
    body behind — you could not fit anywhere you could not already stand.
    Tonio, wedged on a ledge: "when I stepped onto the shelf I just got
    completely stuck (even when crouched — looks like I am still colliding as if
    I were standing)."

    Cheap and exact: the capsule's half-height IS the thing a crouch changes, and
    the offset has to follow it or the feet leave the floor.

    (Cover is unaffected and was right all along — `exposure` takes a STANCE and
    measures the silhouette with rays, so it never consulted the capsule. Worth
    saying because the same symptom would be expected from both.)
    */
    if (this.mesh?.ellipsoid != null) {
      const half = this._sneaking ? CROUCH_HALF : STAND_HALF
      if (this.mesh.ellipsoid.y !== half) {
        this.mesh.ellipsoid.y = half
        this.mesh.ellipsoidOffset.y = half + STEP_OFFSET
      }
    }
    if (this.gunplay) this._aimWeapons()

    // Camera toggle on the view button (edge-detected).
    const viewPressed = input.view > 0.5
    if (viewPressed && !this.viewWasPressed) {
      // Their choice from here: stop second-guessing it when the wall clears.
      this._camForcedFpv = false
      this.setCameraView(this.cameraView === 'chase' ? 'fpv' : 'chase')
    }
    this.viewWasPressed = viewPressed

    /*
    NO HEAD IN FIRST PERSON. Whatever the eye offset, a sprint or a stroke
    swings the head through the view: the back and underside of your own skull
    filled the screen as you ran. Every first-person game hides it, and the
    standard way is to collapse the head BONE, which takes the head's geometry
    with it and leaves the arms and body (you still see your hands swim). Set
    every frame, after the clips have had their say; restored out of first
    person. The cost is a headless shadow while you are in it.
    */
    if (this.headNode != null) {
      const k = this.cameraView === 'fpv' ? 0.001 : 1
      if (this.headNode.scaling.x !== k) this.headNode.scaling.setAll(k)
    }
    // First-person camera tracks the head node — so it doesn't fall behind the
    // head when walking, or float above it when crouching. Orientation stays
    // root-aligned (yaw only) to avoid the head's animation bob/rotation. Flat
    // only; in VR the rig anchors to getHeadPosition().
    if (
      this.cameraView === 'fpv' &&
      this.fpvCamera != null &&
      this.mesh != null &&
      !this.owner?.xrActive
    ) {
      // The extra `eyeForward` along the head too (see getHeadPosition).
      const eye = this.getHeadPosition(attrs.eyeForward)
      this.fpvCamera.parent = null
      if (eye != null) {
        /*
        AHEAD OF THE SKULL, or you see your own face when you walk.

        The camera is built at `(0, eyeHeight, 0.15)` — with a forward offset —
        and then this per-frame path overwrote it with the raw head position and
        threw the 0.15 away. So the eye sat ON the head bone, 0.134 from its
        origin, and the face swung through the near plane on every step. That is
        the reason the body used to be hidden outright in first person.

        Offsetting forward is better than raising `minZ` to clip the head, which
        was the obvious alternative: the near plane applies to the WHOLE WORLD,
        so a plane far enough out to swallow a skull also lets you see through
        any wall you stand against — and standing against walls is most of what
        this arena is for.
        */
        this.fpvCamera.position.copyFrom(eye)
      }
      const f = this.mesh.forward
      /*
      AND IT PITCHES. It used to be yaw only — `rotation.set(0, yaw, 0)` — so in
      first person you could not look up or down AT ALL, which is a strange
      thing to discover about a first-person view and stranger still on a page
      about shooting.

      Tonio's rule: *"If you're in first person, aim is your right stick / mouse
      look."* So the camera takes the same `_lookPitch` the aim does, and the two
      are the same direction by construction rather than by agreement. Babylon's
      `rotation.x` is positive DOWN and `_lookPitch` is positive UP, which is the
      one sign to get right.

      Roll stays zero deliberately: the head bob is in the eye POSITION, and
      rolling the view with it is how you make people ill.
      */
      this.fpvCamera.rotation.set(
        -this._lookPitch * DEG_TO_RAD,
        Math.atan2(f.x, f.z),
        0
      )
    }

    /*
    SNEAK IS A TOGGLE ON LAND AND A HELD CONTROL IN WATER.

    Tonio's call, and it is the right one for both: sneaking is a stance you
    adopt for a while, so holding a bumper the whole time is a chore — but
    diving is a thing you do continuously, and a toggle you have to remember the
    state of while your head is under is worse than useless. Same button, and
    the medium decides which verb it is.

    The edge is tracked rather than the level, so the toggle flips once per
    press. Leaving the water does NOT clear the flag: you sneak out of the sea
    if you were sneaking when you went in, which is the least surprising thing.
    */
    const sneakDown = (input.sneak ?? 0) > 0.5
    if (!this._swimming && sneakDown && !this._sneakWas) {
      this._sneaking = !this._sneaking
      /*
      A TRANSITION CLIP if the states name one (`sneakEnter` / `sneakExit`,
      none by default); a blend otherwise. Such clips are drawn standing
      still, so they play only while you are at rest (see the idle branch
      below); moving, the stance change is the ordinary blend between loops.
      */
      const clip = this._sneaking ? 'sneakEnter' : 'sneakExit'
      this._stanceClip = this.animationStates.some((st) => st.name === clip)
        ? clip
        : ''
      this._stanceLeft = this._stanceClip
        ? this._clipSeconds(this._stanceClip)
        : 0
    }
    this._sneakWas = sneakDown
    // THE PACE: a left-stick click cycles walk, jog, run (GTA VI's way).
    const paceDown = (input.gait ?? 0) > 0.5
    if (attrs.pace !== this._paceAttr) {
      this._paceAttr = attrs.pace
      this._pace = attrs.pace
    }
    if (paceDown && !this._paceWas) this._pace = nextPace(this._pace)
    this._paceWas = paceDown
    this._stanceLeft = Math.max(0, this._stanceLeft - dt)
    this._paceBlends(dt)

    // A hard landing holds you where you landed while it plays.
    this._actionLeft = Math.max(0, this._actionLeft - dt)
    const speed =
      (this._hardLanding && this._airPhase === 'land') || this._actionLeft > 0
        ? 0
        : input.forward
    /*
    STRAFING IS OPTIONAL, AND OFF BY DEFAULT.

    Tonio: *"I've decided I hate strafing both on principle and specifically the
    way its animated by quaternius."* Two objections and they are worth keeping
    apart, because only one of them is about this rig: sidestepping is a shooter
    idiom that reads oddly on a character who is supposed to move like a person,
    and the lateral clips are the weakest in the set. The first outlives the
    animation library.

    With it off, BOTH sticks turn you — the left while moving or not, the right
    without moving — so nothing is lost from the control surface and the
    sidestep clips simply never play. Summed and clamped rather than picked
    between, so using both at once is not a fight.
    */
    // (With a view of its own, the turn has been taken out already.)
    const strafeIsTurn = isOff((this as any).strafing) && this._viewYaw == null
    const rotation = strafeIsTurn
      ? Math.max(-1, Math.min(1, (input.turn ?? 0) + (input.strafe ?? 0)))
      : input.turn
    const sprint = this._sneaking
      ? 0
      : Math.max(input.sprint, paceShare(this._pace))
    const sprintSpeed = speed * sprint
    const walk = this._sneaking
      ? attrs.forwardSpeed * attrs.sneakSpeed
      : attrs.forwardSpeed
    const totalSpeed =
      speed * walk + sprintSpeed * (attrs.runSpeed - attrs.forwardSpeed)
    // Backwards, metres per second (sneaking slows it as it does forwards).
    const backTravel =
      speed < 0
        ? -speed * attrs.backwardSpeed * (this._sneaking ? attrs.sneakSpeed : 1)
        : 0

    /*
    LOOK — the right stick, and the reason swimming had no aim on a flat screen.

    Persistent, not sprung: a character's camera is how you look AROUND, so it
    stays where you put it. (The aircraft's springs back because there it is a
    glance off the flight path, which is a different job with the same stick.)

    A `FollowCamera` has no pitch of its own; it looks at its locked target from
    `heightOffset` above and `rotationOffset` around. So pitch is height — raise
    the camera and it looks down — which is exactly the third-person behaviour
    and needs no second camera type.
    */
    /*
    WHILE SWIMMING, LEVEL IS THE RESTING STATE.

    Persistent look is right on land — you look around and it stays where you
    put it. In the water it is a trap, because the swim aim IS the look pitch:
    aim down once to dive and you are aimed down forever, so every stroke digs
    deeper and getting back out means holding the stick up for a second and a
    half against the 70° clamp. Tonio: "trying to go up from on the surface is a
    big issue but I can't get out of the water now."

    So while swimming the pitch springs back to level when the stick is
    released. Push up to climb, push down to dive, let go to swim flat — and
    buoyancy then does the rest, which is the behaviour that makes surfacing
    automatic instead of a manoeuvre. Yaw does NOT spring: turning is turning,
    in or out of the water.

    In a headset none of this applies: your neck already returns to level, and
    the aim comes from your head rather than from here.
    */
    if (this._swimming && Math.abs(input.lookY ?? 0) < 0.08) {
      this._lookPitch *= Math.exp(-3 * dt) // frame-rate independent
      if (Math.abs(this._lookPitch) < 0.5) this._lookPitch = 0
    }
    // Inverted in BOTH media, deliberately: it is one control and it should not
    // change sense when you get your feet wet. (Tried land-only; Tonio's call
    // is that consistency wins, and the head-underwater problem was elsewhere.)
    const lookYSign = isOff(attrs.invertLookY) ? 1 : -1
    /*
    AIM DOWN SIGHTS — what `input.aim` (left trigger, or Q) actually does.

    It arrived in the mapping correctly and nothing consumed it, so pressing it
    did nothing at all. Tonio: "I can't aim with q."

    Three things, and they are the three things ADS mechanically IS, rather than
    a pose: the view narrows, the camera comes in over the shoulder, and the
    look SLOWS DOWN. The last one is the one people feel without naming — a
    precision aim that swings at walking-around speed is not a precision aim,
    and halving the rate is worth more than the zoom.

    Held, not toggled — the opposite of the weapon mode above, and deliberately:
    a mode you hold is one you leave by relaxing, which is what you want for
    something you do for a second and a half at a time.

    Eased rather than snapped, because a hard cut to a narrow FOV is a flinch.
    */
    // AIMING IS FINER: a nudge fine-tunes (the curve), and the sight drags
    // across a target rather than skating off it (the friction).
    const assist = this.gunplay ? this._aimFriction(Number(attrs.aimAssist)) : 1
    const aimStick = (v: number) =>
      this.gunplay ? stickCurve(v, Number(attrs.aimCurve) || 1) * assist : v
    const adsWant = this.gunplay && (input.aim ?? 0) > 0.3 ? 1 : 0
    this._ads += (adsWant - this._ads) * Math.min(1, dt * 8)
    this._lookPitch = Math.max(
      -attrs.maxLookPitch,
      Math.min(
        attrs.maxLookPitch,
        this._lookPitch +
          aimStick(input.lookY ?? 0) *
            lookYSign *
            attrs.lookRate *
            // Slower with the sights up — the half of ADS you feel most.
            (1 - 0.5 * this._ads) *
            dt
      )
    )
    {
      const cam = this.cameraView === 'fpv' ? this.fpvCamera : this.camera
      if (cam != null) {
        // A narrower view, eased. 0.8 rad ≈ 46° is the Babylon default; 0.55
        // ≈ 31° is a modest scope rather than a sniper's.
        cam.fov = 0.8 - 0.25 * this._ads
      }
    }
    if (this.camera instanceof BABYLON.FollowCamera) {
      const desiredRadius =
        lerp(
          attrs.cameraMinFollowDistance,
          attrs.cameraMaxFollowDistance,
          Math.max(0, Math.min(1, this._camZoom))
        ) *
        // Over the shoulder with the sights up. Multiplied rather than set, so
        // it composes with the player's own zoom instead of overriding it.
        (1 - 0.45 * this._ads)
      this._camZoom = Math.max(
        0,
        Math.min(1, this._camZoom + (input.cameraZoom ?? 0) * dt)
      )
      // Straight behind the body. The right stick turns the CHARACTER now, so
      // the camera has no yaw of its own and cannot end up pointing somewhere
      // the character is not — which is the failure mode an orbiting
      // third-person camera has and a GTA-style one does not.
      this.camera.rotationOffset = 180
      /*
      Pitch as height: +look is up, which means the camera drops BELOW the
      subject to look up at it, so the offset runs the other way.

      ⚠️ CLAMPED, or looking up buries the camera and you get thrown into first
      person. `tan` runs away near the limit — at the 70° the look allows, this
      asks for the camera roughly 1.4 radii UNDERGROUND. The obstruction ray then
      hits the floor, `forceFirstPerson` correctly concludes there is nowhere to
      stand, and you are in first person staring at the sky with no idea why.
      Tonio: "if you arrow key into 'first person' view you end up staring at the
      sky."

      Measured before the clamp: chase at pitch 20, FORCED to fpv by pitch 43,
      and stuck there at 70. The first-person fallback was doing its job on a
      request that should never have been made.

      So the request is bounded instead. `minHeight` keeps the camera above the
      subject's feet, which is all that is needed to keep the ray out of the
      ground, and looking further up simply stops lowering the camera rather than
      changing the view mode underneath you.
      */
      const pitchDrop =
        Math.tan((-this._lookPitch * Math.PI) / 180) * desiredRadius * 0.5
      const desiredHeight = Math.max(
        attrs.cameraMinHeight,
        attrs.cameraHeightOffset + pitchDrop
      )
      const camNode = this._rootNode()

      /*
      PUT THE CAMERA SOMEWHERE IT IS ALLOWED TO BE.

      The comment this replaces already knew the answer: "a floor is the cheap,
      always-correct half of the fix; the thorough version raycasts from the
      subject to the camera and pulls in… which also handles walls rather than
      just terrain." This is that, plus the two things it did not anticipate —
      a first-person fallback when there is nowhere to stand, and the medium
      band, which is the same correction wearing different clothes.

      One ray per frame. The rules are in `camera-fit.ts`, which is pure, so what
      is here is the measurement and the application.
      */
      // No rig yet (the GLB is still loading) means nothing to measure from, so
      // the camera keeps what it was asked for rather than being corrected
      // against a subject that is not there.
      const fit = fitChase(
        { distance: desiredRadius, height: desiredHeight },
        this._camFit,
        {
          hit:
            camNode != null
              ? this._cameraObstruction(camNode, desiredRadius, desiredHeight)
              : Infinity,
          dt,
          subjectY: camNode?.absolutePosition.y ?? 0,
          band: this._cameraBand(),
        },
        {
          min: attrs.cameraMinFollowDistance * 0.35,
          minHeight: attrs.cameraMinHeight,
        }
      )
      this._camFit = fit
      this.camera.radius = fit.distance
      this.camera.heightOffset = fit.height
      /*
      SNAP IN MEANS THE CAMERA, not its goal. Babylon's follow camera eases
      toward where it is told to be, so a wall arriving in a doorway left it
      trailing through the wall, and a turn in a small room swung it round
      outside the walls. Pulled in, or with a wall between it and you, it is
      put where it should be.
      */
      const look = this.camera.lockedTarget as BABYLON.TransformNode | null
      if (look != null && camNode != null) {
        const at = look.getAbsolutePosition()
        const off = this.camera.position.subtract(at)
        const flat = Math.hypot(off.x, off.z)
        const pulledIn =
          fit.distance < desiredRadius - 0.05 && flat > fit.distance + 0.05
        /*
        A NEW CAMERA STARTS IN ITS SEAT, and so does one whose subject moved
        further in a frame than anyone walks (put somewhere). Eased, it was
        made at the origin a few frames before the scene was shown and flew
        twenty metres to its seat in view.
        */
        const subject = camNode.getAbsolutePosition()
        const seat =
          this._camSubjectAt == null ||
          BABYLON.Vector3.Distance(subject, this._camSubjectAt) > 5
        if (this._camSubjectAt == null) this._camSubjectAt = subject.clone()
        else this._camSubjectAt.copyFrom(subject)
        if (
          seat ||
          pulledIn ||
          this._seenThroughWall(at, this.camera.position)
        ) {
          const back = camNode.forward.scale(-fit.distance)
          this.camera.position.set(
            at.x + back.x,
            at.y + fit.height,
            at.z + back.z
          )
        }
      }

      /*
      NOWHERE SAFE: GO FIRST PERSON. Tonio's call, and what every third-person
      camera that works does — the alternatives are a camera inside a wall
      showing the inside of the world, or one jammed against a shoulder blade.

      `_camForcedFpv` remembers that WE did it, so clearing the obstruction
      returns the player to the view they chose rather than to a default; and a
      manual toggle while forced drops the flag, because after that the choice
      is theirs again.
      */
      if (fit.firstPerson && this.cameraView === 'chase') {
        this._camForcedFpv = true
        this.setCameraView('fpv')
      } else if (!fit.firstPerson && this._camForcedFpv) {
        this._camForcedFpv = false
        this.setCameraView('chase')
      }
    }

    // XR camera zoom from right stick
    if (input.cameraZoom !== 0 && this.xrStuff) {
      this.xrCamZoom += input.cameraZoom * 0.5 * dt
      this.xrCamZoom = Math.max(0, Math.min(1, this.xrCamZoom))
    }

    for (const node of this.entries.rootNodes as BABYLON.Mesh[]) {
      if (speed > 0) {
        node.moveWithCollisions(node.forward.scaleInPlace(totalSpeed * dt))
      } else if (speed < 0) {
        node.moveWithCollisions(node.forward.scaleInPlace(-backTravel * dt))
      }
      /*
      STRAFE — the left stick's X, now that the right stick turns.

      Along the body's own right axis, so it follows the facing (and, while
      swimming, the pitch) for free. Deliberately not sprint-scaled: sprinting
      sideways is not a thing, and letting it happen makes the sprint modifier
      feel like a general speed multiplier rather than a run.
      */
      const strafe = strafeIsTurn ? 0 : input.strafe ?? 0
      if (Math.abs(strafe) > 0.01) {
        /*
        DERIVE RIGHT FROM FORWARD — `node.right` is not it.

        A glTF root arrives mirrored (`scaling.z = -1`), and the scale applies in
        LOCAL space, so `forward` comes back negated while `right` does not. The
        two then describe opposite handedness: measured on the live rig,
        `node.right` versus `cross(up, forward)` gives a dot product of exactly
        −1. Strafing right walked left.

        `cross(up, forward)` is right-by-construction in this coordinate system
        (see `babylon-orientation.test.ts`: `cross(forward, up)` is LEFT), and it
        cannot disagree with the facing because it is DERIVED from it. That is
        the fix rather than another `scaling.z` sign test — the pitch needed one
        because it feeds a quaternion, but a direction can just be computed.
        */
        BABYLON.Vector3.CrossToRef(
          BABYLON.Vector3.Up(),
          node.forward,
          _rightScratch
        )
        node.moveWithCollisions(
          _rightScratch.scaleInPlace(strafe * walk * attrs.strafeSpeed * dt)
        )
      }
      /*
      AIMING SPLITS THE STICK FROM THE FEET.

      Without a weapon the right stick turns the BODY and the two are one thing
      — the comment on `_lookPitch` says as much: "there is no `_lookYaw`". With
      one, the stick has to move the AIM instead, or the character cannot look
      at something without walking sideways relative to it, and the whole point
      of a layered upper body evaporates.

      So the same input reaches `node.rotate` either directly (not aiming) or
      through [[aim]]'s catch-up (aiming), and the character's facing is driven
      by exactly one path in both cases.
      */
      let bodyTurnDeg = rotation * dt * attrs.turnSpeed
      if (this._isAiming) {
        /*
        THE FREE BAND CLOSES WHEN YOU WALK, and that is what makes this read as
        aiming rather than as a broken neck.

        Standing, a held twist is a POSE: you are looking 45° off your facing
        with your feet planted, which is what a person does and what the band
        is for. Start walking and it becomes a limp — the feet should go where
        you are pointing. Measured before this existed: with the stick centred
        the character stood permanently twisted 45° and never unwound, because
        `yawFree` is a stable fixed point by design.

        Narrowing the band while moving also gives strafing-shooter movement
        for free: the body comes round to the aim, and since movement is
        body-relative, walking forward walks where you are looking.
        */
        const moving =
          Math.abs(input.forward ?? 0) + Math.abs(input.strafe ?? 0) > 0.1
        const limits: AimLimits = {
          ...DEFAULT_AIM_LIMITS,
          // By hand, every movement of the wrist would shuffle the feet.
          yawFree:
            Math.max(attrs.aimFreeYaw, this._handAim != null ? 35 : 0) *
            (moving ? 0.2 : 1),
          yawMax: attrs.aimMaxYaw,
          pitchUp: attrs.maxLookPitch,
          pitchDown: attrs.maxLookPitch,
        }
        // `_lookPitch` is positive UP and an aim pitch is positive DOWN. The
        // conversion lives here, once, rather than at every reader.
        /*
        FIRST PERSON HAS NO AIM OFFSET — the body turns instead.

        Tonio: *"If you're not in first person view then aim is basically where
        you're pointing, possibly offset by the right stick. If you're in first
        person, aim is your right stick / mouse look."*

        Third person keeps the offset, and that is what makes it feel like a
        third-person shooter: the stick swings the aim, the body comes round
        after it. In first person the camera IS the eye, so an aim sitting 20°
        off to one side would point the weapon somewhere you are not looking —
        the crosshair would be centred and the shot would not be. So the offset
        goes to zero and `bodyCatchUp` turns the whole character, which is the
        same thing every first-person game does.
        */
        // By hand the view has its own heading, so the gun may point aside.
        const hand = this._handAim
        const firstPerson = this.cameraView === 'fpv' && hand == null
        const facingDeg =
          (Math.atan2(node.forward.x, node.forward.z) * 180) / Math.PI
        // Locked onto a target: the aim is on it, wherever it goes, and the
        // stick (below the breakout) only slides across it. See aim-assist.
        const locked =
          this.player && hand == null
            ? this._stickyAim(
                { x: rotation, y: (input.lookY ?? 0) * lookYSign },
                facingDeg,
                dt
              )
            : null
        if (locked != null)
          this._lookPitch = Math.max(
            -attrs.maxLookPitch,
            Math.min(attrs.maxLookPitch, -locked.pitchDeg)
          )
        // The look follows the hand, so lowering a hand is no jump for the stick.
        const byHand = hand != null ? aimToward(facingDeg, hand, limits) : null
        if (byHand != null) this._lookPitch = -byHand.pitchDeg
        const want: Aim = byHand ?? {
          yawDeg: firstPerson
            ? 0
            : locked != null
            ? wrapDeg(locked.yawDeg - facingDeg)
            : this._aim.yawDeg + aimStick(rotation) * dt * attrs.turnSpeed,
          pitchDeg: -this._lookPitch,
        }
        this._aim = stepAim(this._aim, want, dt, {
          slewDeg: attrs.turnSpeed * 3,
          limits,
        })
        if (firstPerson) {
          /*
          THE STICK TURNS THE BODY, directly.

          With the aim offset pinned to zero there is nothing for `bodyCatchUp`
          to catch up to — it would return a turn of zero and the character
          could not turn at all, which is a worse bug than the one pinning the
          offset fixes. In first person the look IS the facing, so the turn
          input goes straight to the body and the aim stays dead ahead of it.
          */
          bodyTurnDeg =
            locked != null
              ? wrapDeg(locked.yawDeg - facingDeg)
              : aimStick(rotation) * dt * attrs.turnSpeed
        } else {
          const caught = bodyCatchUp(
            this._aim.yawDeg,
            dt,
            attrs.turnSpeed,
            limits
          )
          this._aim = { ...this._aim, yawDeg: caught.yawDeg }
          bodyTurnDeg = caught.bodyTurnDeg
        }
      } else if (this._aim.yawDeg !== 0 || this._aim.pitchDeg !== 0) {
        // Lowering the weapon unwinds the twist rather than snapping it.
        this._aim = relaxAim(this._aim, dt, attrs.turnSpeed)
      }
      // Weapon down: the body comes round to where you are looking.
      if (this._viewYaw != null && this._handAim == null) {
        const facingDeg =
          (Math.atan2(node.forward.x, node.forward.z) * 180) / Math.PI
        const off = wrapDeg(this._viewYaw - facingDeg)
        const step = attrs.turnSpeed * 2 * dt
        bodyTurnDeg = Math.max(-step, Math.min(step, off))
      }
      node.rotate(BABYLON.Vector3.Up(), bodyTurnDeg * DEG_TO_RAD)

      this._weaponCacheAge += dt
      // Only with the weapon up. The mapping already withholds `shoot` when it
      // is down, but an XR controller or an AI feeds this directly and a
      // holstered character who fires anyway is worse than one who cannot.
      if (this.gunplay && (input.shoot ?? 0) > 0.5) this._fireWeapons()
      // Reload, on the press (a launcher with a magazine; others ignore it).
      const reloadDown = (input.reload ?? 0) > 0.5
      if (reloadDown && !this._reloadWasPressed)
        for (const w of this._weapons())
          (w as { reload?: () => boolean }).reload?.()
      this._reloadWasPressed = reloadDown
      // A melee weapon swings; presses mid-stroke restart, queue or chain.
      this._swing(input, dt)
      // After the shot, so the ring sits where THIS frame's aim points rather
      // than lagging it by one.
      if (this.owner != null) this._updateReticle(this.owner.scene)
      this._shootFor = Math.max(0, this._shootFor - dt)
      this._updateAimLayer()

      /*
      STAND ON THE GROUND — a SNAP, not a dead band.

      This used to probe 0.15 m down from just above the feet and, if it found
      anything, do nothing at all. So there was no term pulling the biped TOWARD
      the surface: it fell until the probe happened to see ground, then stopped
      wherever in that 0.15 m window it landed. Anything inside the band was
      permanent, which is exactly how it was reported — Tonio: "you often end up
      a little offset from the ground (floating above or sunken in) and this
      never really corrects. It just gets randomly messed up again when you
      navigate another slope."

      Slopes made it worse in both directions. Going UP, `moveWithCollisions`
      slides the body up the ellipsoid and leaves it high in the band. Going
      DOWN — "especially down" — the ground fell away faster than the old
      gravity could follow: it moved at most `min(0.1, 9.81·dt)` per frame, a
      hard 0.1 m clamp, so a brisk descent outran it and it floated the whole
      way down.

      Now: probe a step's worth up and a step's worth down, and if there is
      ground in that range put the feet ON it (the root origin IS the feet — see
      the ellipsoid offset in setupMesh). Otherwise fall properly, accumulating
      velocity rather than moving a fixed amount per frame.
      */
      const fallStep = Math.abs(this._fallVel * dt)
      const ray = new BABYLON.Ray(
        new BABYLON.Vector3(
          node.position.x,
          node.position.y + STEP_UP,
          node.position.z
        ),
        BABYLON.Vector3.Down(),
        // Extended by this frame's fall so a fast descent cannot step over the
        // surface between two frames and keep going.
        STEP_UP + STEP_DOWN + fallStep
      )
      const hit = this.owner!.scene.pickWithRay(
        ray,
        // `collidable()` for the shared rules (UI never counts as floor,
        // isPickable/isEnabled re-checked because a predicate replaces
        // Babylon's own filter); `checkCollisions` stays as OUR clause.
        // Not the water's ice mesh: which SIDE of the ice we are on is kept
        // below (`iceSide`), and a probe from just under it would put a diver
        // on top.
        collidable((m) => m === node || !m.checkCollisions, {
          ignoreGroups: ICE_GROUP,
        })
      )
      /*
      WATER IS A MEDIUM, NOT A LINE.

      Falling through water is not falling through air with a smaller number: a
      body is slightly less dense than water, so it is pushed up in proportion
      to how much of it is under, and it comes to rest where that balances its
      weight. Plunge-and-bob, a head that ends up ABOVE the surface, and wading
      that does nothing until it is deep enough to lift you all fall out of that
      one equation — see `buoyancy.ts`, where it is pure and tested.

      SWIMMING IS IN THE WATER **AND** OFF THE BOTTOM. Both halves matter: deep
      water while standing on a sandbar is wading, and getting it wrong gives you
      a character doing breaststroke while visibly standing up.
      */
      /*
      JUMP — an impulse, not a teleport, so the existing gravity carries it.

      Only from the ground: no double-jumping and no jumping out of water (in
      water the same button SURFACES you, which is the continuous verb). Edge
      triggered, so holding it does not pogo.
      */
      /*
      CROUCH ON PRESS, LAUNCH ON RELEASE — Tonio's call, and the animation is
      the reason.

      Firing the impulse on the press edge put the wind-up in the wrong place:
      the `jump` clip opens with a crouch, so launching immediately meant "he
      crouches AFTER launching". Anticipation has to precede the thing it
      anticipates or it is not anticipation, it is a stumble.

      So the press starts the crouch and the release launches. The clip is
      requested while still grounded and simply keeps playing through the
      launch — `setAnimationState` is idempotent, so asking for `jump` again
      while airborne does not restart it and the wind-up is not replayed.

      Charging is cancelled by leaving the ground or entering water. In water
      this button is the SURFACE control and continuous, so it never charges.
      */
      const jumpDown = (input.jump ?? 0) > 0.5

      /*
      ICE IS WATER UNTIL IT IS SOLID.

      Where the water's ice bears weight (`iceBearsAt`), the surface is ground
      from above and a ceiling from below; everywhere else, plates included,
      it is water and nothing here changes. Which side we are on is decided
      once, where we meet the ice, and kept (`iceSide` says why). On top, there
      is no water as far as the rest of this frame is concerned: `surfaceY` is
      null and the ice stands in for the floor.
      */
      const seaY = this._waterSurfaceY()
      const eyeLevel = ((this as any).eyeHeight as number) || 1.6
      this._iceSide =
        seaY != null && node.position.y < seaY + eyeLevel + 1
          ? iceSide(
              this._iceSide,
              this._waterEl?.iceBearsAt?.(node.position.x, node.position.z) ===
                true,
              seaY - node.position.y,
              this._swimming,
              STEP_UP
            )
          : 'none'
      const onIce = this._iceSide === 'over' && seaY != null
      const surfaceY = onIce ? null : seaY
      // `eyeHeight` as a proxy for body height. It is a little short by
      // definition, which is the harmless direction: equilibrium is a FRACTION
      // of whatever height you give it, so erring small floats you a touch
      // lower rather than leaving you standing on the water.
      const standHeight = ((this as any).eyeHeight as number) || 1.6
      /*
      A cheap standing test FIRST, purely to decide whether measuring is worth
      it: `_currentPose` costs a CPU skinning pass on the frame it measures a
      new clip, and running that for every walk/run/jump clip on dry land would
      be a hitch bought for nothing. Near the water it pays for itself once per
      clip and is cached forever.
      */
      const nearWater =
        surfaceY != null && node.position.y < surfaceY + standHeight
      /*
      A CLIP CHANGE MUST NOT BRIEFLY MAKE A SWIMMER STAND.

      `_currentPose` returns null until the new clip has settled enough to
      measure, and falling back to the standing assumption for those few frames
      put the root back at the feet — so a swimmer floating at the waterline
      read as barely submerged and started walking on it. Moving is exactly what
      changes the clip (tread → forward stroke), which is why it showed up as
      "when you move he tends to jump up to the surface and walk".

      So while swimming, an unmeasured clip inherits the last swim pose. It is
      the better guess by far: consecutive swim clips hang the body off the root
      the same way, and the alternative is a pose we know to be wrong.
      */
      const pose = nearWater
        ? this._currentPose() ?? (this._swimming ? this._lastSwimPose : null)
        : null
      if (pose != null && pose.bottom < -0.01) this._lastSwimPose = pose
      // No measurement yet ⇒ assume the standing pose: root at the feet, body
      // upward. True while standing, and merely the previous behaviour
      // otherwise, so a pose we cannot measure degrades rather than breaks.
      const bodyBottom = pose ? pose.bottom : 0
      const bodyHeight = pose ? pose.height : standHeight
      const feetY = node.position.y + bodyBottom
      /*
      HOW DEEP THE HEAD IS — computed ONCE.

      This was derived twice and the two disagreed: the up-thrust gate used
      `feetY + bodyHeight` (right) while the up-AIM clamp used
      `node.position.y + bodyHeight`, dropping `bodyBottom`. A swim pose puts
      the ROOT at the waterline with the body hanging below it, so `bodyBottom`
      is negative and the aim clamp therefore believed the head was a body-length
      shallower than it was — clamping upward aim to nothing while the thrust
      gate was happily allowing it.

      Tonio: "in first person I don't seem to be able to swim upwards." You could
      thrust up but not AIM up, so nothing rose.

      Two derivations of one quantity is the bug, not the arithmetic; deriving it
      once is the fix.
      */
      const headDepth = surfaceY == null ? 0 : surfaceY - (feetY + bodyHeight)
      const submerged =
        surfaceY == null ? 0 : submergedFraction(feetY, bodyHeight, surfaceY)
      const floorHit = hit?.hit === true && hit.pickedPoint != null
      const floorY = floorHit ? hit!.pickedPoint!.y : -Infinity
      // The ice is in reach when we are below it (climbing out, or it froze
      // around us) or within the same drop the ground probe allows.
      const iceFloor =
        onIce &&
        seaY! > floorY &&
        seaY! >= node.position.y - (STEP_DOWN + fallStep)
      const grounded = floorHit || iceFloor
      const groundY = iceFloor ? seaY! : floorY
      /*
      THE SWIM/STAND TEST MUST NOT USE THE POSE, or it feeds back on itself.

      Buoyancy needs the CURRENT pose, because displacement is a fact about the
      body that is actually in the water. The DECISION to swim must not, because
      the pose is a consequence of that decision: raise buoyancy, the body
      rises, submersion falls under the exit threshold, the pose snaps upright,
      and an upright body measured from the same root reads as barely
      submerged — which locks the flip in. Observed directly: at `buoyancy` 1.3
      the character corked out and stood on the surface, the "wade on water" bug
      arriving by a new route.

      So the decision asks a question whose answer cannot depend on it: **how
      deep would this water be if I STOOD here?** Which is also the question it
      means — you swim because you cannot stand — and it is stable across the
      switch, so there is no loop left to close.
      */
      const standSubmerged =
        surfaceY == null
          ? 0
          : grounded
          ? /*
            Feet ON THE FLOOR, not the root — while swimming the root sits
            mid-torso, so measuring from it asks "how deep would it be if I
            stood with my feet where my chest is".

            Scaled so `wadeDepth` lands on `isSwimming`'s 0.5 EXIT threshold:
            you start swimming at 1.3 × wadeDepth (its 0.65 entry) and stop at
            wadeDepth, which keeps that model's tested hysteresis while letting
            the threshold be stated as the fraction it is.
            */
            submergedFraction(groundY, standHeight, surfaceY) /
            (2 * Math.max(0.05, attrs.wadeDepth))
          : // NO FLOOR AT ALL ⇒ you cannot stand, and no position can argue
            // otherwise. Deriving this from where the body happens to be let
            // a swimmer who rode high read as barely submerged and walk off
            // across the surface; the honest answer does not depend on how
            // buoyant the last frame was.
            1
      const wasInAir = this._inAir

      /*
      HOLDING BRACES YOU; RELEASING JUMPS.

      The charge is TIME, and it scales the launch: release immediately and you
      */
      // Read the charge BEFORE the guard below can clear it. On the release
      // frame `jumpDown` is already false, so clearing first meant `jumpLaunch`
      // never saw a charge and the jump could not fire at all — the same
      // read-then-clear ordering slip as the ground snap swallowing the impulse.
      /*
      JUMPS ARE INSTANTANEOUS. The animation set says so.

      This used to crouch on press and launch on release, which was an
      adaptation to the stock rig's single one-shot clip that happened to open
      with a crouch. Quaternius ships the standard three phases — `Jump_Start`
      is a TAKEOFF, not a wind-up — and Tonio read it correctly: "it's basically
      designed for instantaneous jumps where once you jump you enter the jump
      state and that's it."

      Which is also the platform-jumper contract in MOBILITY-DESIGN.md: the
      character does exactly what you pressed, now. Anticipation belongs to the
      intent model, where the character decides to jump before you ask — not to
      a button that makes you wait for it.
      */
      const jumpPressed = jumpDown && !this._jumpWasDown
      this._jumpWasDown = jumpDown
      const moving = Math.abs(speed) > 0.1
      const canJump = grounded && standSubmerged <= 0 && this._fallVel <= 0
      const jumpLaunch = jumpPressed && canJump

      /*
      PUSH INTO A LEDGE AND YOU CLIMB IT.

      No button. Tonio: *"we basically want the biped rig to sense we've hit a
      ledge and it's too high to just step onto so let's climb onto it."* That
      is the intent model in MOBILITY-DESIGN — you steer at the bank and the
      character solves the terrain — and it is why this is checked from ordinary
      forward movement rather than bound to a key.

      It answers the swimming complaint as a side effect rather than as a case:
      *"when you swim to the water's edge, you just pop instantly to the surface
      onto the land."* Climbing out of a pond IS mantling a lip of height h, so
      the bank, the low wall and the crate are one verb.

      Gated on actually moving forward, so brushing a wall while strafing or
      turning does not launch a climb.
      */
      /*
      PROBES ARE RATIONED, not run every frame.

      This costs eight raycasts — five up the face plus three for the top,
      headroom and landing — and it is only the first of several features that
      will want to read the environment this way. Tonio: *"we're probably going
      to need a bunch of raycasts (maybe not sampled constantly) to handle
      tomb-raider style movement and cover discovery."*

      At 12 Hz a ledge cannot be missed (you cover ~0.4 m between probes at a
      run) and the per-frame cost drops by four fifths. When cover discovery and
      vaulting arrive they should share ONE budgeted read of the surroundings
      rather than each growing their own fan of rays — see MOBILITY-DESIGN.
      */
      this._ledgeCooldown -= dt
      if (
        speed > 0.3 &&
        this._mantle == null &&
        this._ledgeCooldown <= 0 &&
        (grounded || this._swimming) &&
        ((this._ledgeCooldown = 1 / 12), true) &&
        this._tryMantle(
          node,
          /*
          A SWIMMER REACHES FROM THE WATERLINE, NOT FROM THEIR FEET.

          Treading water the feet dangle ~1.4 m down, and measuring the bank
          from there made every shore in the demo 3 m tall — beyond any
          plausible reach, so the climb declined and you were left bumping the
          wall. But you do not climb out of a pond with your legs; your hands
          are at the surface, which is where the reach starts.

          Measured here: the banks stand 1.45–1.80 m above the water, i.e. a
          hard but possible pull-up from the waterline, and an impossible one
          from the feet. Same geometry, and only one of the two readings
          matches what a person would do.
          */
          this._swimming && surfaceY != null ? surfaceY : node.position.y,
          attrs.climbReach,
          STEP_UP
        )
      ) {
        return
      }
      if (jumpLaunch) this._jumpClip = moving ? 'running-jump' : 'jump'

      if (submerged > 0) {
        /*
        In water, buoyancy owns the vertical and THE FLOOR IS ONLY A FLOOR: it
        stops you sinking past it, it does not hold you down. Snapping to it
        whenever it was in reach — which is what "grounded" meant a moment ago —
        stood the character on the seabed under six metres of water, technically
        grounded and visibly wrong.

        DIVING: `sneak` takes you down, `jump` takes you up — crouch-to-descend
        matches the GTA-V control vocabulary this project follows, and leaves
        the triggers alone. Thrust competes with buoyancy rather than replacing
        it, so letting go hands the vertical back to physics instead of pinning
        you.

        And once your head is properly under, buoyancy blends toward NEUTRAL
        (see `swimBuoyancy`) so you hold the depth you swam to, drifting up
        slowly rather than corking — Tonio's call: "holding with a slow drift
        upward by default." Note you also GLIDE a little deeper after releasing
        the control; that is momentum, not a bug, and letting go is not a brake.
        */
        /*
        YOU CANNOT PUSH YOURSELF OUT OF WATER.

        Surface thrust used to apply at any depth, so holding it lifted you
        until submersion fell under the swim threshold — at which point you were
        classed as standing, got a walk cycle, and could stroll across the
        surface. Tonio: "pressing up in water causes me to stand (it's allowing
        me to 'wade on water')."

        So the up thrust is gated by head depth, exactly as the upward AIM is:
        full while properly under, fading to nothing as your head breaks the
        surface. Getting to the surface is buoyancy's job and it does it for
        free; this button exists to get you up when you are deep. Down is
        ungated — you can always dive.
        */
        const upAllowed = surfaceAimLimit(headDepth, 1)
        const swimUp = (input.jump ?? 0) > 0.5 ? upAllowed : 0
        const swimDown = (input.sneak ?? 0) > 0.5 ? 1 : 0
        /*
        THE CLIP DECLARES THE WATERLINE.

        Tonio's read, and the measurements agree exactly: the swim animations
        are authored with the ROOT AT WATER LEVEL. `Swim_Idle_Loop` spans −1.37
        to +0.50 about the root and `Swim_Fwd_Loop` −0.60 to +0.31 — float the
        root on the surface and the first is a tread with head and shoulders
        out, the second a crawl with the head just breaking. Both are right, and
        neither needed a number chosen by anyone.

        So the equilibrium is not tuned, it is READ: a body rests where its
        displacement balances its weight, at submersion `1 / buoyancy`, so the
        buoyancy that parks the root on the surface is `height / -bottom`. The
        animation set therefore tunes its own flotation, which is the same
        argument as `_poseExtent` — a fact the content already knows, taken from
        the content rather than typed in beside it.

        Below, `swimBuoyancy` blends this toward neutral as you go deeper, so
        diving still holds its depth; this only sets where the SURFACE is.
        */
        /*
        HOW DEEP THE BODY RIDES. Water at the head bone (the base of the
        skull) left a treader's shoulders and arms out and a swimmer's head,
        shoulders and back riding on top. Tonio: "They should be almost
        completely submerged when swimming and just head mostly above water
        when treading water." So the water sits higher up the body: at the jaw
        treading, over the back with only the head breaking while stroking.
        */
        const stroking = this.animationState?.name === 'swim'
        const poseBuoyancy = this._swimWaterline(
          pose,
          attrs.buoyancy - (stroking ? SWIM_SINK : TREAD_SINK)
        )
        /*
        AIMING DOWN AND SWIMMING DIVES. That surface buoyancy floats the root
        on the waterline, a lift of about 1.1 m/s, which cancelled a downward
        stroke: the right stick tipped the swimmer and nothing happened. Tonio:
        "I can't seem to steer swimming up or down with right stick." So a
        stroke aimed down takes the vertical from buoyancy in proportion.
        */
        this._fallVel = buoyantStep(this._fallVel, submerged, dt, {
          buoyancy: diveBuoyancy(
            swimBuoyancy(headDepth, { buoyancy: poseBuoyancy }),
            (this._swimPitch * Math.PI) / 180,
            input.forward ?? 0
          ),
          thrust: (swimUp - swimDown) * SWIM_THRUST,
        })
        let nextY = node.position.y + this._fallVel * dt
        let onFloor = false
        // Under bearing ice the head stops at its underside. Before the floor
        // test, so in water too shallow for both, the floor wins.
        if (this._iceSide === 'under' && seaY != null) {
          const top = seaY - 0.1 - (bodyBottom + bodyHeight)
          if (nextY > top) {
            nextY = top
            this._fallVel = Math.min(0, this._fallVel)
          }
        }
        // The floor stops the body's LOWEST point, which in a swim pose is the
        // trailing legs rather than the root — treading, they hang 1.37 m below
        // it. Clamping the root instead buried them in the seabed.
        if (nextY + bodyBottom <= groundY) {
          nextY = groundY - bodyBottom
          this._fallVel = 0
          onFloor = true
        }
        node.position.y = nextY
        this._swimming = isSwimming(standSubmerged, onFloor, this._swimming)
      } else if (jumpLaunch && grounded) {
        this._swimming = false
        this._fallVel = attrs.jumpSpeed
        this._airPhase = 'start'
        this._phaseLeft = this._clipSeconds(this._jumpClip)
        this.setAnimationState(this._jumpClip)
        node.moveWithCollisions(new BABYLON.Vector3(0, this._fallVel * dt, 0))
        this._inAir = true
      } else if (grounded && this._fallVel <= 0) {
        /*
        THE SNAP HAS TO YIELD WHILE YOU ARE RISING.

        Snapping the feet to the ground is unconditional the rest of the time,
        and that swallowed the jump whole: the impulse lifted the body ~7 cm,
        the probe still saw ground 0.6 m below on the next frame, and the snap
        put it straight back. Measured — a jump that rose exactly 0.00 m.

        So the ground only claims you when you are not moving away from it.
        `_fallVel <= 0` is the whole condition: falling or at rest, snap; rising,
        let ballistics have it.
        */
        this._swimming = false
        this._inAir = false
        node.position.y = groundY
        this._fallVel = 0
      } else {
        this._swimming = false
        // Terminal velocity keeps one slow frame from teleporting a biped
        // through the floor, on top of the probe extension above.
        this._fallVel = Math.max(-20, this._fallVel - 9.81 * dt)
        node.moveWithCollisions(new BABYLON.Vector3(0, this._fallVel * dt, 0))
        this._inAir = true
      }
      if (submerged > 0) this._inAir = false

      /*
      FALLS. The drop is measured from the highest point of the flight (the
      top of a jump's arc, or the ledge walked off) to where you land, so a
      jump on flat ground lands softly however high it went. Walking off a
      ledge plays the air loop once it is clearly more than a step down.
      */
      if (this._inAir) {
        this._airTopY = wasInAir
          ? Math.max(this._airTopY, node.position.y)
          : node.position.y
        if (
          this._airPhase == null &&
          this._airTopY - node.position.y > FALL_START_DROP
        )
          this._airPhase = 'loop'
      } else if (wasInAir && submerged <= 0) {
        const drop = this._airTopY - node.position.y
        // Eye height is taken as 0.93 of the model's (see _modelReady).
        const outcome = landingOutcome(
          drop,
          fallRules(standHeight / 0.93, {
            hardLanding: attrs.hardLanding,
            lethalFall: attrs.lethalFall,
          })
        )
        if (outcome === 'lethal') {
          this._dieFromFall(drop)
          return
        }
        this._hardLanding = outcome === 'hard'
        if (this._hardLanding) this._rumble('landing')
      }

      /*
      START → LOOP → LAND, each for as long as it is actually true.

      `Jump_Start` runs its own length; `Jump_Loop` then covers however long the
      arc lasts, whatever the launch speed; `Jump_Land` plays on touchdown and
      releases back to normal locomotion when it finishes. Nothing is stretched
      to fit, which is why the `speedRatio` retiming could go.

      Touchdown is the airborne→grounded EDGE rather than a velocity test, so a
      jump interrupted by a ceiling or a slope still lands.
      */
      if (this._airPhase != null) {
        this._phaseLeft -= dt
        const landClip =
          this._hardLanding && this._hasState('hardLand')
            ? 'hardLand'
            : 'jumpLand'
        if (wasInAir && !this._inAir) {
          this._airPhase = 'land'
          this._phaseLeft = this._clipSeconds(landClip) || 0.3
        } else if (this._airPhase === 'start' && this._phaseLeft <= 0) {
          this._airPhase = this._inAir ? 'loop' : null
        } else if (this._airPhase === 'land' && this._phaseLeft <= 0) {
          this._airPhase = null
          this._hardLanding = false
        } else if (this._airPhase === 'loop' && !this._inAir) {
          this._airPhase = 'land'
          this._phaseLeft = this._clipSeconds(landClip) || 0.3
        }
      }
      /*
      LOOK-DIRECTED SWIMMING: pitch the BODY, and the stroke follows.

      The biped already swims along its own forward vector, so tilting the body
      tilts the movement — one rotation, no separate vertical term for the
      stroke, and no way for the aim and the motion to disagree. It also fixes
      the thing that made swimming read wrong even when it worked: a character
      moving downward while standing bolt upright.

      Aim comes from your HEAD in a headset (that is what look-directed means
      when you have a neck) and from the right stick flat, because the biped's
      follow camera has a fixed pitch and there is simply nothing to read. Both
      land in the same stored value, so nothing downstream knows which.

      Rebuilt as yaw+pitch rather than rotated incrementally: turning is
      `node.rotate(UP)` accumulating into the quaternion, so the yaw is read
      back out of it and re-composed with the pitch. Incremental pitching would
      drift and eventually roll.
      */
      const headCam = this.owner?.scene.activeCamera
      if (this._swimming && this.xrStuff && headCam != null) {
        const look = headCam.getDirection(LOCAL_FORWARD)
        this._swimAim = aimFromLook(look.y)
      } else if (this._swimming) {
        /*
        The aim IS the look now, rather than a second thing integrated from the
        same stick. That makes "swim where you are looking" literally true on a
        flat screen, and it is the same rule the headset already followed — the
        head there, the camera here, one source of truth either way.

        Sign: `_lookPitch` is positive UP (it raises the view), and swim aim is
        positive DOWN to match the quaternion. Hence the negation, once, here.
        */
        this._swimAim = clampAim(-this._lookPitch, attrs.maxLookPitch)
      }
      /*
      You cannot swim up out of water, and trying is not merely useless — the
      stroke fights the surface and the body porpoises. Cap the UPWARD aim by
      how deep the head is: none at the surface, full once properly under.
      Downward is never capped, so diving always works.
      */
      if (this._swimming) {
        const up = surfaceAimLimit(headDepth, attrs.maxLookPitch)
        if (this._swimAim < -up) this._swimAim = -up
      }
      const target = aimTarget(this._swimming, this._swimAim)
      this._swimPitch = easeAim(this._swimPitch, target, dt)
      const pitched = Math.abs(this._swimPitch) > 0.01
      if (pitched || this._swimWasPitched) {
        /*
        DO NOT READ THE YAW BACK OUT OF A PITCHED MATRIX.

        `atan2(forward.x, forward.z)` is fine while level and ill-conditioned
        while pitched: at 70° the forward vector's horizontal part is scaled by
        `cos 70° = 0.34`, so x and z collapse toward zero and the recovered yaw
        gets noisy — then it is written straight back, so the noise compounds
        into a body that wanders or spins. You only reach it by pitching AND
        turning at once, which is one stick on a controller and two hands on a
        keyboard, so it hid from every test I ran ("this was happening with
        joystick").

        So the yaw is CAPTURED ONCE from the level matrix, on the frame the
        pitch starts, and integrated from the turn input after that. Well
        conditioned by construction: the only reading happens while level.
        */
        if (!this._swimWasPitched) {
          node.computeWorldMatrix(true)
          node.getDirectionToRef(LOCAL_FORWARD, _fwdScratch)
          this._bodyYaw = Math.atan2(_fwdScratch.x, _fwdScratch.z)
        } else {
          this._bodyYaw += rotation * dt * attrs.turnSpeed * DEG_TO_RAD
        }
        this._swimWasPitched = pitched
        const yaw = this._bodyYaw
        /*
        THE `__root__` MIRROR FLIPS THE PITCH SIGN.

        A glTF root arrives with `scaling.z = -1` — the handedness mirror. The
        scale is applied in LOCAL space, so world forward is `-(R·ẑ)`, and the
        y component comes out `+sin(pitch)` where a clean node gives `-sin`.
        Aiming down therefore swam the character UP, measured: aim +70°, world
        forward.y +0.94, and a 12.9 m ASCENT.

        Two things fall out, and only one of them is a bug:

        - The pitch needs the mirror applied. Hence `zSign`, read from the node
          rather than hard-coded, so a canonicalised (unmirrored) root is right
          too — `canonicalize` strips this exact mirror, and the biped's load
          path does not go through it.
        - The YAW is fine untouched, which is why turning never looked wrong.
          The mirror also turns the yaw by π, but it is read back OUT of the
          same mirrored matrix a line above, so it round-trips exactly.

        Verified against a clean node in the same scene rather than reasoned
        about: identical quaternion, opposite sign.
        */
        const zSign = node.scaling.z < 0 ? -1 : 1
        /*
        THE YAW NEEDS THE MIRROR TOO, and I got this wrong the first time.

        With `scaling.z = -1` the world forward is `-(R·ẑ)`, so reading it back
        gives `θ + π`. I argued that writing that value returned the same
        heading — it does not. Writing `Ryaw(θ + π)` yields a forward of
        `-(R'·ẑ) = -F`: the body faces exactly backwards. On land nothing
        rewrites the quaternion, so it never showed; the instant pitch engages —
        which is the instant you enter water — the character flips. Reported as
        "when I enter the water my direction gets flipped".

        So the same π that the read introduced is removed on the write. Both
        halves of the mirror are now accounted for: π on the yaw, a sign on the
        pitch.
        */
        node.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(
          yaw + (zSign < 0 ? Math.PI : 0),
          (this._swimPitch * zSign * Math.PI) / 180,
          0
        )
      }

      // Void-catch backstop: never sink below groundY, so a biped can't fall forever
      // when a scene has no collidable ground at all. Default is DEEP (see
      // initAttributes) so it doesn't act as an invisible floor over sub-zero terrain
      // or water — real collidable surfaces above it ground the biped via the probe.
      if (node.position.y < attrs.groundY) node.position.y = attrs.groundY

      // Held only while the forward gait is what plays: a stop, a swim or a
      // sidestep ends a sprint, so it is entered afresh at the higher line.
      const wasSprinting = this._sprinting
      this._sprinting = false
      if (this._swimming) {
        // Moving = swim, holding station = tread water. Both are in the standard
        // animation set (`swim`, `tread-water`), so this is wiring, not art.
        if (Math.abs(speed) > 0.1) {
          this.setAnimationState('swim', Math.abs(speed) + 0.25)
        } else {
          this.setAnimationState('tread-water')
        }
      } else if (this._airPhase != null) {
        /*
        Three clips, each for as long as it is true — not one clip stretched to
        fit. `Jump_Start` plays out, `Jump_Loop` covers however long the arc
        actually lasts, and `Jump_Land` plays on touchdown. That retires the
        `speedRatio` retiming, which existed only because a single clip had to
        span a flight whose duration it could not know.
        */
        const want =
          this._airPhase === 'start'
            ? this._jumpClip
            : this._airPhase === 'loop'
            ? 'jumpLoop'
            : this._hardLanding && this._hasState('hardLand')
            ? 'hardLand'
            : 'jumpLand'
        const has = this.animationStates.some((st) => st.name === want)
        this.setAnimationState(has ? want : this._jumpClip)
      } else if (this._actionLeft > 0) {
        this.setAnimationState(this._actionClip)
      } else if (Math.abs(strafe) > 0.1 && Math.abs(strafe) > Math.abs(speed)) {
        /*
        SIDESTEPPING HAS ITS OWN CLIPS — use them.

        Playing the forward walk while moving sideways is the slide Tonio
        reported, and it is not a missing-asset problem: UAL ships a full
        eight-way set (Fwd, Fwd_L/R, Left, Right, Bwd, Bwd_L/R) for jog, crouch
        AND crawl. This picks the lateral one when sideways motion dominates.

        Guarded by `hasState`, because a rig without these clips must degrade to
        walking rather than to `setAnimationState` logging an error every frame.
        */
        const side = strafe > 0 ? 'Right' : 'Left'
        const want = this._sneaking ? `sneak${side}` : `strafe${side}`
        const speedScale = Math.abs(strafe) + 0.25
        if (this.animationStates.some((st) => st.name === want)) {
          this.setAnimationState(want, speedScale)
        } else {
          this.setAnimationState(this._sneaking ? 'sneak' : 'walk', speedScale)
        }
      } else if (
        speed < -0.1 &&
        (!this._sneaking ||
          this.animationStates.some((st) => st.name === 'sneakBackwards'))
      ) {
        const back = this._sneaking ? 'sneakBackwards' : 'walkBackwards'
        this.setAnimationState(
          back,
          this._clipRate(back, backTravel, Math.abs(speed) + 0.25)
        )
      } else if (this._sneaking && Math.abs(speed) > 0.1) {
        this.setAnimationState(
          'sneak',
          this._clipRate('sneak', Math.abs(totalSpeed), Math.abs(speed) + 0.25)
        )
      } else if (speed > 0.1) {
        /*
        RUN, THEN SPRINT. The jog is the run up to near full speed; past it,
        the rig's own sprint (UAL's `Sprint_Loop`) if it has one, held until
        the speed drops back a little, so an analog trigger near the line
        does not flicker between the two (Tonio: use the real sprint as the
        top speed).
        */
        const gait = forwardGait(
          speed,
          sprintSpeed,
          wasSprinting,
          this.animationStates.some((st) => st.name === 'sprint')
        )
        this._sprinting = gait.sprinting
        this.setAnimationState(
          gait.state,
          this._clipRate(gait.state, totalSpeed, gait.scale)
        )
      } else if (this._stanceLeft > 0 && Math.abs(rotation) <= 0.1) {
        this.setAnimationState(this._stanceClip)
      } else if (
        this._sneaking &&
        this.animationStates.some((st) => st.name === 'sneakIdle')
      ) {
        // A crouch that HOLDS at rest — the stock rig had no such clip, so
        // standing still while sneaking used to stand you up.
        this.setAnimationState('sneakIdle')
      } else if (Math.abs(rotation) > 0.1) {
        this.setAnimationState('walk', Math.abs(rotation * 0.5) + 0.25)
      } else {
        this.setAnimationState('idle')
      }
      // Anything else chosen (moving, a jump) ends the transition clip, so
      // stopping again later does not replay half of it.
      if (this.animationState?.name !== this._stanceClip) this._stanceLeft = 0
    }
  }

  private setupXRInput(xr: BABYLON.WebXRDefaultExperience) {
    const controllerMap = xrControllers(xr)
    this.xrInputProvider = new XRInputProvider(controllerMap)
    // Add XR input to the composite provider
    if (this.inputProvider instanceof CompositeInputProvider) {
      this.inputProvider.add(this.xrInputProvider)
    }
  }

  async setupXRCamera() {
    if (this.owner == null) return
    const scene = this.owner.scene
    const mode = 'immersive-vr'

    if (navigator.xr == null) throw new Error('xr is not available')
    if (!(await navigator.xr.isSessionSupported(mode))) {
      throw new Error(`navigator.xr does not support requested mode "${mode}"`)
    }

    // Create XR experience first
    const xr = await scene.createDefaultXRExperienceAsync({
      uiOptions: { sessionMode: mode },
      // The right hand points first, lasers over the panels (see tosi-b3d).
      pointerSelectionOptions: xrPointerOptions(scene) as any,
    })
    if (xr.pointerSelection != null) pressWithEitherHand(xr, scene)

    // Register controller observables BEFORE entering XR so we catch controller connect events
    this.setupXRInput(xr)

    // Now enter XR
    const { baseExperience } = xr
    const { camera } = baseExperience
    camera.name = (this as any).cameraType
    await baseExperience.enterXRAsync(mode, 'local-floor')

    this.xrStuff = {
      camera,
      xr,
      async exitXR() {
        await baseExperience.exitXRAsync()
      },
    }
    this.camera = camera
    this.owner.xrActive = true

    // Disable all default XR movement so we control it
    if (xr.teleportation) {
      xr.teleportation.dispose()
    }
    try {
      baseExperience.featuresManager.disableFeature(
        BABYLON.WebXRFeatureName.MOVEMENT
      )
    } catch (_) {
      // Feature may not be enabled
    }

    // Parent the XR camera to a container so we can move/rotate the rig
    // without fighting head tracking (head tracking applies as local transform on top)
    const camRig = new BABYLON.TransformNode('xr-rig', this.owner.scene)
    // Babylon's hand tracking can parent this to itself: see the helper.
    refuseOwnAncestor(camRig)
    baseExperience.camera.parent = camRig

    let lastTime = realNow()
    let yawOffset = 0 // correction between XR reference space and Babylon world
    let currentYaw = 0
    const currentPos = new BABYLON.Vector3()
    let firstFrame = true

    baseExperience.sessionManager.onXRFrameObservable.add(() => {
      if (!this.entries) return
      const now = realNow()
      const dt = Math.min((now - lastTime) * 0.001, 0.1)
      lastTime = now

      const node = this.entries.rootNodes[0] as BABYLON.Mesh

      // Zoom: 0 = (1 back, 1 up), 1 = (5 back, 2 up), default 0.25 = (2 back, 1.25 up)
      const backDist = lerp(1, 5, this.xrCamZoom)
      const upDist = lerp(1, 2, this.xrCamZoom)

      /*
      VERTICAL LOOK HAS TO MOVE THE RIG IN XR, because there is nothing else for
      it to move. Flat, `lookY` tilts the FollowCamera via `heightOffset`; in a
      headset there is no FollowCamera, so it did nothing — Tonio, from the
      goggles: *"the right stick isn't tilting the view vertically any more,
      only rotating the character horizontally."*

      A regression I caused. The XR rig's height comes from `xrCamZoom`, which
      the right stick used to drive; moving zoom onto the D-pad left the axis
      free for `lookY`, and XR controllers have no D-pad — so the headset lost
      both the zoom and the tilt in one move.

      Same formula as flat so the two feel alike: raising the view lifts the rig
      and looks down on the character. Clamped, because `tan` runs away near the
      70° limit and the flat version is bounded by a shorter camera arm.
      */
      const lookLift = Math.max(
        -1.5,
        Math.min(
          6,
          Math.tan((-this._lookPitch * Math.PI) / 180) * backDist * 0.6
        )
      )

      // Target position: behind and above the character
      const behind = node.forward.scale(-backDist)
      let targetX = node.position.x + behind.x
      let targetY = node.position.y + upDist + lookLift
      let targetZ = node.position.z + behind.z

      // Walls, as the flat camera does them: pulled in to stay this side of
      // one, and put there at once if one is between you and the view (eased,
      // walking into a room left the view outside it).
      const chest = node.position.clone()
      chest.y += (this as any).cameraTargetHeight ?? 1.4
      const want = new BABYLON.Vector3(targetX, targetY, targetZ)
      const toWant = want.subtract(chest)
      const wantLen = toWant.length()
      if (wantLen > 0.01) {
        this._wallRay.origin.copyFrom(chest)
        this._wallRay.direction.copyFrom(toWant.scale(1 / wantLen))
        this._wallRay.length = wantLen
        const root = this.entries.rootNodes[0]
        const hit = this.owner?.scene.pickWithRay(
          this._wallRay,
          (m) =>
            m.isPickable !== false &&
            m.isEnabled() &&
            m.isVisible &&
            m.visibility > 0 &&
            m.getTotalVertices() > 0 &&
            !m.isDescendantOf(root)
        )
        if (hit?.hit) {
          const k = Math.max(0.3, hit.distance - 0.35) / wantLen
          targetX = chest.x + toWant.x * k
          targetY = chest.y + toWant.y * k
          targetZ = chest.z + toWant.z * k
        }
        if (!firstFrame && this._seenThroughWall(chest, currentPos))
          currentPos.set(targetX, targetY, targetZ)
      }

      // Target yaw: face same direction as character
      const fwd = node.forward
      const targetYaw = Math.atan2(fwd.x, fwd.z)

      // On first frame, compute offset between where headset faces and where
      // it should face (character direction).
      if (firstFrame) {
        firstFrame = false
        let headWorldYaw = 0
        if (baseExperience.camera.rotationQuaternion) {
          headWorldYaw =
            baseExperience.camera.rotationQuaternion.toEulerAngles().y
        }
        yawOffset = headWorldYaw
        currentYaw = targetYaw - yawOffset
      }

      const adjustedTargetYaw = targetYaw - yawOffset
      const t = Math.min(1, 2 * dt)

      currentPos.x = lerp(currentPos.x, targetX, t)
      currentPos.y = lerp(currentPos.y, targetY, t)
      currentPos.z = lerp(currentPos.z, targetZ, t)

      let yawDiff = adjustedTargetYaw - currentYaw
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2
      currentYaw += yawDiff * t

      // Set rig transform, compensating for camera's local offset from head tracking
      const camLocal = baseExperience.camera.position
      const yawQuat = BABYLON.Quaternion.RotationYawPitchRoll(currentYaw, 0, 0)
      const rotatedLocal = new BABYLON.Vector3()
      BABYLON.Vector3.TransformCoordinatesToRef(
        camLocal,
        BABYLON.Matrix.FromQuaternionToRef(yawQuat, BABYLON.Matrix.Identity()),
        rotatedLocal
      )
      camRig.position.set(
        currentPos.x - rotatedLocal.x,
        currentPos.y - rotatedLocal.y,
        currentPos.z - rotatedLocal.z
      )
      camRig.rotationQuaternion = yawQuat
    })
  }

  /*
  Back in control (out of a vehicle): take the camera back. The camera is made
  once, in setupFollowCamera, and only made active there, so getting out of a
  car left the view on the empty car.
  */
  handleGainFocus() {
    super.handleGainFocus()
    if (this.camera != null) this.setCameraView(this.cameraView)
  }

  async setupFollowCamera() {
    if (this.owner == null || this.entries == null) return
    if (this.xrStuff) {
      await this.xrStuff.exitXR()
      this.owner.xrActive = false
      this.xrStuff = undefined
      this.xrInputProvider = undefined
      // Remove XR provider from composite
      if (this.inputProvider instanceof CompositeInputProvider) {
        for (const p of this.inputProvider.providers) {
          if (p instanceof XRInputProvider) {
            this.inputProvider.remove(p)
            break
          }
        }
      }
    }
    const attrs = this as any
    // Target a point at chest height so the character is centered in frame
    const root = this.entries.rootNodes[0] as BABYLON.Mesh
    const cameraTarget = new BABYLON.TransformNode(
      'camera-target',
      this.owner.scene
    )
    cameraTarget.parent = root
    cameraTarget.position.y = attrs.cameraTargetHeight

    // Named to match cameraType so the render() camera-check is stable (it
    // recreates when this.camera.name !== cameraType).
    const followCamera = new BABYLON.FollowCamera(
      attrs.cameraType,
      BABYLON.Vector3.Zero(),
      this.owner.scene
    )
    followCamera.radius = 5
    followCamera.heightOffset = attrs.cameraHeightOffset
    followCamera.rotationOffset = 180
    followCamera.lockedTarget = cameraTarget as any
    this.camera = followCamera
    this._camSubjectAt = null

    // First-person camera — parented to the ROOT (not the head bone, which would
    // inherit animation bob and be nauseating), at eye height, looking forward.
    const fpv = new BABYLON.FreeCamera(
      'biped-fpv',
      BABYLON.Vector3.Zero(),
      this.owner.scene
    )
    fpv.parent = root
    fpv.position = new BABYLON.Vector3(0, attrs.eyeHeight, 0.15)
    fpv.rotation = BABYLON.Vector3.Zero()
    fpv.minZ = 0.06 // the head mesh is hidden in fpv, so only a small near plane
    this.fpvCamera = fpv

    this.setCameraView(this.cameraView)
  }

  /** Toggle third-person ('chase') vs first-person ('fpv'). In VR the rig reads
   * cameraView; on flat we switch the active camera. Either way the body is
   * hidden in first-person so it isn't in your face (and can't run ahead of the
   * camera) — while still casting its shadow. */
  setCameraView(view: 'chase' | 'fpv') {
    this.cameraView = view
    /*
    THE BODY STAYS VISIBLE IN FIRST PERSON — "true first person".

    It used to be hidden outright, on the reasoning that it would be in your
    face and could run ahead of the camera. The consequence is that you see
    NOTHING of yourself: no arm, no weapon, no legs when you look down. Tonio:
    "In first person view you can't see yourself (your arm or gun). Not sure if
    there's a neat fix for that (don't want the gun floating in the air)."

    Showing only the weapon would be that floating gun, and this rig is a SINGLE
    skinned mesh, so there is no head submesh to hide either. What makes it work
    instead is that the eye camera already sits 0.15 forward of the head bone
    with a 0.06 near plane: the skull is behind the near plane and clips away by
    itself, while the arms, the weapon and the legs are all in front of it.
    */
    this.setBodyHidden(false)
    if (this.owner?.xrActive) return // the XR rig handles the viewpoint in VR
    const cam = view === 'fpv' ? this.fpvCamera : this.camera
    if (cam != null && this.owner != null) {
      this.owner.setActiveCamera(cam, { attach: false })
    }
  }

  /** Hide the WHOLE biped in first-person (robust regardless of head-mesh names,
   * and it kills the body-running-ahead artefact), EXCEPT meshes whose name
   * contains `_fpv` — mark first-person hands/arms/tools that way to keep them.
   * Shadow casting is unaffected: Babylon's shadow generator renders its caster
   * list regardless of `isVisible`, so you still cast a full-body shadow. */
  private setBodyHidden(hidden: boolean) {
    if (hidden && this.hiddenBody.length === 0 && this.entries != null) {
      const root = this.entries.rootNodes[0] as BABYLON.Mesh
      this.hiddenBody = root
        .getChildMeshes()
        .filter((m) => !/_fpv/i.test(m.name))
    }
    for (const m of this.hiddenBody) m.isVisible = !hidden
  }

  connectedCallback() {
    super.connectedCallback()
    const attrs = this as any
    if (attrs.player) {
      // Check if we're inside an inputFocus manager (it will wire input for us)
      const focusManager = this.closest('tosi-b3d-input-focus')
      if (!focusManager) {
        // Legacy: direct child of gameController
        const gcEl = this.closest('tosi-game-controller')
        this.gameController = gcEl as unknown as GameController | undefined
        if (this.gameController) {
          const composite = new CompositeInputProvider(
            this.gameController.getInputProvider()
          )
          this.inputProvider = composite
        }
      }
    }
  }

  /** Swap the model's `skin` material albedo texture (Kenney characters are
   * textureless + reskinned by this PNG). Empty clears it. Matches materials named
   * ~`skin`, or all PBR materials if none is. */
  applySkin(url: string): void {
    if (this.entries == null || this.owner == null) return
    const scene = this.owner.scene
    const mats = new Set<BABYLON.PBRMaterial>()
    for (const n of this.entries.rootNodes) {
      for (const m of n.getChildMeshes()) {
        if (m.material instanceof BABYLON.PBRMaterial) mats.add(m.material)
      }
    }
    const named = [...mats].filter((m) => /skin/i.test(m.name))
    for (const mat of named.length ? named : [...mats]) {
      mat.albedoTexture?.dispose()
      mat.albedoTexture = url ? new BABYLON.Texture(url, scene) : null
      // Kenney character materials export as alphaMode MASK with base-color alpha 0
      // (an FBX-import artifact) → fully clipped/invisible. They're opaque, so force it.
      mat.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_OPAQUE
    }
  }

  private _equipped = new Map<string, BABYLON.InstantiatedEntries>()

  /**
   * Load an accessory GLB and attach it to a named rig bone (`Head`, `RightHand`,
   * `Hips`, …), replacing anything already on that bone. Kenney accessories are
   * origin-authored (their geometry sits at the origin, meant to be positioned BY
   * the bone), so parenting to the bone's node places + animates them correctly.
   */
  equip(boneName: string, url: string): void {
    if (this.entries == null || this.owner == null) return
    const scene = this.owner.scene
    const skeleton = this.entries.skeletons?.[0]
    this.unequip(boneName)
    this.loadAssetContainer(scene, url, (container) => {
      if (this.mesh == null) return // disposed while loading
      const e = container.instantiateModelsToScene(undefined, false, {
        doNotInstantiate: true,
      })
      const acc = e.rootNodes[0] as BABYLON.TransformNode
      const bone =
        skeleton?.bones.find(
          (b) => b.name.toLowerCase() === boneName.toLowerCase()
        ) ?? skeleton?.bones.find((b) => new RegExp(boneName, 'i').test(b.name))
      acc.parent = bone?.getTransformNode?.() ?? this.mesh
      this._equipped.set(boneName, e)
    })
  }

  /** Remove whatever is equipped on a bone. */
  unequip(boneName: string): void {
    const e = this._equipped.get(boneName)
    if (e != null) {
      e.dispose()
      this._equipped.delete(boneName)
    }
  }

  /** A character file, parsed: set it to make the character without a fetch. */
  characterDoc: unknown = null
  /** The character made (a `SceneCharacter`, see character.ts), when it was made from one. */
  figure: any = null

  sceneReady(owner: B3d, scene: BABYLON.Scene) {
    super.sceneReady(owner, scene)
    this._aimIkObs = scene.onAfterAnimationsObservable.add(() =>
      this._aimIk(scene)
    )
    const attrs = this as any
    if (
      (attrs.character !== '' || this.characterDoc != null) &&
      !this.entries
    ) {
      this._loadCharacter(owner, scene).catch((e) =>
        console.warn('<tosi-b3d-biped>: could not make the character', e)
      )
      return
    }
    if (attrs.url !== '' && !this.entries) {
      this.loadAssetContainer(scene, attrs.url, (container) => {
        this._eased.clear()
        this.entries = container.instantiateModelsToScene(undefined, false, {
          doNotInstantiate: true,
        })
        if (this.entries.rootNodes.length !== 1) {
          throw new Error(
            '<tosi-b3d-biped> expects a container with exactly one root node'
          )
        }
        this._modelReady(owner, scene)
      })
    }
  }

  /*
  A CHARACTER IN PLACE OF A MODEL: made from its file (character.ts, loaded
  only here, so a biped without one does not carry MakeHuman), with the clips
  its states name retargeted onto its skeleton and named as they were. The
  result is shaped like a loaded model: one root node, its skeleton, its
  clips, so everything after is the same.
  */
  private async _loadCharacter(owner: B3d, scene: BABYLON.Scene) {
    // The first showing of the scene waits for the character (it is what the
    // page is about); later loads just keep it out of sight until it is ready.
    const release = owner.holdLoading?.('character') ?? (() => {})
    try {
      await this._makeCharacter(owner, scene, release)
    } catch (e) {
      release()
      throw e
    }
  }

  private async _makeCharacter(
    owner: B3d,
    scene: BABYLON.Scene,
    release: () => void
  ) {
    const attrs = this as any
    const [
      {
        makeCharacter,
        loadCharacterAssets,
        DEFAULT_CHARACTER,
        CHARACTER_SOURCES,
      },
      { readCharacter },
      { readSkeleton, retargetClip },
      { assetUrl },
    ] = await Promise.all([
      import('./character.js'),
      import('./character-file.js'),
      import('./retarget-babylon.js'),
      import('./asset-url.js'),
    ])
    const doc =
      this.characterDoc ?? (await (await fetch(attrs.character)).text())
    const { character: c, warnings } = readCharacter(doc, {
      settings: DEFAULT_CHARACTER,
    })
    // The builder keeps its own settings in the file too (the clip, the
    // tailor's): those are expected, and skipped quietly.
    const changes = warnings.filter((w) => !/not a setting here/.test(w))
    if (changes.length)
      console.warn(
        '<tosi-b3d-biped>: the character file, read with changes',
        changes
      )
    const settings: Record<string, any> = c.settings
    // The pictures its materials use (a print chosen from disk), by key.
    const { registerPicture } = await import('./material-pictures.js')
    for (const [key, b64] of Object.entries(c.pictures ?? {}))
      registerPicture(key, b64)
    // A mesh body comes from the page's sources, or from where the file says
    // (a URL, or the mesh itself inside the file).
    const sources = { ...CHARACTER_SOURCES }
    for (const [name, b] of Object.entries(c.bodies ?? {})) {
      if (name in sources) continue
      const pick = b.pick != null ? { pick: b.pick } : {}
      if (b.file)
        sources[name] = {
          file: new File([b.file.bytes as BlobPart], b.file.name),
          ...pick,
        }
      else if (b.url) sources[name] = { url: b.url, ...pick }
    }
    if (settings.source !== 'MakeHuman' && !(settings.source in sources)) {
      console.warn(
        `<tosi-b3d-biped>: the character file does not say where body ${settings.source} comes from; MakeHuman's shown`
      )
      settings.source = 'MakeHuman'
    }
    const assets = await sharedAssets(scene, () => loadCharacterAssets(scene))
    const ch = await makeCharacter(scene, assets, {
      settings,
      sources,
      cloth: c.cloth as any,
      garments: Object.values(c.garments),
      handleMeshes: (meshes) => owner.register({ meshes }),
      // Made at the origin, so out of sight: shown once it stands where the
      // biped is, in its first pose (below).
      hidden: true,
    })
    await ch.ready()
    if (this.owner == null) {
      ch.dispose()
      release()
      return
    }
    // The clips the states name, from the library, retargeted and named as they were.
    const library = await BABYLON.LoadAssetContainerAsync(
      attrs.animations || assetUrl('quaternius/UAL1_core.glb', 5),
      scene
    )
    library.addAllToScene()
    for (const g of library.animationGroups) g.stop()
    const libRoot =
      library.meshes.find((m) => m.name === '__root__') ??
      library.transformNodes[0]
    const from = readSkeleton(library.skeletons[0], libRoot)
    const wanted = new Set([
      ...this.animationStates.map((st: any) => st.animation ?? st.name),
      ...Object.values(AIM_CLIPS).flatMap((c) => Object.values(c)),
    ])
    const clips: BABYLON.AnimationGroup[] = []
    for (const g of library.animationGroups) {
      if (!wanted.has(g.name)) continue
      clips.push(
        retargetClip(g, from, ch.skeleton!, {
          scene,
          name: g.name,
          armSpaceDeg: ch.recipe?.armSpaceDeg,
          footTurnDeg: ch.recipe?.footTurnDeg,
        })
      )
    }
    library.dispose()
    // The root the biped moves: the character stands on it, soles on y = 0.
    const root = new BABYLON.Mesh('biped-character', scene)
    ch.root.parent = root
    ch.groundFor(clips.find((g) => g.name === 'Idle_Loop') ?? null)
    this.figure = ch
    this._eased.clear()
    this.entries = {
      rootNodes: [root],
      skeletons: ch.shown ? [ch.shown.built.skeleton] : [],
      animationGroups: clips,
      dispose: () => {
        for (const g of clips) g.dispose()
        ch.dispose()
        root.dispose()
      },
    } as unknown as BABYLON.InstantiatedEntries
    this._modelReady(owner, scene)
    // Two frames: the first places it and plays its first clip, the second
    // draws that; then it appears, standing where it belongs.
    let frames = 0
    const reveal = scene.onAfterRenderObservable.add(() => {
      if (++frames < 2) return
      scene.onAfterRenderObservable.remove(reveal)
      if (this.figure === ch) ch.root.setEnabled(true)
      release()
    })
  }

  /*
  THE FOLLOW CAMERA GOES WITH THE ORIGIN. It eases toward its target in world
  space and is nobody's child, so a shift that moved the biped left it where
  it was: it took seconds to swoop back across four kilometres, and the
  terrain, seeing the camera that far off, moved the origin again.
  */
  private _cameraOrigin = (dx: number, dz: number) => {
    const cam = this.camera
    if (cam instanceof BABYLON.FollowCamera && cam.parent == null) {
      cam.position.x -= dx
      cam.position.z -= dz
    }
  }

  private _modelReady(owner: B3d, scene: BABYLON.Scene) {
    // A biped nobody is driving follows a floating-origin shift (the driven
    // one is the carrier the shift moves, and is moved once).
    const worldRoot = this.entries?.rootNodes[0] as
      | BABYLON.TransformNode
      | undefined
    if (worldRoot) owner.registerWorldRoot(worldRoot)
    owner.removeOriginListener(this._cameraOrigin)
    owner.addOriginListener(this._cameraOrigin)
    const attrs = this as any
    if (this.entries == null) return
    const meshes = this.entries.rootNodes
      .map((node) => node.getChildMeshes())
      .flat()
    this.mesh = this.entries.rootNodes[0] as BABYLON.Mesh
    if (attrs.scale !== 1) this.mesh.scaling.setAll(attrs.scale)
    // Stand where the attributes say NOW. The render that syncs them is a
    // frame away, and in that frame the body stood at the origin facing -z:
    // a turret fired at it there, and an NPC facing the wrong way saw you.
    this.mesh.position.set(attrs.x, attrs.y, attrs.z)
    this.mesh.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(
      (this.yaw * Math.PI) / 180,
      (this.pitch * Math.PI) / 180,
      (this.roll * Math.PI) / 180
    )
    // Derive eye height from the model (after scaling, so it's the real size) so first-person sits at the head, not
    // the origin (the feet). ~0.93 of total height ≈ eye level. Used as a
    // fallback when there's no head node to anchor to.
    const bounds = this.mesh.getHierarchyBoundingVectors()
    const height = bounds.max.y - bounds.min.y
    ;(this as any).eyeHeight = height * 0.93
    this._attachHealth(owner, height)
    this.chaseHeight = height * 1.5
    this.chaseDistance = height * 2.0
    // Find the head BONE node (e.g. `mixamorig:Head`) so first-person anchors
    // to the actual animated head — which moves forward when walking and down
    // when crouching. Exclude meshes so we get the animated joint, not the
    // (static) `head` mesh node.
    this.headNode =
      this.mesh
        .getChildTransformNodes(false)
        .find(
          (n) => /head/i.test(n.name) && !(n instanceof BABYLON.AbstractMesh)
        ) ?? null
    /*
        THE COLLISION BODY STARTS A STEP ABOVE THE FEET.

        Its bottom used to sit exactly ON the feet, which was survivable only
        because the old ground check left the biped floating somewhere in a
        15 cm dead band — that float WAS the clearance. Snapping the feet onto
        the surface removed the float and, with it, the clearance: moving into
        rising ground embedded the ellipsoid in the slope, Babylon refused the
        move, and you stopped dead. Tonio: "you can get stuck on sloped
        surfaces."

        Raising the offset by `STEP_OFFSET` is the standard fix (it is Unity's
        Step Offset): the capsule ignores anything lower than a step, so a slope
        rising under you is not an obstacle, and the ground probe puts the feet
        on the surface afterwards. A wall is still a wall — the capsule above
        the step height is unchanged.

        Kept below `STEP_UP` (the probe's reach), so anything the body walks over
        is something the probe can then stand you on.
        */
    this.mesh.ellipsoid = new BABYLON.Vector3(0.3, STAND_HALF, 0.3)
    this.mesh.ellipsoidOffset = new BABYLON.Vector3(
      0,
      STAND_HALF + STEP_OFFSET,
      0
    )
    this.mesh.checkCollisions = true
    owner.register({ meshes })
    // Skin materials that export as alphaMode MASK + base-color alpha 0 (an FBX
    // artifact) render the character fully invisible; they're opaque, so fix it
    // whether or not a `skin` is applied.
    for (const mm of meshes) {
      const mat = (mm as BABYLON.AbstractMesh).material
      if (mat instanceof BABYLON.PBRMaterial && /skin/i.test(mat.name)) {
        mat.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_OPAQUE
      }
    }
    this.setAnimationState(attrs.initialState)
    if (attrs.skin) this.applySkin(attrs.skin)

    // If inputFocus wired input before GLB loaded, it may have been
    // cleared by a dispose/re-init cycle. Re-wire directly.
    if (attrs.player && this.inputProvider == null) {
      const focusManager = this.closest('tosi-b3d-input-focus') as any
      if (focusManager?.inputMappedProvider) {
        this.inputProvider = new CompositeInputProvider(
          focusManager.inputMappedProvider
        )
      }
    }

    if (/\.glb(\?|#|$)/i.test(attrs.url) && !isOff(attrs.springs))
      void this._fileSprings(owner, scene, attrs.url)

    this.lastUpdate = realNow()
    scene.registerBeforeRender(this._update)
    this.queueRender()
  }

  private _springs: {
    springs: { bones: { reset(): void } }[]
    dispose(): void
  } | null = null
  private _springsOrigin: ((dx: number, dz: number) => void) | null = null

  /*
  A GLB's own springs: the rig recipe its exporter wrote into it, the strands
  already baked into joints, so they run as bone chains. Read from the file's
  bytes (the browser has them cached from the load).
  */
  private async _fileSprings(owner: B3d, scene: BABYLON.Scene, url: string) {
    const entries = this.entries
    try {
      const [{ readGlbRigRecipe, bakedSprings }, { applyRigRecipe }] =
        await Promise.all([
          import('./rigged-body-glb.js'),
          import('./rig-recipe-babylon.js'),
        ])
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
      const recipe = readGlbRigRecipe(bytes)
      const skeleton = entries?.skeletons?.[0]
      if (
        !recipe?.springs?.length ||
        entries == null ||
        skeleton == null ||
        this.entries !== entries
      )
        return
      // The model is instantiated, so its nodes are `Clone of <bone>`, and
      // the springs are found by node name.
      const nodeName = (bone: string) =>
        skeleton.bones.find((b) => b.name === bone)?.getTransformNode()?.name ??
        bone
      const baked = bakedSprings(recipe)
      baked.springs = baked.springs?.map((s) => ({
        ...s,
        ...(s.kind === 'bones' ? { root: nodeName(s.root) } : {}),
        ...(Array.isArray(s.colliders)
          ? {
              colliders: s.colliders.map((c) => ({
                ...c,
                bone: nodeName(c.bone),
              })),
            }
          : {}),
      }))
      const applied = applyRigRecipe(
        scene,
        entries.rootNodes[0] as BABYLON.TransformNode,
        skeleton,
        baked
      )
      if (applied.problems.length)
        console.warn('<tosi-b3d-biped> springs:', applied.problems.join('; '))
      this._springs = applied
      // A big jump of the whole world would fling them: start again instead.
      this._springsOrigin = () => {
        for (const s of applied.springs) s.bones.reset()
      }
      owner.addOriginListener(this._springsOrigin)
    } catch (e) {
      console.warn('<tosi-b3d-biped>: could not read the springs of', url, e)
    }
  }

  sceneDispose() {
    if (this._springsOrigin)
      this.owner?.removeOriginListener(this._springsOrigin)
    this._springsOrigin = null
    this._springs?.dispose()
    this._springs = null
    this.destroyable?.dispose()
    this.destroyable = null
    this.aimTarget?.dispose()
    this.aimTarget = null
    if (this._aimIkObs != null) {
      this.owner?.scene.onAfterAnimationsObservable.remove(this._aimIkObs)
      this._aimIkObs = null
    }
    this._aimIkOf = null
    this._aimIkChain = null
    this._reticle?.dispose()
    this._reticle = null
    // The layer owns AnimationGroups it built; the source clips are the GLB's
    // and are not ours to dispose.
    this._aimLayer?.dispose()
    this._aimLayer = null
    this._aimLayerKey = ''
    if (this.fpvCamera) {
      this.fpvCamera.parent = null
      this.fpvCamera.dispose()
      this.fpvCamera = null
    }
    this.hiddenBody = []
    const worldRoot = this.entries?.rootNodes[0] as
      | BABYLON.TransformNode
      | undefined
    if (worldRoot) this.owner?.unregisterWorldRoot(worldRoot)
    this.owner?.removeOriginListener(this._cameraOrigin)
    if (this.owner != null && this.entries && this.figure) {
      this.owner.scene.unregisterBeforeRender(this._update)
      this.entries.dispose()
      this.figure = null
      this.entries = undefined
      this._eased.clear()
    }
    if (this.owner != null && this.entries) {
      this.owner.scene.unregisterBeforeRender(this._update)
      for (const node of this.entries.rootNodes) {
        node.dispose()
      }
      for (const skeleton of this.entries.skeletons) {
        skeleton.dispose()
      }
      for (const ag of this.entries.animationGroups) {
        ag.dispose()
      }
      this.entries = undefined
      this._eased.clear()
    }
    // The clip playing went with the model: set up again, the same state must
    // start the new model's clip, not be taken as already playing (T-pose).
    this.animationState = undefined
    this.animationGroup = undefined
    this.gameController = undefined
    this.inputProvider = null
    this.xrInputProvider = undefined
    super.sceneDispose()
  }

  render() {
    if (!this.owner) return
    super.render()
    if (this.entries == null) return
    const attrs = this as any
    if (attrs.animation !== '') {
      this.setAnimationState(attrs.animation, attrs.animationSpeed)
    } else if (this.animationGroup && attrs.animationSpeed !== undefined) {
      this.animationGroup.speedRatio = attrs.animationSpeed
    }
    if (this.camera == null || this.camera.name !== attrs.cameraType) {
      switch (attrs.cameraType) {
        case 'xr':
          this.setupXRCamera()
          break
        case 'follow':
          this.setupFollowCamera()
          break
        default:
          if (this.camera != null) {
            if (this.owner?.camera === this.camera) {
              this.owner.camera = undefined
            }
            this.camera.dispose()
            this.camera = undefined
          }
      }
    }
  }
}

export const b3dBiped = B3dBiped.elementCreator()
