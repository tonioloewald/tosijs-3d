/*
POSE NOTES: what the library browser's Pose panel sent (Send to Claude), read
back out of the dev server's debug sink.

  bun run pose-notes            the notes, newest last: when, subject, each frame
  bun run pose-notes --json 1   the newest note as JSON (2 = the one before, …),
                                its parts put back together

A note is replayed in the library browser, through the camera it was made
with, by passing that JSON to the page's `pose.load(note)` (the subject open,
the Pose panel open, then `pose.show(clip, time)` on each frame).
*/
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { frameSummary, type PoseNote } from '../src/pose-solve.js'

type Part = PoseNote & { t: number; part?: number; parts?: number }

/*
ANYTHING THAT CAN REACH THE DEV SERVER CAN POST TO THE SINK, so a note is
printed as data: one line a field, its control characters (a new line, a
terminal's escape codes, the marks that turn text right to left) spelled out,
so its text cannot pass for another note or another sender. A line that is not
a note, down to each bone's turns, is passed over, so one bad line hides
nothing after it.
*/
export const shown = (text: unknown): string =>
  JSON.stringify(typeof text === 'string' ? text : '?')
    .slice(1, -1)
    .replace(
      // DEL and the C1 controls; line separators; direction marks and overrides
      /[\u007f-\u009f\u2028\u2029\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g,
      (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
    )

const isTurn = (q: unknown) =>
  Array.isArray(q) && q.length === 4 && q.every((n) => Number.isFinite(n))
export const isNote = (e: any): e is Part =>
  e?.tag === 'pose-note' &&
  typeof e.t === 'number' &&
  Number.isFinite(new Date(e.t).getTime()) &&
  typeof e.subject === 'string' &&
  typeof e.mesh === 'string' &&
  Array.isArray(e.frames) &&
  e.frames.every(
    (f: any) =>
      typeof f?.clip === 'string' &&
      Number.isFinite(f.time) &&
      Array.isArray(f.moves) &&
      f.bones != null &&
      typeof f.bones === 'object' &&
      Object.values(f.bones).every((c: any) => isTurn(c?.was) && isTurn(c?.now))
  )

/** The notes in the sink's lines, oldest first, the parts of one send put together. */
export function notesIn(lines: string[]): Part[] {
  const parts: Part[] = []
  for (const line of lines) {
    if (!line.includes('"pose-note"')) continue
    try {
      const e = JSON.parse(line)
      if (isNote(e)) parts.push(e)
    } catch {
      /* a line cut short */
    }
  }
  // parts of one send share their subject, file and comment and arrive together
  const notes: Part[] = []
  for (const p of parts.sort((a, b) => a.t - b.t)) {
    const prev = notes[notes.length - 1]
    if (
      prev &&
      (p.part ?? 1) > 1 &&
      prev.mesh === p.mesh &&
      prev.comment === p.comment &&
      p.t - prev.t < 5000
    )
      prev.frames.push(...p.frames)
    else notes.push({ ...p, frames: [...p.frames] })
  }
  return notes
}

/** What `bun run pose-notes` prints for one: when, what of, the comment, each frame. */
export function noteLines(note: Part, number: number): string[] {
  const when = new Date(note.t).toISOString().replace('T', ' ').slice(0, 19)
  return [
    `${number}. ${when}  ${shown(note.subject)} (${shown(note.mesh)})`,
    ...(note.comment ? [`   "${shown(note.comment)}"`] : []),
    ...note.frames.map((f) => `   ${shown(frameSummary(f, 6))}`),
  ]
}

if (import.meta.main) {
  const dir = process.env.TMPDIR ?? tmpdir()
  const sinks = readdirSync(dir)
    .filter((f) => /^tosijs-debug-.*\.jsonl$/.test(f))
    .map((f) => join(dir, f))
    .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs)
  const notes = notesIn(
    sinks.flatMap((file) => readFileSync(file, 'utf8').split('\n'))
  )

  const i = process.argv.indexOf('--json')
  if (i >= 0) {
    const n = Number(process.argv[i + 1] ?? 1)
    const note = notes[notes.length - n]
    if (!note) {
      console.error(`no note ${n} (there are ${notes.length})`)
      process.exit(1)
    }
    const { t: _t, part: _p, parts: _ps, ...rest } = note as any
    console.log(JSON.stringify(rest))
  } else {
    if (!notes.length) console.log('No pose notes in the debug sink.')
    notes.forEach((note, k) => {
      for (const line of noteLines(note, notes.length - k)) console.log(line)
    })
  }
}
