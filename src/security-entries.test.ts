/*
THE MODULES THAT DECIDE WHAT AN UNTRUSTED DOCUMENT MAY FETCH are on the list the
release review reads (`releaseDoctor.securityEntries`): a change to one that is
not listed would be called "security surface: none".

`library-browser` asks `libraryBase` too and is left out: the answer is
`library-catalogue`'s, which is listed, and the browser imports most of the
library, so listing it would call every change a security one.
*/
import { expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const listed: string[] = JSON.parse(
  readFileSync(join(root, 'package.json'), 'utf8')
).releaseDoctor.securityEntries

test('every module that asks whether an address is allowed is listed', () => {
  const callers = readdirSync(join(root, 'src'))
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .filter((f) =>
      /\b(allowedUrl|bodyUrlAllowed|libraryBase|webUrl)\(/.test(
        readFileSync(join(root, 'src', f), 'utf8')
      )
    )
    .map((f) => `src/${f}`)
    .filter((f) => f !== 'src/library-browser.ts')
  expect(callers).toContain('src/character-file.ts')
  expect(callers.filter((f) => !listed.includes(f))).toEqual([])
})

test('every listed module exists', () => {
  expect(listed.filter((f) => !existsSync(join(root, f)))).toEqual([])
})
