/*
THE PAGES OF A DOC SITE AS PLACES TO GO, pure. A site built from doc comments
(this one, with tosijs-ui's doc system) knows each page's title, its parent
and whether it has a live example. `readScenePage` reads that off one source
file; `scenePagePlaces` makes the list of pages a scene's system bar offers
(scene-nav): the categories in their order, under each its pages that have a
scene to show, a page with pages of its own as a list beside it.

No DOM and no file system: the build reads the files (site.config.ts writes
`scene-pages.json`) and the site fetches the result.
*/
import type { NavPlace } from './scene-nav.js'

/** One page of the site, as much as a menu needs. */
export interface ScenePage {
  /** Its address is `/<slug>/`. */
  slug: string
  title: string
  /** The slug of the page it is listed under. */
  parent?: string
  order?: number
  /** It has a live example: a scene to go to. */
  live: boolean
}

/**
 * A page from its source: a `.ts` module's doc comment (the one opened with
 * a hash) and the JSON metadata comment straight after it, or a `.md` page and
 * its `<!--{…}-->`. Null when it is not a page.
 */
export function readScenePage(file: string, source: string): ScenePage | null {
  const slug = file.replace(/^.*\//, '').replace(/\.(ts|md)$/, '')
  let doc: string
  let meta: string | undefined
  if (file.endsWith('.md')) {
    doc = source
    meta = /<!--\s*(\{[\s\S]*?\})\s*-->/.exec(source)?.[1]
  } else {
    const start = source.indexOf('/*#')
    if (start < 0) return null
    const end = source.indexOf('*/', start + 3)
    if (end < 0) return null
    doc = source.slice(start + 3, end)
    meta = /^\s*\/\*\s*(\{[\s\S]*?\})\s*\*\//.exec(source.slice(end + 2))?.[1]
  }
  const title = /^#\s+(.+?)\s*$/m.exec(doc)?.[1]
  if (title == null) return null
  let parent: string | undefined
  let order: number | undefined
  try {
    const m = meta ? JSON.parse(meta) : {}
    if (typeof m.parent === 'string') parent = m.parent
    if (typeof m.order === 'number') order = m.order
  } catch {
    // Metadata that does not parse: a page with none.
  }
  return {
    slug,
    title,
    ...(parent ? { parent } : {}),
    ...(order != null ? { order } : {}),
    live: /```js\b/.test(doc),
  }
}

/**
 * The pages to list: every page with a live example, and each page above one
 * (so it has somewhere to hang).
 */
export function scenePageIndex(pages: ScenePage[]): ScenePage[] {
  const by = new Map(pages.map((p) => [p.slug, p]))
  const keep = new Set<string>()
  for (const p of pages) {
    if (!p.live) continue
    for (let at: ScenePage | undefined = p; at && !keep.has(at.slug); ) {
      keep.add(at.slug)
      at = at.parent ? by.get(at.parent) : undefined
    }
  }
  return pages.filter((p) => keep.has(p.slug))
}

/**
 * The index as places: top-level pages in their order, each a list of the
 * pages under it. A page with a scene of its own AND pages under it leads its
 * own list.
 */
export function scenePagePlaces(pages: ScenePage[]): NavPlace[] {
  const under = new Map<string, ScenePage[]>()
  const slugs = new Set(pages.map((p) => p.slug))
  const top: ScenePage[] = []
  for (const p of pages) {
    if (p.parent && slugs.has(p.parent)) {
      const list = under.get(p.parent) ?? []
      list.push(p)
      under.set(p.parent, list)
    } else top.push(p)
  }
  const inOrder = (list: ScenePage[]) =>
    list
      .slice()
      .sort(
        (a, b) =>
          (a.order ?? Infinity) - (b.order ?? Infinity) ||
          a.title.localeCompare(b.title)
      )
  const place = (p: ScenePage): NavPlace => {
    const kids = inOrder(under.get(p.slug) ?? [])
    const url = `/${p.slug}/`
    if (kids.length === 0) return { label: p.title, url }
    return {
      label: p.title,
      places: [
        ...(p.live ? [{ label: p.title, url }, { separator: true }] : []),
        ...kids.map(place),
      ],
    }
  }
  return inOrder(top).map(place)
}
