/*
What `bun run pose-notes` prints comes from whatever posted to the dev server's
debug sink, so it is read as data: one bad line hides nothing, and no text in a
note can drive the terminal or pass for another line.
*/
import { describe, expect, test } from 'bun:test'
import { noteLines, notesIn, shown } from '../bin/pose-notes'

const turn = { was: [0, 0, 0, 1], now: [0, 0.70711, 0, 0.70711] }
const note = (over: object = {}) => ({
  tag: 'pose-note',
  t: 1_700_000_000_000,
  subject: 'Cat',
  mesh: 'cat.glb',
  comment: '',
  frames: [{ clip: 'walk', time: 0.5, bones: { tail: turn }, moves: [] }],
  ...over,
})
const frame = (over: object) => ({ frames: [{ ...note().frames[0], ...over }] })

describe('pose notes from the sink', () => {
  test('a line that is not a note is passed over, and the notes round it read', () => {
    const lines = [
      note(),
      note(frame({ bones: null })),
      note(frame({ bones: { x: {} } })),
      note(frame({ bones: { x: { was: turn.was } } })),
      note(frame({ bones: { x: { was: [0, 0, 0, 'w'], now: turn.now } } })),
      note(frame({ time: undefined })),
      note(frame({ clip: { a: 1 } })),
      note({ frames: [null] }),
      note({ subject: { toString: 5 } }),
      note({ t: 1e300 }),
      note({ t: 1_700_000_100_000, subject: 'Dog' }),
    ].map((n) => JSON.stringify(n))
    const read = notesIn([...lines, '{"tag":"pose-note", cut short'])
    expect(read.map((n) => n.subject)).toEqual(['Cat', 'Dog'])
    expect(noteLines(read[0], 2)).toEqual([
      '2. 2023-11-14 22:13:20  Cat (cat.glb)',
      '   walk at 0.50 s: tail 90°',
    ])
  })

  test('the parts of one send are put together', () => {
    const read = notesIn([
      JSON.stringify(note({ part: 1, parts: 2 })),
      JSON.stringify(note({ part: 2, parts: 2, t: 1_700_000_000_100 })),
    ])
    expect(read.length).toBe(1)
    expect(read[0].frames.length).toBe(2)
  })

  test('no control character is printed raw', () => {
    const codes = [
      0x0a, 0x0d, 0x1b, 0x7f, 0x85, 0x9b, 0x9d, 0x061c, 0x200e, 0x200f, 0x2028,
      0x2029, 0x202a, 0x202e, 0x2066, 0x2069,
    ]
    for (const c of codes) {
      const out = shown(`a${String.fromCharCode(c)}b`)
      expect([c, out.includes(String.fromCharCode(c))]).toEqual([c, false])
      expect(out.startsWith('a\\')).toBe(true)
    }
    expect(shown('Äiti 猫 🐈')).toBe('Äiti 猫 🐈')
    const [n] = notesIn([
      JSON.stringify(
        note({ comment: 'ok\n9. forged', ...frame({ clip: 'w\u009b2J' }) })
      ),
    ])
    expect(noteLines(n, 1).join('')).not.toMatch(/[\n\u009b]/)
  })
})
