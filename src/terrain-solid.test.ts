import { describe, test, expect, beforeAll } from 'bun:test'

/*
A CHARACTER STANDS ON THE TERRAIN. A biped's ground probe and
`moveWithCollisions` see only meshes with `checkCollisions`, and the tiles had
none: a biped put on a terrain fell through it into the sea.

Tiles are pooled and refilled where they are, keeping their transform, and
Babylon caches each submesh's collision vertices by transform. It drops that
cache when the vertices are rewritten (checked), and the last test keeps it so.
*/

let T: typeof import('./b3d-terrain.js')
let BABYLON: typeof import('@babylonjs/core')

beforeAll(async () => {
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
  g.document ??= win.document
  BABYLON = await import('@babylonjs/core')
  T = await import('./b3d-terrain.js')
})

/** A live terrain over a NullEngine, flat at `ground.level` (a landform that ignores the noise). */
function world(ground: { level: number }, attrs: Record<string, unknown> = {}) {
  const scene = new BABYLON.Scene(new BABYLON.NullEngine())
  const camera = new BABYLON.FreeCamera(
    'cam',
    new BABYLON.Vector3(0, 10, 0),
    scene
  )
  scene.activeCamera = camera
  // Properties, not creator config: nothing here is in a document, so an
  // attribute passed to the creator would never be read.
  const el = T.b3dTerrain({}) as any
  Object.assign(el, {
    tileSize: 20,
    lodLevels: 2,
    reach: 80,
    hiResSubdivisions: 8,
    ...attrs,
  })
  el.landform = () => ground.level
  const owner: any = {
    scene,
    register: () => {},
    addSceneListener: () => {},
    whenReady: (cb: () => void) => cb(),
    addDebugSource: () => () => {},
    addOriginListener: () => {},
    removeOriginListener: () => {},
  }
  el.sceneReady(owner, scene)
  return { el, scene }
}

/** Drop a 1 m ball onto the ground at (x, z) from 30 m up; the height its centre stops at. */
function drop(
  scene: import('@babylonjs/core').Scene,
  x: number,
  z: number
): number {
  const ball = BABYLON.MeshBuilder.CreateSphere('ball', { diameter: 1 }, scene)
  ball.position.set(x, 30, z)
  ball.ellipsoid = new BABYLON.Vector3(0.5, 0.5, 0.5)
  ball.computeWorldMatrix(true)
  ball.moveWithCollisions(new BABYLON.Vector3(0, -80, 0))
  const y = ball.position.y
  ball.dispose()
  return y
}

describe('terrain solid', () => {
  test('a body dropped on the terrain stops on it', () => {
    const { scene } = world({ level: 3 })
    const y = drop(scene, 2, 3)
    expect(y).toBeGreaterThan(3.2)
    expect(y).toBeLessThan(3.8)
  })

  test("solid 'off' lets it through", () => {
    const { scene } = world({ level: 3 }, { solid: 'off' })
    expect(drop(scene, 2, 3)).toBeLessThan(-40)
  })

  test('after the ground is rebuilt in place, it stops on the NEW ground', () => {
    const ground = { level: 3 }
    const { el, scene } = world(ground)
    expect(drop(scene, 2, 3)).toBeLessThan(3.8)
    // A generation attribute changing is the budgeted rebuild: each tile is
    // refilled where it is, keeping its transform (regenerate() parks them).
    ground.level = 8
    el.seed = 2
    el.render()
    for (let i = 0; i < 100 && el.pool.some((t: any) => t.stale); i++)
      el.update()
    expect(el.pool.some((t: any) => t.stale)).toBe(false)
    const y = drop(scene, 2, 3)
    expect(y).toBeGreaterThan(8.2)
    expect(y).toBeLessThan(8.8)
  })

  test('busy until the first pass has built anything', () => {
    expect((T.b3dTerrain({}) as any).busy).toBe(true)
  })

  test('busy clears once the pool is full, even when the view wants more', () => {
    // A pool smaller than the view: the rest are never built at this view,
    // and counting them kept busy (and the scene's reveal) waiting forever.
    const { el } = world({ level: 3 }, { poolSize: 4, reach: 400 })
    for (let i = 0; i < 50 && el.busy; i++) el.update()
    expect(el.busy).toBe(false)
  })

  test('covers says where the ground is built', () => {
    const { el } = world({ level: 3 })
    for (let i = 0; i < 50 && el.busy; i++) el.update()
    expect(el.covers(2, 3)).toBe(true)
    expect(el.covers(100000, 100000)).toBe(false)
  })
})
