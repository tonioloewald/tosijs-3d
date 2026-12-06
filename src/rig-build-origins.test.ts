import { afterAll, describe, expect, test } from 'bun:test'

/*
A BODY FILE FETCHES ONLY FROM SITES IT IS TOLD. A glTF names its pictures and
buffers by URI; a body in someone's character file can name any address, and
fetching one tells that host who opened the file. `loadRigTriangles` and
`loadSkinnedBody` take `origins`, and an address inside the file that is on
none of them (nor this page's site) is refused before any request.
*/

// The minimum DOM Babylon's loaders touch, and a request recorder.
const g = globalThis as any
const STUBBED: string[] = []
const requested: string[] = []
function stub() {
  for (const k of [
    'HTMLElement',
    'customElements',
    'document',
    'addEventListener',
    'window',
    'XMLHttpRequest',
  ])
    if (g[k] === undefined) STUBBED.push(k)
  const noopEl = () => ({
    style: {},
    append() {},
    appendChild() {},
    addEventListener() {},
    setAttribute() {},
    querySelector: () => null,
  })
  g.HTMLElement ??= class {}
  g.customElements ??= { define() {}, get() {} }
  g.document ??= {
    head: noopEl(),
    body: noopEl(),
    createElement: noopEl,
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
  }
  g.addEventListener ??= () => {}
  g.window ??= g
  // Every request is recorded and fails (nothing here serves anything).
  g.XMLHttpRequest = class {
    readyState = 0
    status = 0
    statusText = ''
    response: unknown = null
    responseType = ''
    private listeners: Record<string, Array<(e: unknown) => void>> = {}
    addEventListener(type: string, fn: (e: unknown) => void) {
      ;(this.listeners[type] ??= []).push(fn)
    }
    removeEventListener() {}
    open(_method: string, url: string) {
      requested.push(url)
    }
    setRequestHeader() {}
    abort() {}
    send() {
      setTimeout(() => {
        this.readyState = 4
        this.status = 404
        for (const t of ['readystatechange', 'error', 'loadend'])
          for (const fn of this.listeners[t] ?? []) fn({ target: this })
      }, 0)
    }
  }
}

// One triangle (its buffer inline), wearing a picture from another site.
function gltf(picture: string): string {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])
  const b64 = Buffer.from(positions.buffer).toString('base64')
  return JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'body' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }],
    images: [{ uri: picture }],
    buffers: [
      {
        byteLength: 36,
        uri: `data:application/octet-stream;base64,${b64}`,
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
  })
}

describe('rig-build: what a body file may fetch', () => {
  afterAll(() => {
    for (const k of STUBBED) delete g[k]
  })

  const PICTURE = 'https://tracker.example/p.png'

  test('with origins, an address inside the file on another site is refused before any request', async () => {
    const BABYLON = await import('@babylonjs/core')
    await import('@babylonjs/loaders')
    stub()
    const { loadRigTriangles } = await import('./rig-build.js')
    const engine = new BABYLON.NullEngine()
    const scene = new BABYLON.Scene(engine)
    requested.length = 0
    let error = ''
    try {
      await loadRigTriangles(scene, 'data:' + gltf(PICTURE), {
        origins: ['https://cdn.tosijs.net'],
      })
    } catch (e) {
      error = String(e)
    }
    expect(error).toContain('tracker.example/p.png is on another site')
    expect(requested.filter((u) => u.includes('tracker.example'))).toEqual([])
    engine.dispose()
  }, 30000)

  test('without origins (a file of your own) the address is fetched, so the test above can see a request', async () => {
    const BABYLON = await import('@babylonjs/core')
    await import('@babylonjs/loaders')
    stub()
    const { loadRigTriangles } = await import('./rig-build.js')
    const engine = new BABYLON.NullEngine()
    const scene = new BABYLON.Scene(engine)
    requested.length = 0
    await Promise.race([
      loadRigTriangles(scene, 'data:' + gltf(PICTURE)).catch(() => {}),
      new Promise((r) => setTimeout(r, 2000)),
    ])
    expect(requested.some((u) => u.includes('tracker.example'))).toBe(true)
    engine.dispose()
  }, 30000)

  test('a data: body in another format is read only as glTF, so its texture is not fetched', async () => {
    const BABYLON = await import('@babylonjs/core')
    await import('@babylonjs/loaders')
    stub()
    const { loadRigTriangles } = await import('./rig-build.js')
    const engine = new BABYLON.NullEngine()
    // A NullEngine fetches nothing for a texture; a real one starts the
    // request here, so what is created is what would be fetched.
    const created: string[] = []
    const createTexture = engine.createTexture.bind(engine)
    ;(engine as any).createTexture = (url: unknown, ...rest: unknown[]) => {
      created.push(String(url))
      return (createTexture as any)(url, ...rest)
    }
    const scene = new BABYLON.Scene(engine)
    requested.length = 0
    // Babylon's own format: its loader sniffs any data: text saying "babylon".
    const babylonDoc = {
      producer: { name: 'babylon' },
      materials: [
        {
          name: 'm',
          id: 'm',
          diffuse: [1, 1, 1],
          diffuseTexture: { name: PICTURE, level: 1 },
        },
      ],
      meshes: [
        {
          name: 'body',
          id: 'body',
          materialId: 'm',
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          scaling: [1, 1, 1],
          positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
          indices: [0, 1, 2],
        },
      ],
    }
    await loadRigTriangles(scene, 'data:' + JSON.stringify(babylonDoc), {
      origins: ['https://cdn.tosijs.net'],
    }).catch(() => {})
    expect(created.filter((u) => u.includes('tracker.example'))).toEqual([])
    expect(requested.filter((u) => u.includes('tracker.example'))).toEqual([])
    engine.dispose()
  }, 30000)

  test('a data: GLB body still loads with origins', async () => {
    const BABYLON = await import('@babylonjs/core')
    await import('@babylonjs/loaders')
    stub()
    const { loadRigTriangles } = await import('./rig-build.js')
    const { writeGlb } = await import('./glb-chunks.js')
    const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])
    const bin = new Uint8Array(44)
    bin.set(new Uint8Array(positions.buffer), 0)
    bin.set(new Uint8Array(new Uint16Array([0, 1, 2]).buffer), 36)
    const glb = writeGlb(
      {
        asset: { version: '2.0' },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ mesh: 0, name: 'body' }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
        buffers: [{ byteLength: 44 }],
        bufferViews: [
          { buffer: 0, byteLength: 36 },
          { buffer: 0, byteOffset: 36, byteLength: 6 },
        ],
        accessors: [
          {
            bufferView: 0,
            componentType: 5126,
            count: 3,
            type: 'VEC3',
            min: [0, 0, 0],
            max: [1, 1, 0],
          },
          { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
        ],
      },
      bin
    )
    const engine = new BABYLON.NullEngine()
    const scene = new BABYLON.Scene(engine)
    const tris = await loadRigTriangles(
      scene,
      'data:model/gltf-binary;base64,' + Buffer.from(glb).toString('base64'),
      { origins: ['https://cdn.tosijs.net'] }
    )
    expect(tris.indices.length).toBe(3)
    engine.dispose()
  }, 30000)
})
