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

const dir = process.env.TMPDIR ?? tmpdir()
const sinks = readdirSync(dir)
  .filter((f) => /^tosijs-debug-.*\.jsonl$/.test(f))
  .map((f) => join(dir, f))
  .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs)

const parts: Part[] = []
for (const file of sinks)
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.includes('"pose-note"')) continue
    try {
      const e = JSON.parse(line)
      if (e.tag === 'pose-note') parts.push(e)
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
    const when = new Date(note.t).toISOString().replace('T', ' ').slice(0, 19)
    console.log(`${notes.length - k}. ${when}  ${note.subject} (${note.mesh})`)
    if (note.comment) console.log(`   "${note.comment}"`)
    for (const f of note.frames) console.log(`   ${frameSummary(f, 6)}`)
  })
}
