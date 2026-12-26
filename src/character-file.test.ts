import { describe, test, expect } from 'bun:test'
import {
  writeCharacter,
  readCharacter,
  bodyUrlAllowed,
  characterOrigins,
  readGlbCharacter,
  CHARACTER_FORMAT,
  CHARACTER_VERSION,
} from './character-file.js'
import { writeGlb } from './glb-chunks.js'

const settings = {
  gender: 0.5,
  hair: 'none',
  blink: true,
  look: { type: 'cloth', inputs: {} },
}
const slots = {
  top: { look: 'as made', material: { type: 'cloth', inputs: {} } },
}
const defaults = { settings, slots }

const ada = {
  name: 'Ada',
  settings: {
    gender: 0.1,
    hair: 'short02',
    blink: false,
    look: { type: 'cloth', inputs: { albedo: '#123456' } },
  },
  cloth: {
    top: { look: 'blue', material: { type: 'cloth', inputs: { recolour: 1 } } },
  },
  tailor: [
    [
      [0.1, 1],
      [0.2, 1],
      [0.2, 0.5],
    ],
  ] as Array<Array<[number, number]>>,
  garments: { cape: new Uint8Array([0, 1, 2, 250, 255]) },
}

describe('character-file', () => {
  test('a character round-trips through JSON, garments included', () => {
    const json = JSON.stringify(
      writeCharacter(ada, { saved: '2026-10-29T00:00:00Z' })
    )
    const { character, warnings } = readCharacter(json, defaults)
    expect(warnings).toEqual([])
    expect(character.name).toBe('Ada')
    expect(character.settings).toEqual(ada.settings)
    expect(character.cloth).toEqual(ada.cloth)
    expect(character.tailor).toEqual(ada.tailor)
    expect(Array.from(character.garments.cape)).toEqual([0, 1, 2, 250, 255])
  })

  test('the pictures its materials use travel with it; a bad one is skipped and said', () => {
    const key = 'picture:abcdef012345/print.png'
    const doc = writeCharacter({ ...ada, pictures: { [key]: 'iVBORw0K' } })
    const raw = JSON.parse(JSON.stringify(doc))
    raw.pictures['not-a-key'] = 'x'
    const { character, warnings } = readCharacter(raw, defaults)
    expect(character.pictures).toEqual({ [key]: 'iVBORw0K' })
    expect(warnings).toEqual(['picture not-a-key: unreadable; skipped'])
  })

  test('the clip files it plays travel with it; a bad one is skipped and said', () => {
    const clips = {
      '02_01.bvh': { kind: 'bvh' as const, bytes: new Uint8Array([72, 73]) },
      'dance.glb': { kind: 'glb' as const, bytes: new Uint8Array([0, 255]) },
    }
    const raw = JSON.parse(JSON.stringify(writeCharacter({ ...ada, clips })))
    raw.clips['odd.fbx'] = { kind: 'fbx', data: 'AA==' }
    const { character, warnings } = readCharacter(raw, defaults)
    expect(Object.keys(character.clips!)).toEqual(['02_01.bvh', 'dance.glb'])
    expect(character.clips!['02_01.bvh'].kind).toBe('bvh')
    expect(Array.from(character.clips!['dance.glb'].bytes)).toEqual([0, 255])
    expect(warnings).toEqual(['clip odd.fbx: unreadable; skipped'])
  })

  test('a mesh body travels with it: a URL as a URL, a file as its bytes', () => {
    const bodies = {
      weasel: {
        file: { name: 'weasel.glb', bytes: new Uint8Array([7, 8, 9, 200]) },
      },
      hero: {
        url: 'https://cdn.tosijs.net/quaternius/hero.glb',
        pick: 'Hero_FullBody',
      },
    }
    const json = JSON.stringify(writeCharacter({ ...ada, bodies }))
    const { character, warnings } = readCharacter(json, defaults)
    expect(warnings).toEqual([])
    expect(character.bodies?.hero).toEqual({
      url: 'https://cdn.tosijs.net/quaternius/hero.glb',
      pick: 'Hero_FullBody',
    })
    expect(character.bodies?.weasel.file?.name).toBe('weasel.glb')
    expect(Array.from(character.bodies!.weasel.file!.bytes)).toEqual([
      7, 8, 9, 200,
    ])
    // A file without bodies (MakeHuman's) has none.
    expect(
      readCharacter(JSON.stringify(writeCharacter(ada)), defaults).character
        .bodies
    ).toBeUndefined()
  })

  test('a body URL is fetched only from this site or the CDN', () => {
    const doc = writeCharacter(ada) as any
    doc.bodies = {
      cdn: { url: 'https://cdn.tosijs.net/tonio/rigging/weasel.glb' },
      here: { url: '/bodies/hero.glb' },
      relative: { url: 'bodies/hero.glb' },
      away: { url: 'https://tracker.example/hero.glb' },
      sneaky: { url: '//tracker.example/hero.glb' },
    }
    const { character, warnings } = readCharacter(doc, defaults)
    expect(Object.keys(character.bodies ?? {}).sort()).toEqual([
      'cdn',
      'here',
      'relative',
    ])
    expect(warnings).toEqual([
      "body away: https://tracker.example/hero.glb is on another site, so it is not fetched (readCharacter's origins trusts more); skipped",
      "body sneaky: //tracker.example/hero.glb is on another site, so it is not fetched (readCharacter's origins trusts more); skipped",
    ])
    // Off a page a path stays a path; what is kept is the resolved address.
    expect(character.bodies?.relative?.url).toBe('/bodies/hero.glb')
    // A page can trust more sites AS WELL as this one and the CDN.
    const trusting = readCharacter(doc, {
      ...defaults,
      origins: ['https://tracker.example'],
    })
    expect(trusting.character.bodies?.away?.url).toBe(
      'https://tracker.example/hero.glb'
    )
    expect(trusting.character.bodies?.cdn?.url).toBe(
      'https://cdn.tosijs.net/tonio/rigging/weasel.glb'
    )
  })

  // Spellings the eye reads as a path and the browser's parser reads as an
  // address on another host (a backslash is a slash, leading blanks and
  // tabs or newlines inside are dropped).
  const SNEAKY = [
    '\\\\evil.example/b.glb',
    '/\\evil.example/b.glb',
    '\\/evil.example/b.glb',
    ' https://evil.example/b.glb',
    '\thttps://evil.example/b.glb',
    'ht\ntps://evil.example/b.glb',
    '\n//evil.example/b.glb',
    ' //evil.example/b.glb',
  ]

  test('bodyUrlAllowed: paths and data here, origins by list', () => {
    const o = ['https://cdn.tosijs.net', 'https://localhost:8030']
    expect(bodyUrlAllowed('/a.glb', o)).toBe(true)
    expect(bodyUrlAllowed('data:model/gltf-binary;base64,AA==', o)).toBe(true)
    expect(bodyUrlAllowed('https://localhost:8030/a.glb', o)).toBe(true)
    expect(bodyUrlAllowed('http://cdn.tosijs.net/a.glb', o)).toBe(false)
    expect(bodyUrlAllowed('https://cdn.tosijs.net.evil.example/a.glb', o)).toBe(
      false
    )
    expect(bodyUrlAllowed('javascript:alert(1)', o)).toBe(false)
    for (const url of SNEAKY)
      expect([url, bodyUrlAllowed(url, o)]).toEqual([url, false])
  })

  test('a picture in a recipe is fetched only from this site or the CDN, and nothing read names another site', () => {
    const doc = writeCharacter({
      ...ada,
      settings: {
        ...ada.settings,
        look: {
          type: 'cloth',
          inputs: {
            albedo: { image: '/\\tracker.example/p.png' },
            normal: { image: 'https://cdn.tosijs.net/fabric/n.png' },
            roughness: { image: 'picture:abc.png', intensity: 0.5 },
          },
        },
      },
      cloth: {
        top: {
          look: 'blue',
          material: {
            type: 'cloth',
            inputs: {
              albedo: { image: 'https://tracker.example/p.png', intensity: 1 },
              recolour: 1,
            },
          },
        },
      },
    }) as any
    doc.bodies = Object.fromEntries(SNEAKY.map((url, i) => [`b${i}`, { url }]))
    const { character, warnings } = readCharacter(doc, defaults)
    const look = character.settings.look as any
    expect(look.inputs.albedo).toBeUndefined()
    expect(look.inputs.normal).toEqual({
      image: 'https://cdn.tosijs.net/fabric/n.png',
    })
    expect(look.inputs.roughness).toEqual({
      image: 'picture:abc.png',
      intensity: 0.5,
    })
    const top = character.cloth.top.material as any
    expect(top.inputs).toEqual({ recolour: 1 })
    expect(character.bodies).toBeUndefined()
    expect(warnings.slice(0, 2)).toEqual([
      'look.inputs.albedo: picture /\\tracker.example/p.png is on another site, so it is not fetched; dropped',
      'cloth.top.material.inputs.albedo: picture https://tracker.example/p.png is on another site, so it is not fetched; dropped',
    ])
    expect(warnings.length).toBe(2 + SNEAKY.length)
    // The document itself is left as it was.
    expect(doc.cloth.top.material.inputs.albedo.image).toBe(
      'https://tracker.example/p.png'
    )
    // The closed set: every address in what was read is on a trusted site.
    const addresses = (v: unknown, out: string[] = []): string[] => {
      if (typeof v === 'string') {
        if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) out.push(v)
      } else if (v instanceof Uint8Array) return out
      else if (Array.isArray(v)) for (const x of v) addresses(x, out)
      else if (v != null && typeof v === 'object')
        for (const x of Object.values(v)) addresses(x, out)
      return out
    }
    const found = addresses(character)
    expect(found).toEqual(['https://cdn.tosijs.net/fabric/n.png'])
    for (const a of found)
      expect(characterOrigins()).toContain(new URL(a).origin)
  })

  // A picture's address is checked wherever it is, and a good one beside it
  // vouches for nothing: `inputs.image` once passed every other input unread.
  for (const decoy of [
    '/x.png',
    'https://cdn.tosijs.net/x.png',
    'data:image/png;base64,AA==',
    'picture:abc.png',
    '',
  ])
    test(`a picture beside the inputs (${
      decoy || 'empty'
    }) lets no other through`, () => {
      const recipe = () => ({
        type: 'cloth',
        image: decoy,
        inputs: {
          image: decoy,
          albedo: { image: 'https://tracker.example/p.png' },
          normal: { image: { image: '//tracker.example/q.png' } },
          list: [{ image: decoy, more: { image: '/\\tracker.example/r.png' } }],
          roughness: { image: '/r.png' },
        },
      })
      const doc = writeCharacter({
        ...ada,
        settings: { ...ada.settings, look: recipe() },
        cloth: { top: { look: 'blue', material: recipe() as any } },
      }) as any
      const { character, warnings } = readCharacter(doc, defaults)
      const read = [character.settings.look, character.cloth.top.material]
      for (const r of read as any[]) {
        expect(JSON.stringify(r)).not.toContain('tracker.example')
        expect(r.inputs.albedo).toBeUndefined()
        expect(r.inputs.roughness).toEqual({ image: '/r.png' })
      }
      expect(warnings.length).toBe(6)
    })

  test('a setting or a material that is itself a picture elsewhere is dropped', () => {
    const away = { image: 'https://tracker.example/p.png', type: 'cloth' }
    const doc = writeCharacter({
      ...ada,
      settings: { ...ada.settings, look: away },
      cloth: { top: { look: 'blue', material: away as any } },
    }) as any
    const { character, warnings } = readCharacter(doc, defaults)
    expect(JSON.stringify(character)).not.toContain('tracker.example')
    expect(character.settings.look).toEqual(defaults.settings.look)
    expect(warnings.length).toBe(2)
  })

  test('a file nested very deep is read, the deep part dropped and said', () => {
    const doc = writeCharacter(ada) as any
    const top: any = {}
    let at = top
    for (let i = 0; i < 100000; i++) at = at.x = {}
    doc.settings.look = top
    const { warnings } = readCharacter(doc, defaults)
    expect(warnings.some((w) => w.endsWith('nested too deep; dropped'))).toBe(
      true
    )
  })

  test('an unreadable body is skipped and said', () => {
    const doc = writeCharacter(ada) as any
    doc.bodies = { odd: { pick: 'x' }, bad: 'no' }
    const { character, warnings } = readCharacter(doc, defaults)
    expect(character.bodies).toBeUndefined()
    expect(warnings).toEqual([
      'body odd: unreadable; skipped',
      'body bad: unreadable; skipped',
    ])
  })

  test('the document says what it is and which layout', () => {
    const doc = writeCharacter(ada)
    expect(doc.format).toBe(CHARACTER_FORMAT)
    expect(doc.version).toBe(CHARACTER_VERSION)
  })

  test('missing settings keep their defaults; unknown and mistyped ones are skipped and said', () => {
    const doc = writeCharacter(ada) as any
    delete doc.settings.blink
    doc.settings.gender = 'very'
    doc.settings.wings = 2
    const { character, warnings } = readCharacter(doc, defaults)
    expect(character.settings.blink).toBe(true)
    expect(character.settings.gender).toBe(0.5)
    expect(character.settings.hair).toBe('short02')
    expect(warnings.some((w) => w.startsWith('gender:'))).toBe(true)
    expect(warnings.some((w) => w.startsWith('wings:'))).toBe(true)
  })

  test('outline points that are not [x, y] numbers are dropped', () => {
    const doc = writeCharacter(ada) as any
    doc.tailor[0].push({ x: 1, y: 2 }, [NaN, 1], 'x')
    expect(readCharacter(doc, defaults).character.tailor).toEqual(ada.tailor)
  })

  test('a slot with no or broken look gets its default', () => {
    const doc = writeCharacter({
      ...ada,
      cloth: { top: { look: 3 as any, material: null } },
    })
    expect(readCharacter(doc, defaults).character.cloth.top).toEqual(slots.top)
  })

  test('read with no slots given, every look the file has comes back', () => {
    // A page that only wears the character (a biped) passes no slots; its
    // tailored clothes came out white when the looks were dropped.
    const doc = writeCharacter({
      ...ada,
      cloth: {
        ...ada.cloth,
        gloves: { look: 3 as any, material: null },
      } as any,
    })
    const { cloth } = readCharacter(doc, { settings }).character
    expect(cloth).toEqual({ top: ada.cloth.top })
  })

  test('not a character, or newer than this reader: refused', () => {
    expect(() => readCharacter({ format: 'something' }, defaults)).toThrow(
      /not a character/
    )
    const doc = { ...writeCharacter(ada), version: CHARACTER_VERSION + 1 }
    expect(() => readCharacter(doc, defaults)).toThrow(/newer/)
  })

  test('a broken garment is skipped, the rest still loads', () => {
    const doc = writeCharacter(ada) as any
    doc.garments.bad = '***'
    const { character, warnings } = readCharacter(doc, defaults)
    expect(character.garments.cape).toBeDefined()
    expect(character.garments.bad).toBeUndefined()
    expect(warnings.some((w) => w.includes('bad'))).toBe(true)
  })
})

describe('in an export', () => {
  test('a GLB carrying the document gives it back; one without gives null', () => {
    const doc = {
      format: CHARACTER_FORMAT,
      version: CHARACTER_VERSION,
      name: 'Ada',
    }
    const glb = writeGlb(
      { asset: { version: '2.0', extras: { tosijsCharacter: doc } } },
      null
    )
    expect(readGlbCharacter(glb)).toEqual(doc)
    expect(
      readGlbCharacter(writeGlb({ asset: { version: '2.0' } }, null))
    ).toBeNull()
  })
})
