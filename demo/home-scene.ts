/*
THE HOME PAGE'S SCENE: a beach, a headland with a volcano at its end and a few clouds.
You are one of three people on the beach: one wanders about, and the guide
explains what tosijs-3d is (and shows some of it: the volcano, a storm, the
night). The sky stays fair until you ask him for the storm.

It goes under the README's intro (see scene-posters). On a headset or a
low-powered device the world is lighter: a shorter view, fewer trees, no
cloud deck.
*/

import { tosi } from 'tosijs'
import {
  b3d,
  b3dSun,
  b3dSkybox,
  b3dLight,
  b3dFog,
  b3dTerrain,
  b3dCloudDeck,
  b3dDecorator,
  b3dWater,
  b3dWeatherCell,
  b3dLightning,
  b3dAmbient,
  b3dBiped,
  b3dNpc,
  b3dConversation,
  b3dInteractive,
  inputFocus,
  ualAnimationStates,
  volcano,
  composeLandforms,
  slider3d,
  assetUrl,
  effectiveTier,
  headsetDevice,
} from '../src/index'
import { GUIDE_TALK, WANDERER_TALK, withAudio } from './home-talk'

// An hour of the sky every eight minutes or so: sunset a quarter of an hour
// in, so it is day while the guide offers you the night.
const { home } = tosi({ home: { time: 16, speed: 2, coverage: 0.25 } })

const MANNEQUIN = () => assetUrl('quaternius/UAL1_core.glb', 5)

/*
THE COAST. The beach runs along x with the sea toward -z: 2.4 m of sand 40 m
inland, the waterline near z = 0, then the seabed shelving to 24 m and staying
there, so nothing rises out of the sea but the headland. Inland, the hills are
the noise's, never lower than the top of the beach.
*/
const SAND_TOP = 2.4
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}
/** The shore's height at `s` metres out to sea from the waterline (negative: inland). */
function shore(s: number): number {
  if (s < 30) return -0.06 * s
  if (s < 250) return -1.8 - (s - 30) * 0.1
  return -23.8
}
/** Land `s` metres out to sea from its waterline (negative: inland), over noise `h`. */
function fromShore(s: number, h: number): number {
  if (s >= -40) return shore(s)
  const floor = SAND_TOP + (-40 - s) * 0.03
  const inland = Math.max(h, floor)
  return floor + (inland - floor) * (1 - smooth((s + 120) / 80))
}
/*
THE HEADLAND: land running out from the east end of the beach to the
volcano, narrow where it leaves the beach and wide round the volcano's foot,
with a beach of its own all round.
*/
const SPINE = [
  { x: 600, z: 40, width: 110 },
  { x: 430, z: -320, width: 160 },
  { x: 60, z: -630, width: 240 },
]
/** Metres out to sea from the headland's waterline at x, z (negative: on it). */
function offHeadland(x: number, z: number): number {
  let best = Infinity
  for (let i = 0; i + 1 < SPINE.length; i++) {
    const a = SPINE[i]
    const b = SPINE[i + 1]
    const ex = b.x - a.x
    const ez = b.z - a.z
    const t = Math.max(
      0,
      Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))
    )
    const d = Math.hypot(x - a.x - ex * t, z - a.z - ez * t)
    best = Math.min(best, d - (a.width + (b.width - a.width) * t))
  }
  // Its waterline wanders, as the beach's does.
  return best + 18 * Math.sin(x / 70 + z / 110) + 8 * Math.sin(z / 31 + 2)
}
function coast(x: number, z: number, h: number): number {
  // The waterline wanders a little along the beach.
  const s = -z + 14 * Math.sin(x / 90) + 6 * Math.sin(x / 37 + 1)
  return Math.max(fromShore(s, h), fromShore(offHeadland(x, z), h))
}

/** A place on the beach, standing on the sand (someone with no mind of their own stays where they start). */
const onSand = (x: number, z: number) => ({ x, z, y: coast(x, z, 0) + 0.02 })

/** Where the volcano is, at the headland's end, and how it starts: smoking, glowing now and then. */
const VOLCANO = { x: 40, z: -660 }
const theVolcano = volcano({
  ...VOLCANO,
  radius: 170,
  height: 60,
  baseLevel: 6,
  craterRadius: 18,
  craterDepth: 12,
  // The headland's own lumps show through the flanks, and ravines run down them.
  flatten: 0.45,
  gullies: 7,
  gullyDepth: 12,
  gullyWidth: 0.16,
  // Green low down, bare rock higher up, the ravines' light and shadow seen,
  // and the land turning to rock gradually most of the way up.
  glow: 0.65,
  apron: 0.75,
  seed: 2,
  activity: 0.5,
})

/** The home page's scene, built fresh each time the page is opened. */
export function homeScene(): HTMLElement {
  const light = headsetDevice() || effectiveTier() === 'low'

  const terrain = b3dTerrain({
    seed: 11,
    biome: 'on',
    surfaceType: 'cylinder',
    radius: 1000,
    cylinderHeight: 1000,
    // Tiles are tileSize × horizScale: 256 m at the finest, which draws the
    // beach within a centimetre of its true height (1024 m tiles drew the sand
    // 0.8 m high, and the guide, placed at the true height, stood in it). More
    // levels carry the coarse tiles out to the volcano.
    tileSize: 32,
    lodLevels: light ? 4 : 5,
    splitFactor: 2,
    reach: light ? 2000 : 4000,
    grossScale: 0.015,
    detailScale: 0.09,
    horizScale: 8,
    grossAmplitude: 70,
    detailAmplitude: 4,
    baseHeight: -10,
    // Hot at sea level, where the biome chart has its beach, and green a few
    // metres up; the volcano's top is bare rock, not snow.
    biomeTemperature: 0.7,
    biomeMoisture: 0.9,
    biomeLapseRate: 0.002,
    // The beach is small: nothing walks far enough to need the origin moved,
    // and the people on it are not moved with it.
    originResetThreshold: 3000,
  }) as any
  terrain.landform = composeLandforms(coast, theVolcano.landform)
  terrain.provinceField = theVolcano.province
  terrain.vents = theVolcano.vents
  terrain.regenerate()

  // Trees inland, none on the beach where people walk.
  const woods = b3dDecorator(
    light ? { budget: 600, radius: 300 } : { budget: 2500, radius: 700 }
  ) as any
  woods.clear = (x: number, z: number) => (Math.hypot(x, z - 15) < 40 ? 0 : 1)

  const hero = b3dBiped({
    url: MANNEQUIN(),
    animationStates: ualAnimationStates(),
    ...onSand(0, 20),
    ry: 0,
    player: true,
    cameraType: 'follow',
    // Low behind you, so the volcano and the sky are in view.
    cameraHeightOffset: 0.9,
  }) as any

  // Every line is a recording (home-talk).
  const guideTalk = b3dConversation() as any
  guideTalk.script = withAudio(GUIDE_TALK)
  const talkToGuide = () => {
    if (!guideTalk.talk || guideTalk.talk.ended) guideTalk.start(hero)
  }
  const guide = b3dBiped(
    {
      url: MANNEQUIN(),
      animationStates: ualAnimationStates(),
      id: 'Guide',
      ...onSand(-2.5, 14),
      ry: 180,
    },
    guideTalk,
    b3dInteractive({ reach: 3, whenActivated: talkToGuide })
  ) as any

  const wandererTalk = b3dConversation() as any
  wandererTalk.script = withAudio(WANDERER_TALK)
  const talkToWanderer = () => {
    if (!wandererTalk.talk || wandererTalk.talk.ended) wandererTalk.start(hero)
  }
  const wanderer = b3dBiped(
    {
      url: MANNEQUIN(),
      animationStates: ualAnimationStates(),
      id: 'Wanderer',
      ...onSand(18, 17),
    },
    // Its ground stops 11 m short of the guide, so the two never crowd each
    // other's name and balloon.
    b3dNpc({ target: 'none', wanderRadius: 9, seed: 4 }),
    wandererTalk,
    b3dInteractive({ reach: 3, whenActivated: talkToWanderer })
  )

  const scene = b3d(
    {
      style: { width: '100%', height: '100%' },
      // The view button switches first and third person (V on a keyboard);
      // the left bumper toggles sneaking (left Shift); the button under the
      // left stick (its click) steps the pace, walk, jog, run (C).
      gamepad: 'left_stick,left_stick_click,right_stick,left_bumper,A,B,view',
      panelTitle: 'tosijs-3d',
      // The wind blows across the view, so smoke and cloud are seen to drift.
      windSpeed: 6,
      windBearingDeg: 90,
      scenePanel: () => [
        slider3d({
          label: 'time of day',
          value: home.time,
          min: 0,
          max: 24,
          step: 0.1,
        }),
        slider3d({
          label: 'time speed',
          value: home.speed,
          min: 0.25,
          max: 1024,
          scale: 'log2',
          step: 1,
          zeroStop: true,
        }),
        ...(light
          ? []
          : [
              slider3d({
                label: 'cloud cover',
                value: home.coverage,
                min: 0,
                max: 1.5,
                step: 0.05,
              }),
            ]),
      ],
    },
    b3dSun({ shadowTextureSize: 2048 }),
    b3dSkybox({
      timeOfDay: home.time,
      realtimeScale: home.speed,
      starfieldCube: '/sky/nebula',
      starfieldData: '/sky/stars',
      starfieldTilt: '12,25,58',
    }),
    b3dLight({ intensity: 0.5, nightIntensity: 0.06, groundColor: '#57523f' }),
    b3dFog({
      syncSkybox: true,
      start: light ? 600 : 1200,
      end: light ? 2200 : 4500,
    }),
    terrain,
    woods,
    ...(light
      ? []
      : [
          b3dCloudDeck({
            altitude: 600,
            coverage: home.coverage,
            orographic: 0.6,
            wind: 6,
            skyClock: 'off',
          }),
        ]),
    b3dLightning({ seed: 3, rate: 3 }),
    b3dAmbient({ preset: 'rain', weather: 'rain', radius: 14 }),
    b3dWater({
      y: 0,
      waterSize: 8000,
      follow: true,
      twoSided: true,
      shore: 'on',
    }),
    guide,
    wanderer,
    inputFocus(hero)
  ) as any

  // What the guide shows you.
  const flags = new Map<string, unknown>()
  let storm: HTMLElement | null = null
  /*
  A TIME-LAPSE, not a jump: the sky runs fast to the hour asked for, the
  clouds racing on its clock, then the day goes back to its own pace. Always
  forward, as a film of the sky would be.
  */
  let endLapse: (() => void) | null = null
  const timeLapse = (to: number, seconds = 6) => {
    endLapse?.()
    const sky = scene.querySelector('tosi-b3d-skybox') as {
      timeOfDay: number
    } | null
    if (sky == null || scene.scene == null) return
    const deck = scene.querySelector('tosi-b3d-cloud-deck') as {
      skyClock: string
    } | null
    const hours = (((to - sky.timeOfDay) % 24) + 24) % 24
    // Already in that part of the day (the hour asked for is under nine
    // hours behind): a lapse would run the whole day round to get there.
    if (hours > 15) return
    const pace = home.speed.value
    // The sky moves realtimeScale × 1e-6 hours a millisecond.
    home.speed.value = Math.max(pace, hours / (seconds * 1000 * 1e-6))
    if (deck != null) deck.skyClock = 'on'
    let last = sky.timeOfDay
    let gone = 0
    const obs = scene.scene.onBeforeRenderObservable.add(() => {
      gone += (((sky.timeOfDay - last) % 24) + 24) % 24
      last = sky.timeOfDay
      if (gone >= hours) endLapse?.()
    })
    endLapse = () => {
      endLapse = null
      scene.scene?.onBeforeRenderObservable.remove(obs)
      home.speed.value = pace
      home.time.value = to
      sky.timeOfDay = to
      if (deck != null) deck.skyClock = 'off'
    }
  }
  const react = (name: string, value: unknown) => {
    if (name === 'erupting')
      terrain.vents = theVolcano.vents?.map((v) => ({
        ...v,
        activity: value ? 1 : 0.5,
      }))
    else if (name === 'night') timeLapse(value ? 20.5 : 9)
    else if (name === 'storm' && value && storm == null) {
      // Upwind of the beach, so the wind brings it in; it passes and is gone.
      storm = b3dWeatherCell({
        x: -350,
        z: -60,
        radius: 450,
        coverage: 1.3,
        storminess: 1,
        precipitation: 0.8,
        drift: 'wind',
        grow: 15,
        lifetime: 150,
      })
      storm.addEventListener(
        'ended',
        () => {
          storm?.remove()
          storm = null
          flags.delete('storm')
        },
        { once: true }
      )
      scene.append(storm)
    }
  }
  // Night is what the sky shows, whoever made it: the guide offers the day
  // back once it is dark, however it got dark.
  const dark = () => {
    const sky = scene.querySelector('tosi-b3d-skybox') as {
      daylight?: number
    } | null
    return (sky?.daylight ?? 1) < 0.5
  }
  guideTalk.host = {
    flag: (name: string) => (name === 'night' ? dark() : flags.get(name)),
    setFlag: (name: string, value: unknown) => {
      flags.set(name, value)
      react(name, value)
    },
  }

  // The guide says hello the first time you come near.
  scene.addEventListener(
    'shown',
    () => {
      let greeted = false
      const obs = scene.scene.onBeforeRenderObservable.add(() => {
        const a = hero.mesh?.position
        const b = guide.mesh?.position
        if (a == null || b == null || Math.hypot(a.x - b.x, a.z - b.z) > 3.5)
          return
        if (!greeted) talkToGuide()
        greeted = true
        scene.scene.onBeforeRenderObservable.remove(obs)
      })
    },
    { once: true }
  )

  return scene
}
