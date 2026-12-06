/*
WHAT THE HOME PAGE'S PEOPLE SAY, as data: the guide's talk and the wanderer's
one line, plus the voice each is rendered in. No engine and no DOM here, so
`bin/bake-talk.ts` reads the same lines the scene plays.

Every line is a recording, rendered once by `bun run bake-talk
demo/home-talk.ts` (Qwen3-TTS on this machine, nothing sent anywhere) into
`static/speech/home/`. A file's name is a hash of the voice, the direction and
the words, so an edited line points at a file not yet rendered until the bake
is run again (it is silent meanwhile, its balloon still shows it).
*/

import type { ConversationScript, ConversationReply } from '../src/conversation'

/** Who says it, how: a Qwen3-TTS speaker and a direction for every line of theirs. */
export const CAST: Record<string, { voice: string; direction: string }> = {
  Guide: {
    voice: 'aiden',
    direction:
      'a friendly, relaxed guide on a sunny beach, warm and unhurried, glad to explain',
  },
  Wanderer: {
    voice: 'ryan',
    direction:
      'murmured and distracted, reciting the numbers to himself as he wanders',
  },
}

/** Words the voice would say wrongly, written as they are said. */
const SAY_AS: [RegExp, string][] = [
  // Finnish: a short o and an unvoiced s ("Tosi" was read "Toe-zee").
  [/tosijs-3d/g, 'Tossy JS 3D'],
  [/\btosijs\b/g, 'Tossy JS'],
  [/\bnpm\b/g, 'N P M'],
  // A lone letter is slurred ("V" was heard as "the").
  [/\bV\b/g, 'Vee'],
  [/Babylon\.js/g, 'Babylon J S'],
]
/** A line as the voice is given it. */
export const spoken = (text: string): string =>
  SAY_AS.reduce((t, [from, to]) => t.replace(from, to), text)

function hash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** Where a line's recording is: its speaker and a hash of what makes the sound. */
export const SPEECH_DIR = 'speech/home'
export function lineFile(speaker: string, text: string): string {
  const cast = CAST[speaker]
  const key = `${cast?.voice}\0${cast?.direction}\0${spoken(text)}`
  return `${SPEECH_DIR}/${speaker.toLowerCase()}-${hash(key)}.mp3`
}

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
    label: 'Bring a storm.',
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
  { id: 'island', label: 'Who made this place?', then: [{ goto: 'island' }] },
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
export const GUIDE_TALK: ConversationScript = {
  start: 'hello',
  player: 'You',
  nodes: {
    hello: {
      lines: [
        say('Hello! Welcome to tosijs-3d.', 'show'),
        say(
          'Try seeing it through your own eyes: the V key, or the view button, takes you in and out of first person.'
        ),
        say('Ask me anything.'),
      ],
      replies: MAIN,
    },
    more: { lines: [say('Anything else?')], replies: MAIN },
    what: {
      lines: [
        say('A library for 3D and VR on the web.'),
        say(
          'A scene is a web component. The sky, the sea, the volcano and me: each is an element inside it.',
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
        say('Watch the volcano.', 'show'),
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
export const WANDERER_TALK: ConversationScript = {
  start: 'numbers',
  player: 'You',
  nodes: {
    numbers: {
      lines: [{ speaker: 'Wanderer', text: '4, 8, 15, 16, 23, 42.' }],
      then: [{ end: true }],
    },
  },
}

/** Every line someone other than the player says, once each. */
export function talkLines(): { speaker: string; text: string; file: string }[] {
  const seen = new Map<
    string,
    { speaker: string; text: string; file: string }
  >()
  for (const script of [GUIDE_TALK, WANDERER_TALK])
    for (const node of Object.values(script.nodes))
      for (const line of node.lines) {
        if (line.speaker === script.player) continue
        const file = lineFile(line.speaker, line.text)
        seen.set(file, { speaker: line.speaker, text: line.text, file })
      }
  return [...seen.values()]
}

/** A script with each line's recording on it (`base` is where `static/` is served). */
export function withAudio(
  script: ConversationScript,
  base = '/'
): ConversationScript {
  const nodes: ConversationScript['nodes'] = {}
  for (const [id, node] of Object.entries(script.nodes))
    nodes[id] = {
      ...node,
      lines: node.lines.map((line) =>
        line.speaker === script.player || CAST[line.speaker] == null
          ? line
          : { ...line, audio: base + lineFile(line.speaker, line.text) }
      ),
    }
  return { ...script, nodes }
}
