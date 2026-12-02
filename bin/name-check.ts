/*
THE NAME TEST ON EVERY DEMO: does every control an agent (or a screen reader)
can reach in a demo's settings panel have a name, and a unique one?

  bun run name-check [slug …]      (default: every page under Demos)

Each page runs in headless Chrome through bin/xr-emulate.ts (the dev server
must be up), with its settings panel open and every section opened; the page
side is bin/name-check.js, which runs `nameProblems` (widget-semantics) on
`b3d.agentControls()`. Exits 1 if any page has a problem or fails to load.
*/

import { tmpdir } from 'node:os'
import { join } from 'node:path'

const here = import.meta.dir
const fromArgs = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const docs = (await Bun.file(join(here, '../demo/docs.json')).json()) as {
  filename?: string
  parent?: string
}[]
const slugs =
  fromArgs.length > 0
    ? fromArgs
    : docs
        .filter((d) => d.parent === 'demos' && d.filename != null)
        .map((d) => d.filename!.replace(/\.ts$/, ''))

const out = join(tmpdir(), 'name-check')
let failed = 0
for (const slug of slugs) {
  const run = Bun.spawn(
    [
      'bun',
      join(here, 'xr-emulate.ts'),
      `/${slug}/`,
      '--flat',
      '--wait',
      '25000',
      '--script',
      join(here, 'name-check.js'),
      '--out',
      out,
      '--name',
      slug,
    ],
    { stdout: 'pipe', stderr: 'pipe' }
  )
  const text = await new Response(run.stdout).text()
  await run.exited
  const line = text.split('\n').find((l) => l.startsWith('script: '))
  let result: { error?: string; controls?: number; problems?: string[] }
  try {
    const v = JSON.parse(line!.slice('script: '.length))
    result = typeof v === 'string' ? JSON.parse(v) : { error: String(v) }
  } catch {
    result = { error: line ?? 'no result (did the page load?)' }
  }
  if (result.error) {
    failed++
    console.log(`✗ ${slug}: ${result.error}`)
  } else if (result.problems!.length > 0) {
    failed++
    console.log(
      `✗ ${slug}: ${result.problems!.length} of ${result.controls} controls`
    )
    for (const p of result.problems!) console.log(`    ${p}`)
  } else console.log(`✓ ${slug}: ${result.controls} controls, all named`)
}
process.exit(failed > 0 ? 1 : 0)
