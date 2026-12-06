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
})
