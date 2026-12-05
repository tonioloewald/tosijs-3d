#!/usr/bin/env bun
/*
 * bake-talk — render a conversation's lines to recordings, on this machine.
 *
 *   bun run bake-talk demo/home-talk.ts
 *
 * The module names its lines and voices (`talkLines()`, `CAST`, `spoken`, and
 * `lineFile` names each line's file under `static/`); see demo/home-talk.ts.
 * Lines whose file is missing are rendered with Qwen3-TTS (mlx-audio, Apple
 * silicon; the model is fetched once into the Hugging Face cache, nothing else
 * leaves the machine), trimmed of silence at both ends, levelled to -16 LUFS
 * and written as mono mp3. Each take is then transcribed back with Whisper and
 * compared with its words; a take that does not match is rendered again (up to
 * three takes, the best kept, a warning printed). Files in the folder that no
 * line names any more are removed, so the folder holds exactly the script.
 *
 * An existing file is never re-rendered: a file's name is a hash of its voice,
 * direction and words, so changing any of them makes a new file. Delete one
 * to hear another take.
 */
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const MODEL = 'mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-8bit'
const WHISPER = 'mlx-community/whisper-small-mlx'
const TAKES = 3
const GOOD = 0.9 // letters and digits in common with the words, 0..1

type Cast = Record<string, { voice: string; direction: string }>
type Line = { speaker: string; text: string; file: string }

const modulePath = process.argv[2]
if (!modulePath) {
  console.error('usage: bun run bake-talk <talk-module.ts>')
  process.exit(1)
}
const talk = (await import(resolve(modulePath))) as {
  CAST: Cast
  spoken: (text: string) => string
  talkLines: () => Line[]
}
const STATIC = resolve('static')
const lines = talk.talkLines()
const dirs = new Set(lines.map((l) => dirname(join(STATIC, l.file))))

// The folder holds exactly the script: what no line names goes.
for (const dir of dirs) {
  mkdirSync(dir, { recursive: true })
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.mp3')) continue
    if (lines.some((l) => join(STATIC, l.file) === join(dir, f))) continue
    rmSync(join(dir, f))
    console.log(`  - ${f} (no line uses it)`)
  }
}

const missing = lines.filter((l) => !existsSync(join(STATIC, l.file)))
console.log(
  `bake-talk: ${lines.length} lines, ${
    lines.length - missing.length
  } rendered already, ${missing.length} to render`
)
if (missing.length === 0) process.exit(0)

const work = mkdtempSync(join(tmpdir(), 'bake-talk-'))
const job = missing.map((l, i) => {
  const cast = talk.CAST[l.speaker]
  if (cast == null) throw new Error(`no voice in CAST for "${l.speaker}"`)
  return {
    id: i,
    voice: cast.voice,
    direction: cast.direction,
    text: talk.spoken(l.text),
    out: join(STATIC, l.file),
  }
})
writeFileSync(join(work, 'job.json'), JSON.stringify(job))

const py = String.raw`
import json, os, re, subprocess, sys, difflib
from mlx_audio.tts.generate import generate_audio
import mlx_whisper

work = sys.argv[1]
job = json.load(open(os.path.join(work, 'job.json')))
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
report = []
for line in job:
    best = None
    for take in range(${TAKES}):
        stem = os.path.join(work, f"{line['id']}-{take}")
        generate_audio(text=line['text'], model='${MODEL}', voice=line['voice'],
                       instruct=line['direction'], file_prefix=stem,
                       audio_format='wav', join_audio=True, save=True, verbose=False)
        mp3 = stem + '.mp3'
        trim = ('silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,'
                'areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.15,'
                'areverse,loudnorm=I=-16:TP=-1.5:LRA=11')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', stem + '.wav', '-af', trim,
                        '-ac', '1', '-ar', '24000', '-codec:a', 'libmp3lame', '-b:a', '64k', mp3],
                       check=True)
        heard = mlx_whisper.transcribe(mp3, path_or_hf_repo='${WHISPER}', language='en')['text'].strip()
        score = difflib.SequenceMatcher(None, norm(heard), norm(line['text'])).ratio()
        if best is None or score > best[0]:
            best = (score, mp3, heard, take + 1)
        if score >= ${GOOD}:
            break
    os.replace(best[1], line['out'])
    report.append({'id': line['id'], 'score': round(best[0], 3), 'heard': best[2], 'takes': best[3]})
    print(json.dumps(report[-1]), flush=True)
json.dump(report, open(os.path.join(work, 'report.json'), 'w'))
`
writeFileSync(join(work, 'bake.py'), py)

const run = spawnSync(
  'uvx',
  [
    '--with',
    'soundfile',
    '--with',
    'mlx-whisper==0.4.3',
    '--from',
    'mlx-audio==0.4.6',
    'python',
    join(work, 'bake.py'),
    work,
  ],
  { stdio: ['ignore', 'inherit', 'inherit'] }
)
if (run.status !== 0 || !existsSync(join(work, 'report.json'))) {
  console.error(`bake-talk: the render failed (exit ${run.status})`)
  process.exit(1)
}

const report = JSON.parse(readFileSync(join(work, 'report.json'), 'utf8')) as {
  id: number
  score: number
  heard: string
  takes: number
}[]
let doubtful = 0
console.log('')
for (const r of report) {
  const line = missing[r.id]
  const ok = r.score >= GOOD
  if (!ok) doubtful++
  console.log(
    `  ${ok ? '✓' : '⚠'} ${line.file}  ${line.speaker}, take ${
      r.takes
    }, ${Math.round(r.score * 100)}%: ${line.text}` +
      (ok ? '' : `\n      heard: ${r.heard}`)
  )
}
rmSync(work, { recursive: true, force: true })
console.log(
  `\nbake-talk: ${report.length} rendered${
    doubtful ? `, ${doubtful} not heard as written (listen to those)` : ''
  }`
)
if (doubtful > 0) process.exit(1)
