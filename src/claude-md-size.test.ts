import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/*
CLAUDE.md IS LOADED INTO EVERY SESSION, so its size is paid every time. It
reached 224 KB one hard lesson at a time, each paragraph looking load-bearing
to the session that wrote it, and nothing ever took one out. The module map
(over half of it) is MODULES.md now, read on demand.

This is the budget. A lesson about one module goes on its row in MODULES.md;
the reasoning behind a design goes in its *-DESIGN.md. If something must go in
CLAUDE.md and this fails, take something of the same weight out.
*/
const BUDGET_KB = 104

test(`CLAUDE.md stays under ${BUDGET_KB} KB`, () => {
  const bytes = readFileSync(join(import.meta.dir, '..', 'CLAUDE.md')).length
  expect(Math.ceil(bytes / 1024)).toBeLessThanOrEqual(BUDGET_KB)
})

test('every module of src/ that MODULES.md could name is findable there', () => {
  // Not a completeness gate (RELEASING.md's map-drift check is that): only
  // that the map is where the pointer in CLAUDE.md says it is.
  const map = readFileSync(join(import.meta.dir, '..', 'MODULES.md'), 'utf8')
  for (const name of ['tosi-b3d.ts', 'b3d-utils.ts', 'carry-box.ts', 'box.ts'])
    expect(map).toContain(`src/${name}`)
  expect(
    readFileSync(join(import.meta.dir, '..', 'CLAUDE.md'), 'utf8')
  ).toContain('MODULES.md')
})
