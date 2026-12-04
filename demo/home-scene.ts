/*
THE HOME PAGE'S SCENE: a beach, a volcanic island out to sea, a few clouds and
a thunderstorm over the island. You are one of three people on the beach: one
wanders about, and the guide explains what tosijs-3d is (and shows some of
it: the volcano, the weather, the night).

It goes where the README's logo is (see scene-posters). On a headset or a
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
import type { ConversationScript, ConversationReply } from '../src/conversation'

const { home } = tosi({ home: { time: 16.5, speed: 40, coverage: 0.25 } })

const MANNEQUIN = () => assetUrl('quaternius/UAL1_core.glb', 5)

/*
THE COAST. The beach runs along x with the sea toward -z: 2.4 m of sand 40 m
inland, the waterline near z = 0, then the seabed shelving to 24 m and staying
there, so nothing rises out of the sea but the island. Inland, the hills are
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
function coast(x: number, z: number, h: number): number {
  // The waterline wanders a little along the beach.
  const s = -z + 14 * Math.sin(x / 90) + 6 * Math.sin(x / 37 + 1)
  if (s >= -40) return shore(s)
  const floor = SAND_TOP + (-40 - s) * 0.03
  const inland = Math.max(h, floor)
  return floor + (inland - floor) * (1 - smooth((s + 120) / 80))
}

/** A place on the beach, standing on the sand (someone with no mind of their own stays where they start). */
const onSand = (x: number, z: number) => ({ x, z, y: coast(x, z, 0) + 0.02 })

/** Where the island's volcano is, and how it starts: smoking, glowing now and then. */
const ISLAND = { x: 300, z: -1300 }
const theVolcano = volcano({
  ...ISLAND,
  radius: 520,
  height: 320,
  baseLevel: -24,
  craterRadius: 60,
  craterDepth: 45,
  activity: 0.5,
})

/*
THE GUIDE'S TALK: what tosijs-3d is, and three things it can show you, as a
tree. The things it shows are flags the scene reacts to (see `react`).
*/
const say = (text: string, gesture?: string) => ({
  speaker: 'Guide',
  text,
  ...(gesture ? { gesture } : {}),
})
const back: ConversationReply = {
  id: 'back',
  label: 'Something else.',
  then: [{ goto: 'more' }],
}
const SHOW: ConversationReply[] = [
  {
    id: 'erupt',
    label: 'Wake the volcano.',
    when: { not: 'erupting' },
    then: [{ set: 'erupting', value: true }, { goto: 'erupt' }],
  },
  {
    id: 'calm',
    label: 'Calm the volcano.',
    when: { flag: 'erupting' },
    then: [{ set: 'erupting', value: false }, { goto: 'calm' }],
  },
  {
    id: 'storm',
    label: 'Bring the storm here.',
    when: { not: 'storm' },
    then: [{ set: 'storm', value: true }, { goto: 'storm' }],
  },
  {
    id: 'night',
    label: 'Show me the night.',
    when: { not: 'night' },
    then: [{ set: 'night', value: true }, { goto: 'night' }],
  },
  {
    id: 'day',
    label: 'Bring back the day.',
    when: { flag: 'night' },
    then: [{ set: 'night', value: false }, { goto: 'day' }],
  },
  back,
]
const HOW: ConversationReply[] = [
  { id: 'island', label: 'Who made the island?', then: [{ goto: 'island' }] },
  { id: 'vr', label: 'Does it work in VR?', then: [{ goto: 'vr' }] },
  { id: 'people', label: 'Can I make people?', then: [{ goto: 'people' }] },
  { id: 'agents', label: 'Can an AI use it?', then: [{ goto: 'agents' }] },
  { id: 'him', label: 'Who is that?', then: [{ goto: 'him' }] },
  back,
]
const MAIN: ConversationReply[] = [
  { id: 'what', label: 'What is this?', then: [{ goto: 'what' }] },
  { id: 'show', label: 'Show me something.', then: [{ goto: 'show' }] },
  { id: 'how', label: 'Tell me more.', then: [{ goto: 'how' }] },
  { id: 'start', label: 'How do I start?', then: [{ goto: 'start' }] },
  { id: 'bye', label: 'Bye.', then: [{ goto: 'bye' }] },
]
const GUIDE_TALK: ConversationScript = {
  start: 'hello',
  player: 'You',
  nodes: {
    hello: {
      lines: [
        say('Hello! Welcome to tosijs-3d.', 'show'),
        say('Ask me anything.'),
      ],
      replies: MAIN,
    },
    more: { lines: [say('Anything else?')], replies: MAIN },
    what: {
      lines: [
        say('A library for 3D and VR on the web.'),
        say(
          'A scene is a web component. The sky, the sea, the island and me: each is an element inside it.',
          'show'
        ),
        say('Babylon.js does the drawing.'),
      ],
      then: [{ goto: 'more' }],
    },
    show: { lines: [say('Pick one.')], replies: SHOW },
    showMore: { lines: [say('What else?')], replies: SHOW },
    erupt: {
      lines: [
        say('Watch the island.', 'show'),
        say(
          'An effect is particles, light and sound on one clock, written as data. One dial takes it from smoking to erupting.'
        ),
      ],
      then: [{ goto: 'showMore' }],
    },
    calm: {
      lines: [say('Back to smouldering.', 'yes')],
      then: [{ goto: 'showMore' }],
    },
    storm: {
      lines: [
        say('One is coming in on the wind.', 'show'),
        say(
          'Weather is a place that differs: a cell of cloud, rain and lightning. Everything asks what the weather is where it is.'
        ),
      ],
      then: [{ goto: 'showMore' }],
    },
    night: {
      lines: [
        say('Day and night are one sky.', 'show'),
        say(
          'The stars are a whole galaxy, baked into the sky. Give them a moment.'
        ),
      ],
      then: [{ goto: 'showMore' }],
    },
    day: {
      lines: [say('Morning, then.', 'yes')],
      then: [{ goto: 'showMore' }],
    },
    how: { lines: [say('Ask away.')], replies: HOW },
    howMore: { lines: [say('What else?')], replies: HOW },
    island: {
      lines: [
        say(
          'A seed did. The hills, the beach and the volcano are noise, shaped by a few landforms.'
        ),
        say(
          'The trees are placed to a budget, so a phone grows fewer than a desktop.'
        ),
      ],
      then: [{ goto: 'howMore' }],
    },
    vr: {
      lines: [
        say(
          'The same scene, the same panels. If you have a headset, the bar at the top has a button for it.',
          'yes'
        ),
        say(
          'This balloon, the bar and the settings are drawn in SVG, flat and in a headset alike.'
        ),
      ],
      then: [{ goto: 'howMore' }],
    },
    people: {
      lines: [
        say(
          'Bodies, faces, hair and clothes, from sliders. The character builder on this site makes them.',
          'show'
        ),
        say('Any body plays the same animations. He walks the way I do.'),
      ],
      then: [{ goto: 'howMore' }],
    },
    agents: {
      lines: [
        say(
          'Yes. An agent can read this scene by name and walk you about in it.',
          'yes'
        ),
        say(
          'The panels describe themselves too, so a screen reader can use them.'
        ),
      ],
      then: [{ goto: 'howMore' }],
    },
    him: {
      lines: [
        say(
          'Him? He wanders. He has a mind of his own, more or less.',
          'foldArms'
        ),
        say('Ask him something.'),
      ],
      then: [{ goto: 'howMore' }],
    },
    start: {
      lines: [
        say('npm install tosijs-3d, with Babylon beside it.'),
        say(
          'Every page on this site has live examples you can edit in place.',
          'show'
        ),
      ],
      then: [{ goto: 'more' }],
    },
    bye: { lines: [say('Enjoy the beach!', 'yes')], then: [{ end: true }] },
  },
}

/** The wanderer knows one thing. */
const WANDERER_TALK: ConversationScript = {
  start: 'numbers',
  player: 'You',
  nodes: {
    numbers: {
      lines: [{ speaker: 'Wanderer', text: '4, 8, 15, 16, 23, 42.' }],
      then: [{ end: true }],
    },
  },
}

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
    // levels carry the coarse tiles out to the island.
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

  // A THUNDERSTORM over the island, for good.
  const islandStorm = b3dWeatherCell({
    ...ISLAND,
    radius: 700,
    coverage: 1.2,
    storminess: 1,
    precipitation: 0.6,
  })

  const hero = b3dBiped({
    url: MANNEQUIN(),
    animationStates: ualAnimationStates(),
    ...onSand(0, 20),
    ry: 0,
    player: true,
    cameraType: 'follow',
    // Low behind you, so the island and the sky are in view.
    cameraHeightOffset: 0.9,
  }) as any

  // Men's voices where the device has one (Apple's, Google's, Microsoft's).
  const guideTalk = b3dConversation({
    voice: 'Daniel, Google UK English Male, Aaron, Alex, Microsoft Ryan Online (Natural) - English (United Kingdom), on',
  }) as any
  guideTalk.script = GUIDE_TALK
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

  const wandererTalk = b3dConversation({
    voice: 'Rishi, Tom, Evan, Microsoft Guy Online (Natural) - English (United States), Microsoft David, on',
  }) as any
  wandererTalk.script = WANDERER_TALK
  const talkToWanderer = () => {
    if (!wandererTalk.talk || wandererTalk.talk.ended) wandererTalk.start(hero)
  }
  const wanderer = b3dBiped(
    {
      url: MANNEQUIN(),
      animationStates: ualAnimationStates(),
      id: 'Wanderer',
      ...onSand(10, 15),
    },
    b3dNpc({ target: 'none', wanderRadius: 14, seed: 4 }),
    wandererTalk,
    b3dInteractive({ reach: 3, whenActivated: talkToWanderer })
  )

  const scene = b3d(
    {
      style: { width: '100%', height: '100%' },
      gamepad: 'left_stick,right_stick,A,B',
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
    islandStorm,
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
  guideTalk.host = {
    flag: (name: string) => flags.get(name),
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
