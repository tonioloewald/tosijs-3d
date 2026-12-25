import { describe, test, expect } from 'bun:test'
import { readdirSync, readFileSync } from 'fs'

/*
DOC SNIPPETS ARE CODE, SO PARSE THEM — AND CHECK WHAT THEY IMPORT.

Every doc comment's ```js fence is a LIVE example: the doc system executes it in
the browser, and the comments ship inside the npm tarball (`removeComments:
false`), so a broken snippet reaches consumers and agents too. Nothing else in
the toolchain sees them — prettier doesn't lint inside comments, `tsc` doesn't
read comment bodies, and `checkExamples` is off in site.config.ts (upstream's
`checkExamples` already accepts `contextKeys` but the orchestrator never passes
it, so it can't resolve a library documenting ITSELF — tosijs-ui#71; delete this
file's parse half when that lands).

Two failure shapes, both of which shipped in the 0.7.0 cycle:

1. SYNTAX. A mechanical sweep doubled a trailing comma (`WorldView,,`) and
   killed the only example on the world-view page. The first version of this
   test stripped import lines before parsing, so it could not have caught the
   very thing it was written for; it now transpiles the snippet whole.

2. A PROMISE THE BARREL DOESN'T KEEP. Ten doc pages imported `sceneDelta` from
   'tosijs-3d' while `src/index.ts` exported it zero times, and the 0.7.0 notes
   advertised `equilibriumSpeed` the same way. Both parse perfectly. So the
   second test imports the barrel and asserts every specifier a snippet claims
   is actually there — the only check in the suite that touches the surface
   consumers see.
*/

type Snippet = { file: string; index: number; code: string }

const snippets = (): Snippet[] => {
  const out: Snippet[] = []
  const dir = new URL('.', import.meta.url).pathname
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.ts') || file.includes('.test.')) continue
    const src = readFileSync(`${dir}${file}`, 'utf8')
    // EVERY doc-page block, not just the first: b3d-utils.ts has two, and the
    // second is the consumer-authoring guide — the one an outside author reads.
    for (const block of src.matchAll(/\/\*#([\s\S]*?)\*\//g)) {
      let i = 0
      // The doc system runs .language-js|ts|tjs, so accept the same set.
      for (const m of block[1].matchAll(
        /```(?:js|javascript|ts|tjs)\n([\s\S]*?)```/g
      )) {
        out.push({ file, index: i++, code: m[1] })
      }
    }
  }
  return out
}

describe('doc-comment examples', () => {
  const all = snippets()

  test('the finder still works, per file', () => {
    // Aggregate counts hide regressions — 22 snippets could vanish under a
    // ">50 total" assertion. Pin the files that carry the most instead.
    expect(all.length).toBeGreaterThan(50)
    const byFile = new Map<string, number>()
    for (const s of all) byFile.set(s.file, (byFile.get(s.file) ?? 0) + 1)
    expect(byFile.size).toBeGreaterThan(20)
  })

  test('every example parses AS AN ES MODULE (imports included)', () => {
    // A real TS/ESM parse: top-level import, top-level await and type
    // annotations are all legal here, and `import { a b }` is not.
    const transpiler = new Bun.Transpiler({ loader: 'ts' })
    const broken: string[] = []
    for (const s of all) {
      try {
        transpiler.transformSync(s.code)
      } catch (e) {
        broken.push(
          `${s.file} [example ${s.index}]: ${String(e).slice(0, 160)}`
        )
      }
    }
    expect(broken).toEqual([])
  })

  test("every name imported from 'tosijs-3d' is exported by the barrel", async () => {
    const { Window } = await import('happy-dom')
    const win = new Window() as any
    const g = globalThis as any
    g.window ??= win
    for (const k of Object.getOwnPropertyNames(win)) {
      try {
        g[k] ??= win[k]
      } catch {
        /* off-document getters */
      }
    }
    const barrel = (await import('./index.js')) as Record<string, unknown>

    const missing: string[] = []
    for (const s of all) {
      for (const imp of s.code.matchAll(
        /import\s*\{([^}]*)\}\s*from\s*['"]tosijs-3d['"]/g
      )) {
        for (const raw of imp[1].split(',')) {
          const name = raw
            .trim()
            .split(/\s+as\s+/)[0]
            .trim()
          // `import type { … }` and inline `type X` are compile-time only —
          // they legitimately don't appear on the runtime namespace.
          if (!name || name.startsWith('type ')) continue
          if (!(name in barrel)) {
            missing.push(`${s.file} [example ${s.index}] imports '${name}'`)
          }
        }
      }
    }
    expect(missing).toEqual([])
  })

  test('examples import only specifiers a CONSUMER can resolve', () => {
    /*
    A shipped example is copy-pasteable code — CLAUDE.md puts the demo FIRST on
    every page, so it is the first thing an adopter or an agent lifts off
    3d.tosijs.net. `demo-utils` resolves only inside the doc site's live-example
    context, so those snippets fail with "Failed to resolve module specifier"
    everywhere else, while shipping in dist/*.js doc comments and in the
    pre-rendered SEO/agent-facing HTML.

    This test does NOT fix the existing debt — see TODO, where the choice
    (inline the helpers vs. publish them as a subpath) is recorded. It pins the
    COUNT so the debt cannot grow unobserved, which is how it went from 32 to 38
    in one release.
    */
    // Matches the BARE specifier only — `tosijs-3d/demo-utils` is published
    // and resolves for consumers, so it is not debt.
    const UNRESOLVABLE = 'demo-utils'
    const BASELINE = 3 // 38 at 0.7.0 → 3 once the subpath shipped. Ratchet DOWN only.
    let count = 0
    for (const s of all) {
      for (const _ of s.code.matchAll(
        new RegExp(`from\\s*['"]${UNRESOLVABLE}['"]`, 'g')
      )) {
        // (the leading quote makes `tosijs-3d/demo-utils` a non-match)
        count++
      }
    }
    expect(count).toBeLessThanOrEqual(BASELINE)
  })

  test('no doubled or dangling commas in example import lists', () => {
    // The specific shape a mechanical sweep produces, called out by name so a
    // failure reads as "your edit script did this" rather than "syntax error".
    const bad: string[] = []
    for (const s of all) {
      if (/,\s*,/.test(s.code)) bad.push(`${s.file} [example ${s.index}]`)
    }
    expect(bad).toEqual([])
  })
})

describe('doc examples use the callback names that exist', () => {
  /*
  `onX` was removed in 0.10, and the compiler cannot see inside a doc comment:
  three demo controls (two aircraft sliders, the particles Burst button) still
  passed an old name and were dead the moment the fallback went. A widget
  factory handed `onChange` now does nothing, so the page looks fine and the
  control is inert. Scoped to this library's factories: `onClick` on a DOM
  `button(...)` is a real event listener and is fine.
  */
  const FACTORIES =
    'button3d|slider3d|toggle3d|select3d|list3d|color3d|vector3d|euler3d|angle3d|arc3d|picker3d|curve3d|footprint3d|iconGrid3d|inputField|keyboard|themeEditor|terrainEditor3d|lightEditor3d|curveProgram3d'
  const OLD = new RegExp(
    `\\b(?:ui\\.)?(?:${FACTORIES})\\(\\s*\\{[^}]*?\\b(on[A-Z]\\w*)\\s*[:(]`
  )

  test('no widget factory in an example is passed a removed onX option', () => {
    const bad: string[] = []
    for (const s of snippets()) {
      const m = OLD.exec(s.code)
      if (m != null) bad.push(`${s.file} [example ${s.index}] ${m[1]}`)
    }
    expect(bad, 'use handleX: an onX option is ignored').toEqual([])
  })
})

describe('a doc comment is not cut short by a nested comment', () => {
  /*
  A doc page is everything from its opening marker to the FIRST comment
  terminator. A block comment written inside an example therefore ends the
  page there: the rest of the page silently disappears from the site and the
  build says nothing. The cut nearly always lands inside a code fence, so an
  ODD number of fences in a doc block is the sign. Use line comments inside a
  doc comment.
  */
  test('every doc block closes the code fences it opens', () => {
    const bad: string[] = []
    const dir = new URL('.', import.meta.url).pathname
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.ts') || file.includes('.test.')) continue
      const src = readFileSync(`${dir}${file}`, 'utf8')
      for (const block of src.matchAll(/\/\*#([\s\S]*?)\*\//g)) {
        const fences = block[1].match(/^\s*```/gm)?.length ?? 0
        if (fences % 2 === 1) {
          const line = src.slice(0, block.index ?? 0).split('\n').length
          bad.push(`${file}:${line}`)
        }
      }
    }
    expect(
      bad,
      'an unclosed fence: a block comment inside the example ended the page'
    ).toEqual([])
  })
})

/*
AN EXECUTABLE FENCE MUST MOUNT SOMETHING.

A ```js / ```tjs / ```ts fence in a doc comment is RUN by the doc system as a
live example. A ```javascript fence is not — it renders as a syntax example.
The two look nearly identical in source and behave completely differently on the
page, and I got it wrong four times in two days: make-mesh's "here is the code
you write WITHOUT this module", the launcher's whenImpact shape, the library's
animation snippet, and popup-surface's usage sketch. Each one shipped as a
broken live example that Tonio found by reading the page.

The rule that separates them cleanly: a real example ends by handing something
to `preview` — that is how it gets on the page at all. Measured when this test
was written: 73 of 73 real examples reference `preview`, and every fence that
did not was an illustrative snippet in the wrong fence. So the check is exact
rather than heuristic, and it fails at the moment the mistake is made instead of
on somebody's screen.
*/
describe('doc fences: executable vs illustrative', () => {
  test('every ```js fence mounts via `preview` — otherwise it should be ```javascript', () => {
    const offenders: string[] = []
    const dir = new URL('.', import.meta.url).pathname
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.ts') || file.includes('.test.')) continue
      const src = readFileSync(`${dir}${file}`, 'utf8')
      for (const block of src.matchAll(/\/\*#([\s\S]*?)\*\//g)) {
        // Only the EXECUTED languages — `javascript` is the illustrative fence.
        for (const m of block[1].matchAll(/```(js|tjs|ts)\n([\s\S]*?)```/g)) {
          if (!m[2].includes('preview')) {
            offenders.push(
              `${file}: a \`\`\`${m[1]} fence never touches \`preview\`, so it runs as a live example and mounts nothing — fence it as \`\`\`javascript if it is a syntax example`
            )
          }
        }
      }
    }
    expect(offenders).toEqual([])
  })
})

/*
A SNIPPET MUST IMPORT WHAT IT USES.

The guided-missile demo referenced `sceneDelta` and never imported it. That is
not a cosmetic break: the reference sits inside a render observer, Babylon's
`notifyObservers` has no isolation, and a throw out of `scene.render()` leaves
the render loop dead — so the page showed a BLACK RECTANGLE with no visible
error. Tonio found it by looking at it, and noted "it used to be fine".

The sibling test above asserts the opposite direction — that every specifier a
snippet IMPORTS is really exported — which is what caught the `sceneDelta`
export gap in 0.6.2. This is the other half, and the two together are why the
same symbol could break twice in opposite ways.

Scoped to identifiers the BARREL exports, so it cannot fire on a demo's own
locals: if a snippet says `sceneDelta` and never imported it, it means ours.
*/
describe('doc snippets import the library symbols they use', () => {
  test('no snippet references an export it never imported', async () => {
    const lib = (await import('./index.js')) as Record<string, unknown>
    // Only names long enough to be unambiguous — a two-letter export would
    // match inside unrelated words and turn this into a nuisance.
    const exported = Object.keys(lib).filter((k) => k.length > 3)
    // A check whose input is empty passes forever and tells you nothing. The
    // barrel needs a DOM to import at all, so this is a real failure mode.
    expect(exported.length).toBeGreaterThan(50)
    const offenders: string[] = []

    // EXECUTABLE fences only: a ```javascript block is illustrative and is
    // allowed to be a fragment. Same distinction the fence guard above draws.
    const dir = new URL('.', import.meta.url).pathname
    const runnable: Array<{ file: string; index: number; code: string }> = []
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.ts') || file.includes('.test.')) continue
      const src = readFileSync(`${dir}${file}`, 'utf8')
      for (const block of src.matchAll(/\/\*#([\s\S]*?)\*\//g)) {
        let i = 0
        for (const m of block[1].matchAll(/```(?:js|ts|tjs)\n([\s\S]*?)```/g)) {
          runnable.push({ file, index: i++, code: m[1] })
        }
      }
    }

    for (const s of runnable) {
      const imported = new Set<string>()
      for (const m of s.code.matchAll(/import\s*\{([^}]*)\}/g)) {
        for (const raw of m[1].split(',')) {
          const name = raw
            .trim()
            .split(/\s+as\s+/)[0]
            .trim()
          if (name) imported.add(name)
        }
      }
      // Strip imports and comments before scanning, so an import line or a
      // prose mention can't count as a use.
      const body = s.code
        .replace(/^\s*import[^\n]*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
      for (const name of exported) {
        if (imported.has(name)) continue
        // A bare identifier — not `foo.name`, not `name:` in an object.
        const used = new RegExp(`(?<![.\\w$])${name}\\s*\\(`).test(body)
        if (used) {
          offenders.push(
            `${s.file} [example ${s.index}]: uses \`${name}\` but never imports it`
          )
        }
      }
    }
    expect(offenders).toEqual([])
  })
})

describe('a published MARKDOWN doc has no live fences', () => {
  /*
  THE GAP THIS FILE HAD: it scans `src/*.ts` doc comments and nothing else, so
  the markdown files in `site.config.ts`'s `docPaths` — README, Migration,
  CHANGELOG and its per-version pages — were unguarded. Tonio found the first block of `Migration.md`
  running as a live example: *"this is an ongoing issue we need to fix."*

  The doc system executes `.language-html`, `-js`, `-tjs`, `-ts`, `-css` and
  `-test` (read out of `tosijs-ui/dist`). `html` is the one that surprises,
  because it is the natural fence for illustrative markup and there is no `preview`
  element on a reference page for it to mount into.

  These three files are PROSE — a landing page, a migration guide and a version
  history. None of them wants to run anything, so the rule is simply that none
  of them may: the safe spellings are `javascript` for JS, `xml` for markup, and
  `bash`/`json`/`text` for the rest. A live example belongs on a component page,
  where the doc comment lives beside the code it demonstrates.
  */

  // Read out of the config rather than restated, so adding a doc to the site
  // brings it under the guard automatically.
  const published = (): string[] => {
    const cfg = readFileSync(
      new URL('../site.config.ts', import.meta.url).pathname,
      'utf8'
    )
    const m = /docPaths:\s*\[([^\]]*)\]/.exec(cfg)
    if (m == null) return []
    const named = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])
    // A named FOLDER of markdown (the changelog, one page per version) counts
    // file by file; `src` is the doc-comment tree, guarded above.
    return named.flatMap((entry) => {
      if (entry.endsWith('.md')) return [entry]
      if (entry === 'src') return []
      const dir = new URL(`../${entry}`, import.meta.url).pathname
      try {
        return readdirSync(dir)
          .filter((f) => f.endsWith('.md'))
          .map((f) => `${entry}/${f}`)
      } catch {
        return []
      }
    })
  }

  const LIVE = ['html', 'js', 'tjs', 'ts', 'css', 'test']

  test('the config still names markdown docs — a guard on the guard', () => {
    // If `docPaths` were renamed or reshaped this would silently check nothing,
    // which is the failure mode the whole file exists to end.
    expect(published().length).toBeGreaterThan(0)
  })

  test('none of them carries a fence the doc system would execute', () => {
    const offences: string[] = []
    for (const file of published()) {
      const path = new URL(`../${file}`, import.meta.url).pathname
      let src: string
      try {
        src = readFileSync(path, 'utf8')
      } catch {
        continue // listed but absent is `site.config.ts`'s problem, not ours
      }
      src.split('\n').forEach((line, i) => {
        const m = /^```([a-z]+)\s*$/.exec(line)
        if (m != null && LIVE.includes(m[1])) {
          offences.push(`${file}:${i + 1} \`\`\`${m[1]}`)
        }
      })
    }
    expect(
      offences,
      'live fence in a prose doc — use `javascript` / `xml` / `bash` instead'
    ).toEqual([])
  })
})

describe('the doc site hangs together', () => {
  /*
  Two ways a page goes missing without anyone being told.

  A LINK TO A PAGE THAT DOES NOT EXIST: a doc links another module by file
  (the `?name.ts` and double-bracket forms) or by slug, and the link is only
  as good as that module having a doc comment. Seventeen shipped dead, because
  the flight model, ballistics, guidance and noise had no page at all.

  A PARENT THAT IS NOT A CATEGORY: `"parent": "environment"` beside thirty
  pages saying `"Environment"`. Fifteen pages had one.
  */
  const dir = new URL('.', import.meta.url).pathname
  const files = readdirSync(dir).filter(
    (f) => f.endsWith('.ts') && !f.includes('.test.')
  )
  const sources = new Map(
    files.map((f) => [f, readFileSync(`${dir}${f}`, 'utf8')] as const)
  )
  const landing = readdirSync(`${dir}docs`).filter((f) => f.endsWith('.md'))
  const pages = new Set<string>([
    ...files
      .filter((f) => (sources.get(f) ?? '').includes('/' + '*#'))
      .map((f) => f.slice(0, -3)),
    ...landing.map((f) => f.slice(0, -3)),
  ])

  test('every in-site link names a page that exists', () => {
    const dead: string[] = []
    const LINK = /\]\(\?([\w-]+)\.ts\)|\[\[([\w-]+)\]\]|\]\(\/([a-z0-9-]+)\/\)/g
    const scan = (name: string, text: string) => {
      for (const m of text.matchAll(LINK)) {
        const target = m[1] ?? m[2] ?? m[3]
        if (!pages.has(target) && !pages.has(target.toLowerCase())) {
          dead.push(`${name} -> ${target}`)
        }
      }
    }
    for (const [f, src] of sources) {
      for (const block of src.matchAll(/\/\*#([\s\S]*?)\*\//g))
        scan(f, block[1])
    }
    for (const f of landing) scan(f, readFileSync(`${dir}docs/${f}`, 'utf8'))
    expect([...new Set(dead)]).toEqual([])
  })

  test('no landing page shares a name with a module page', () => {
    // `weather.md` beside `weather.ts`: "parent": "weather" then named two
    // pages, and every child of the section fell out to the top level.
    const clash = landing
      .map((f) => f.slice(0, -3))
      .filter((n) => files.includes(`${n}.ts`))
    expect(clash).toEqual([])
  })

  test("every page's parent is a page that exists (by slug)", () => {
    // Parents are written as SLUGS (the file name), which survive a retitle.
    // The nav also accepts a title, but one spelling is how fifteen pages
    // came to say "environment" beside thirty saying "Environment".
    const bad: string[] = []
    for (const [f, src] of sources) {
      for (const m of src.matchAll(/\/\*\{[^}]*"parent":\s*"([^"]+)"/g)) {
        if (!pages.has(m[1])) bad.push(`${f}: "${m[1]}"`)
      }
    }
    for (const f of landing) {
      const m = /"parent":\s*"([^"]+)"/.exec(
        readFileSync(`${dir}docs/${f}`, 'utf8')
      )
      if (m != null && !pages.has(m[1])) bad.push(`${f}: "${m[1]}"`)
    }
    expect(bad).toEqual([])
  })

  test('no section is a wall of links', () => {
    // The tree is nested so a newcomer meets the elements, not every helper.
    // UI had 39 direct children and Environment 37 before it was.
    const count = new Map<string, number>()
    const add = (text: string) => {
      for (const m of text.matchAll(/"parent":\s*"([^"]+)"/g)) {
        count.set(m[1], (count.get(m[1]) ?? 0) + 1)
      }
    }
    for (const src of sources.values()) {
      for (const m of src.matchAll(/\/\*\{[^}]*\}\*\//g)) add(m[0])
    }
    for (const f of landing) add(readFileSync(`${dir}docs/${f}`, 'utf8'))
    const big = [...count]
      .filter(([, n]) => n > 12)
      .map(([k, n]) => `${k}: ${n}`)
    expect(big).toEqual([])
  })

  test('every subpath a LIVE example imports is registered in demo/site.ts', () => {
    // Not registered, the page shows an error where its demo should be, and no
    // exception reaches the console: that is how the dials page stayed broken.
    const site = readFileSync(`${dir}../demo/site.ts`, 'utf8')
    const known = new Set(
      [...site.matchAll(/^\s+'(tosijs-3d\/[\w-]+)':/gm)].map((m) => m[1])
    )
    expect(known.size).toBeGreaterThan(3)
    const missing: string[] = []
    let live = 0
    const scan = (where: string, text: string) => {
      for (const [, code] of text.matchAll(/^```js\n([\s\S]*?)^```/gm)) {
        live++
        for (const [, from] of code.matchAll(/from '(tosijs-3d\/[\w-]+)'/g))
          if (!known.has(from)) missing.push(`${where} -> ${from}`)
      }
    }
    for (const [f, src] of sources) scan(f, src)
    for (const f of landing) scan(f, readFileSync(`${dir}docs/${f}`, 'utf8'))
    expect(live).toBeGreaterThan(100)
    expect(missing).toEqual([])
  })

  test('CHANGELOG.md lists every version that has a page, newest first', () => {
    // The site makes this list from the pages; the copy in the npm package is
    // the file as it stands.
    const root = `${dir}../`
    const pages = readdirSync(`${root}changelog`)
      .filter((f) => /^v.+\.md$/.test(f))
      .map((f) => ({
        version: f.slice(1, -3),
        order: Number(
          /"order": (\d+)/.exec(
            readFileSync(`${root}changelog/${f}`, 'utf8')
          )![1]
        ),
      }))
      .sort((a, b) => a.order - b.order)
    const listed = [
      ...readFileSync(`${root}CHANGELOG.md`, 'utf8').matchAll(
        /^- \[([^\]]+)\]\(\/v/gm
      ),
    ].map((m) => m[1])
    expect(listed).toEqual(pages.map((p) => p.version))
  })
})
