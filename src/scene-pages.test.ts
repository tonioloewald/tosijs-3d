import { describe, expect, test } from 'bun:test'
import {
  readScenePage,
  scenePageIndex,
  scenePagePlaces,
  type ScenePage,
} from './scene-pages.js'

describe('a page read from its source', () => {
  test('a module: its title, its parent and order, and whether it has a scene', () => {
    const src = [
      '/*#',
      '# Biped Playground',
      '',
      'A place to run around in.',
      '',
      '```js',
      "import { b3d } from 'tosijs-3d'",
      '```',
      '*/',
      '/*{ "parent": "demos", "order": 10 }*/',
      'export {}',
    ].join('\n')
    expect(readScenePage('src/playground.ts', src)).toEqual({
      slug: 'playground',
      title: 'Biped Playground',
      parent: 'demos',
      order: 10,
      live: true,
    })
  })
  test('a markdown page: its own comment carries the order', () => {
    const md = '# Demos\n\n<!--{"order": 5}-->\n\nWhole scenes.\n'
    expect(readScenePage('src/docs/demos.md', md)).toEqual({
      slug: 'demos',
      title: 'Demos',
      order: 5,
      live: false,
    })
  })
  test('a module with no doc comment is not a page', () => {
    expect(readScenePage('src/x.ts', 'export const x = 1\n')).toBeNull()
  })
  test('an example that is not run (```javascript) is not a scene', () => {
    const src = '/*#\n# notes\n\n```javascript\nfoo()\n```\n*/\n'
    expect(readScenePage('src/notes.ts', src)?.live).toBe(false)
  })
})

const pages: ScenePage[] = [
  { slug: 'ui', title: 'UI', order: 120, live: false },
  { slug: 'demos', title: 'Demos', order: 5, live: false },
  {
    slug: 'playground',
    title: 'Biped Playground',
    parent: 'demos',
    order: 2,
    live: true,
  },
  {
    slug: 'city-drive',
    title: 'City Drive',
    parent: 'demos',
    order: 1,
    live: true,
  },
  { slug: 'b3d-panel', title: 'b3d-panel', parent: 'ui', live: true },
  { slug: 'bar-menu', title: 'bar-menu', parent: 'b3d-panel', live: true },
  { slug: 'reference', title: 'Reference', order: 900, live: false },
  { slug: 'glossary', title: 'Glossary', parent: 'reference', live: false },
]

describe('the pages a scene offers', () => {
  test('those with a scene, and what they hang under', () => {
    expect(scenePageIndex(pages).map((p) => p.slug)).toEqual([
      'ui',
      'demos',
      'playground',
      'city-drive',
      'b3d-panel',
      'bar-menu',
    ])
  })
  test('categories in their order, their pages in theirs; a page with pages leads its own list', () => {
    const places = scenePagePlaces(scenePageIndex(pages))
    expect(places.map((p) => p.label)).toEqual(['Demos', 'UI'])
    const demos = places[0].places as { label?: string; url?: string }[]
    expect(demos.map((p) => [p.label, p.url])).toEqual([
      ['City Drive', '/city-drive/'],
      ['Biped Playground', '/playground/'],
    ])
    const panel = (places[1].places as any[])[0]
    expect(panel.label).toBe('b3d-panel')
    expect(panel.places.map((p: any) => p.label ?? 'rule')).toEqual([
      'b3d-panel',
      'rule',
      'bar-menu',
    ])
    expect(panel.places[0].url).toBe('/b3d-panel/')
  })
})
