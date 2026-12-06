import { afterAll, describe, expect, test } from 'bun:test'

// A stand-in AudioContext: enough of Web Audio to see what is wired where.
class Param {
  value = 0
  setValueAtTime(v: number) {
    this.value = v
  }
  setTargetAtTime(v: number) {
    this.value = v
  }
}
class Node {
  kind: string
  out: Node | null = null
  constructor(kind: string) {
    this.kind = kind
  }
  connect(n: Node) {
    this.out = n
    return n
  }
}
const made: Node[] = []
class FakeContext {
  state = 'running'
  currentTime = 0
  sampleRate = 48000
  destination = new Node('destination')
  listener = {
    positionX: new Param(),
    positionY: new Param(),
    positionZ: new Param(),
    forwardX: new Param(),
    forwardY: new Param(),
    forwardZ: new Param(),
    upX: new Param(),
    upY: new Param(),
    upZ: new Param(),
  }
  createGain() {
    const g = Object.assign(new Node('gain'), { gain: new Param() })
    made.push(g)
    return g
  }
  createPanner() {
    const p = Object.assign(new Node('panner'), {
      positionX: new Param(),
      positionY: new Param(),
      positionZ: new Param(),
      panningModel: '',
      distanceModel: '',
      refDistance: 0,
      rolloffFactor: 0,
    })
    made.push(p)
    return p
  }
  createBufferSource() {
    const s = Object.assign(new Node('source'), {
      buffer: null,
      start() {},
      stop() {},
    })
    made.push(s)
    return s
  }
  createBuffer() {
    return {}
  }
  resume() {
    return Promise.resolve()
  }
  suspend() {
    return Promise.resolve()
  }
}
;(globalThis as any).AudioContext = FakeContext
afterAll(() => {
  delete (globalThis as any).AudioContext
})

// The page's one context is module state, and another test file in this
// process can leave it held (a scene built and never shown holds the audio)
// or already made. A fresh copy of the module sees only what these tests set
// up; the query string is what makes it a separate instance.
const isolated = './audio-context.js?isolated'
const { audioContext, listenAt, playClip } = (await import(
  isolated
)) as typeof import('./audio-context.js')

/** The chain from a node to the speakers, by kind. */
const chain = (n: Node | null): string[] => {
  const out: string[] = []
  for (let at = n; at != null; at = at.out) out.push(at.kind)
  return out
}

describe('audio-context: placed recordings', () => {
  test('a clip played at a point goes through a panner there (z flipped for Web Audio)', () => {
    expect(audioContext()).not.toBeNull()
    made.length = 0
    const clip = playClip({} as AudioBuffer, { at: { x: 1, y: 2, z: 3 } })!
    expect(clip).not.toBeNull()
    const source = made.find((n) => n.kind === 'source')!
    expect(chain(source)).toEqual(['source', 'gain', 'panner', 'destination'])
    const pan = made.find((n) => n.kind === 'panner') as any
    expect(pan.panningModel).toBe('HRTF')
    expect(pan.refDistance).toBe(3)
    expect([
      pan.positionX.value,
      pan.positionY.value,
      pan.positionZ.value,
    ]).toEqual([1, 2, -3])
    // It follows the speaker.
    clip.place({ x: -4, y: 1.5, z: 10 })
    expect([
      pan.positionX.value,
      pan.positionY.value,
      pan.positionZ.value,
    ]).toEqual([-4, 1.5, -10])
  })

  test('a clip played straight has no panner', () => {
    made.length = 0
    const clip = playClip({} as AudioBuffer)!
    const source = made.find((n) => n.kind === 'source')!
    expect(chain(source)).toEqual(['source', 'gain', 'destination'])
    clip.place({ x: 1, y: 1, z: 1 }) // nothing to move: no throw
  })

  test('the ears go where they are put, z flipped', () => {
    listenAt(
      { x: 0, y: 1.7, z: 5 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 1, z: 0 },
      0
    )
    const l = (audioContext() as any).listener
    expect([l.positionX.value, l.positionY.value, l.positionZ.value]).toEqual([
      0, 1.7, -5,
    ])
    expect([l.forwardX.value, l.forwardY.value, l.forwardZ.value]).toEqual([
      0, 0, -1,
    ])
    expect([l.upX.value, l.upY.value, l.upZ.value]).toEqual([0, 1, -0])
  })
})
