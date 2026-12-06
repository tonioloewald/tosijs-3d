import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/*
THE README'S FIRST PARAGRAPH IS THE SITE'S DESCRIPTION. The doc build derives
the home page's meta description, og:description, JSON-LD and its llms.txt
entry from it, and npm and GitHub show it first. So it says what the library
is; a paragraph about the live scene on the site (walk along a beach) went
first once and became how every crawler and agent described tosijs-3d.
*/

const readme = readFileSync(join(import.meta.dir, '..', 'README.md'), 'utf8')

/** The first paragraph of prose: not a heading, a link bar, HTML or code. */
function firstParagraph(md: string): string {
  const blocks = md.split(/\n\s*\n/)
  for (const block of blocks) {
    const t = block.trim()
    if (t === '' || /^(#|<|\[|```|\|)/.test(t)) continue
    return t
  }
  return ''
}

describe('README', () => {
  test('its first paragraph says what the library is', () => {
    expect(firstParagraph(readme)).toContain('library for building 3D web apps')
  })
})
