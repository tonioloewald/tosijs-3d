import { describe, expect, test } from 'bun:test'
import {
  downloads,
  entryHas,
  entryStatus,
  entryUrl,
  filterEntries,
  formatTriangles,
  libraryBase,
  loadCatalogue,
  loadLibrary,
  meshUrl,
  fileUrl,
  previewMesh,
  statusText,
  webUrl,
  type LibraryEntry,
} from './library-catalogue'

const base = {
  tags: [] as string[],
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  reference: null,
  references: [],
  thumb: null,
  preview: null,
  meshes: [],
  original: null,
  rigged: null,
}
const dog: LibraryEntry = {
  ...base,
  slug: 'german-shepherd',
  name: 'German Shepherd',
  plan: 'four-legged',
  tags: ['mammal', 'dog', 'pet'],
  meshes: [
    {
      path: 'tonio/creatures/german-shepherd/german-shepherd-3k.glb',
      bytes: 9e6,
      triangles: 3000,
    },
    {
      path: 'tonio/creatures/german-shepherd/german-shepherd-10k.glb',
      bytes: 11e6,
      triangles: 10000,
    },
  ],
  rigged: {
    joints: 41,
    clips: [{ name: 'walk', seconds: 0.77, speed: 0.85 }],
    meshes: [
      {
        path: 'tonio/creatures/german-shepherd/rigged/german-shepherd-rigged-10k.glb',
        bytes: 13e6,
        triangles: 10000,
      },
    ],
  },
}
const raven: LibraryEntry = {
  ...base,
  slug: 'raven',
  name: 'Raven',
  plan: 'bird',
  tags: ['bird', 'corvid'],
  meshes: [{ path: 'r', bytes: 1, triangles: 10000 }],
}
const thysa: LibraryEntry = {
  ...base,
  slug: 'thysa',
  name: 'Thysa, a hero',
  kind: 'person',
  tags: ['person', 'female'],
  made_for: 'Prince of Destruction 3D',
  original: { triangles: 830000, bytes: 3e7 },
}
const owl: LibraryEntry = {
  ...base,
  slug: 'snowy-owl',
  name: 'Snowy Owl',
  plan: 'bird',
  tags: ['bird', 'owl'],
  references: ['tonio/creatures/snowy-owl/snowy-owl-reference.jpg'],
}
const mech: LibraryEntry = {
  ...base,
  slug: 'mech',
  name: 'Mech',
  kind: 'mech',
  tags: [],
  meshes: [{ path: 'm', bytes: 1, triangles: 8000, joints: 65 }],
}

describe('library-catalogue', () => {
  test('every entry has a status, sheets-only ones included', () => {
    expect([dog, mech, raven, thysa, owl].map(entryStatus)).toEqual([
      'animated',
      'rigged',
      'model',
      'original',
      'reference',
    ])
    expect(statusText(mech)).toBe('Rigged, no clips yet.')
    expect(statusText(owl)).toContain("don't have the mesh yet")
    expect(statusText(raven)).toContain('not rigged')
    expect(statusText(thysa)).toContain('830k')
    expect(statusText(dog)).toContain('1 clip.')
  })

  test('the viewer shows the rigged mesh when there is one, else the one nearest 10k', () => {
    expect(previewMesh(dog)?.path).toContain('rigged')
    expect(previewMesh(raven)?.path).toBe('r')
    expect(previewMesh(owl)).toBeNull()
  })

  test('downloads list every mesh and every rigged mesh', () => {
    expect(downloads(dog).map((d) => d.label)).toEqual([
      '3k triangles',
      '10k triangles',
      '10k triangles, rigged with 1 clip',
    ])
  })

  test('search matches every word across name, plan, kind, tags and made-for', () => {
    const all = [dog, raven, thysa, owl]
    expect(filterEntries(all, 'bird').map((e) => e.slug)).toEqual([
      'raven',
      'snowy-owl',
    ])
    expect(filterEntries(all, 'BIRD owl').map((e) => e.slug)).toEqual([
      'snowy-owl',
    ])
    expect(filterEntries(all, 'destruction').map((e) => e.slug)).toEqual([
      'thysa',
    ])
    expect(filterEntries(all, 'struct')).toEqual([]) // words match from their start
    expect(filterEntries(all, 'shep').map((e) => e.slug)).toEqual([
      'german-shepherd',
    ])
  })

  test('the levels build on each other: reference, model, rig, animations', () => {
    const all = [dog, mech, raven, thysa, owl]
    const at = (level: Parameters<typeof entryHas>[1]) =>
      filterEntries(all, '', level).map((e) => e.slug)
    expect(at('reference')).toEqual(['snowy-owl'])
    expect(at('model')).toEqual(['german-shepherd', 'mech', 'raven', 'thysa'])
    expect(at('rig')).toEqual(['german-shepherd', 'mech'])
    expect(at('animations')).toEqual(['german-shepherd'])
  })

  test('the library is one list across sections, filtered by section, and survives a missing one', async () => {
    const bySection: Record<string, LibraryEntry[]> = {
      creatures: [raven, dog, owl],
      bipeds: [thysa],
    }
    const fake = (async (url: string) => {
      const section = url.split('/').slice(-2)[0]
      return bySection[section]
        ? new Response(
            JSON.stringify({
              credit: 'Tonio Loewald',
              entries: bySection[section],
            })
          )
        : new Response('', { status: 404 })
    }) as unknown as typeof fetch
    const lib = await loadLibrary('https://cdn.example', fake)
    expect(lib.failed).toEqual(['props'])
    expect(lib.entries.map((e) => e.slug)).toEqual([
      'german-shepherd',
      'raven',
      'snowy-owl',
      'thysa',
    ])
    expect(lib.entries.find((e) => e.slug === 'thysa')?.section).toBe('bipeds')
    expect(
      filterEntries(lib.entries, '', undefined, 'bipeds').map((e) => e.slug)
    ).toEqual(['thysa'])
    expect(filterEntries(lib.entries, 'bipeds').map((e) => e.slug)).toEqual([
      'thysa',
    ])
    expect(
      filterEntries(lib.entries, '', 'model', 'creatures').map((e) => e.slug)
    ).toEqual(['german-shepherd', 'raven'])
  })

  test('paths resolve against a given base', async () => {
    expect(
      entryUrl('tonio/props/catalogue.json', 'http://127.0.0.1:8099/assets/')
    ).toBe('http://127.0.0.1:8099/assets/tonio/props/catalogue.json')
    let asked = ''
    let init: RequestInit | undefined
    const fake = (async (url: string, i?: RequestInit) => {
      asked = url
      init = i
      return new Response(JSON.stringify({ entries: [owl] }))
    }) as unknown as typeof fetch
    const cat = await loadCatalogue('creatures', 'https://cdn.example', fake)
    expect(asked).toBe('https://cdn.example/tonio/creatures/catalogue.json')
    expect(init?.cache).toBe('no-cache') // the CDN says keep every file a year
    expect(cat.entries[0].slug).toBe('snowy-owl')
    expect(formatTriangles(1_112_000)).toBe('1.1M')
  })

  test('a level under 10k triangles keeps a decimal, so 1.5k is not called 2k', () => {
    expect(formatTriangles(1500)).toBe('1.5k')
    expect(formatTriangles(2186)).toBe('2.2k')
    expect(formatTriangles(5000)).toBe('5k')
    expect(formatTriangles(5686)).toBe('5.7k')
    expect(formatTriangles(10000)).toBe('10k')
    expect(formatTriangles(11458)).toBe('11k')
    expect(formatTriangles(800)).toBe('800')
  })

  test('a mesh is fetched under its version, so one replaced at the same name is fetched again', () => {
    const mesh = {
      path: 'tonio/creatures/cat/rigged/cat-rigged-10k.glb',
      v: 'e0c11150f4',
      bytes: 1,
      triangles: 10000,
    }
    expect(meshUrl(mesh, 'https://cdn.example')).toBe(
      'https://cdn.example/tonio/creatures/cat/rigged/cat-rigged-10k.glb?v=e0c11150f4'
    )
    expect(meshUrl({ ...mesh, v: undefined }, 'https://cdn.example')).toBe(
      'https://cdn.example/tonio/creatures/cat/rigged/cat-rigged-10k.glb'
    )
  })

  test('fileUrl versions a sheet or thumbnail the catalogue gives a version for', () => {
    const e = { versions: { 'tonio/x/x-reference.jpg': 'abc123' } }
    expect(fileUrl(e, 'tonio/x/x-reference.jpg', 'https://cdn.example')).toBe(
      'https://cdn.example/tonio/x/x-reference.jpg?v=abc123'
    )
    // a file without a version, or a catalogue without the map, keeps its plain address
    expect(
      fileUrl(e, 'tonio/x/x-reference-thumb.jpg', 'https://cdn.example')
    ).toBe('https://cdn.example/tonio/x/x-reference-thumb.jpg')
    expect(fileUrl({}, 'tonio/x/x-reference.jpg', 'https://cdn.example')).toBe(
      'https://cdn.example/tonio/x/x-reference.jpg'
    )
  })
})

describe("libraryBase: what a page's address may point the library at", () => {
  const from = (address: string) => {
    const warn = console.warn
    console.warn = () => {}
    try {
      return libraryBase(undefined, `?library=${encodeURIComponent(address)}`)
    } finally {
      console.warn = warn
    }
  }

  test('this machine, and tosijs.net over https, as the browser reads them', () => {
    expect(from('http://127.0.0.1:8099/assets')).toBe(
      'http://127.0.0.1:8099/assets'
    )
    expect(from('http://localhost:8099/assets/')).toBe(
      'http://localhost:8099/assets'
    )
    expect(from('http://[::1]:8099')).toBe('http://[::1]:8099')
    expect(from('https:cdn.tosijs.net')).toBe('https://cdn.tosijs.net')
    expect(from('https://CDN.tosijs.net/x?y#z')).toBe(
      'https://cdn.tosijs.net/x'
    )
  })

  test('nowhere else', () => {
    for (const address of [
      'https://example.com',
      'https://tosijs.net.example.com',
      'https://eviltosijs.net',
      'https://cdn.tosijs.net@example.com',
      'https://example.com/#cdn.tosijs.net',
      'https://example.com\\@cdn.tosijs.net',
      'https://localhost.example.com',
      'http://cdn.tosijs.net',
      'https://cdn.tosijs.net:8443',
      'ftp://localhost/x',
      'javascript:alert(1)',
      '//example.com',
      'example.com',
      '',
    ])
      expect(from(address)).toBeUndefined()
  })

  test("a page's own base is its own business", () => {
    expect(libraryBase('https://example.com/library', '?library=x')).toBe(
      'https://example.com/library'
    )
    expect(libraryBase(undefined, '')).toBeUndefined()
  })
})

describe('webUrl', () => {
  test('keeps a web address and drops the rest', () => {
    expect(webUrl('https://creativecommons.org/licenses/by/4.0/')).toBe(
      'https://creativecommons.org/licenses/by/4.0/'
    )
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', ' x', ''])
      expect(webUrl(bad)).toBe('')
  })
})
