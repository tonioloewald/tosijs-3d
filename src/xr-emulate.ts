/*#
# emulated headset

Does a controller press reach this? Is the frame stereo? An emulated headset
answers both without a headset, in a test that runs in CI. Headless Chrome
runs the page with Meta's [iwer](https://github.com/meta-quest/immersive-web-emulation-runtime)
(a WebXR runtime in plain JavaScript) installed before the page loads. The
page's own Enter VR button starts a session against a fake Quest 3, both eyes
render into the canvas, and a test poses the two controllers and pulls their
triggers.

It is the right check for the half of VR that is not the same as flat: where
the pointer's ray starts. Flat, it starts at the camera; in a headset it starts
at a hand, and code that forgets that is wrong only there. What is DRAWN is
the same in both, so a panel bug is cheaper to find flat.

`xrEmulatorScript()` is the script a page needs: iwer's build plus the
helpers below, for Playwright's `addInitScript` (or Chrome's
`Page.addScriptToEvaluateOnNewDocument`). `iwer` is an optional peer: install
it beside `tosijs-3d` in the project that runs the test.

```typescript
import { test, expect } from '@playwright/test'
import { xrEmulatorScript, XR_EMULATOR_CHROME_ARGS } from 'tosijs-3d/xr-emulate'

// A dev server with a local certificate: ignoreHTTPSErrors is this test's
// context only (see "Certificates" below).
test.use({ launchOptions: { args: XR_EMULATOR_CHROME_ARGS }, ignoreHTTPSErrors: true })

test('a controller press selects the piece', async ({ page }) => {
  await page.addInitScript({ content: await xrEmulatorScript() })
  await page.goto('https://localhost:8032/editor/')
  await page.waitForFunction(() => window.__deep('tosi-b3d')?.scene != null)
  expect(await page.evaluate(() => __xrTest.enter())).toBe(true)
  // A session that is not ticking makes every later reading a lie.
  const f = await page.evaluate(() => __xrTest.frames())
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => __xrTest.frames())).toBeGreaterThan(f)
  await page.evaluate(async () => {
    const piece = __xrTest.b3d().scene.getMeshByName('piece')
    await __xrTest.hold('right')
    await __xrTest.press('right') // the first press after entry may be lost
    await __xrTest.aim('right', piece.getAbsolutePosition())
    await __xrTest.press('right')
  })
})
```

## The helpers

In the page, after `xrEmulatorScript()`:

| | |
| --- | --- |
| `__deep(selector)` | `querySelector` through shadow roots (a doc page nests `tosi-b3d` in one) |
| `__xr` | iwer's device: `__xr.quaternion.set(…)` turns the head, `__xr.position` moves it |
| `__xrTest.b3d()` | the page's `<tosi-b3d>` |
| `__xrTest.enter()` / `exit()` | start or end the session by the page's own button; resolves `true` when settled. `enter()` throws iwer's error when the device could not be made (an unknown `device` preset), kept in `window.__xrErr` |
| `__xrTest.frames()` | the engine's frame count: it must advance in a live session |
| `__xrTest.controller(hand)` | Babylon's input source for `'left'` or `'right'` |
| `__xrTest.ray(hand)` | that controller's pointer ray, in world space |
| `__xrTest.hold(hand, dx, dy, dz)` | park a controller relative to the head (metres; +x right, +y up, −z ahead) |
| `__xrTest.aim(hand, point)` | turn a controller until its ray passes through a world point (a Babylon `Vector3`) |
| `__xrTest.trigger(hand, value)` | set a trigger (1 down, 0 up) |
| `__xrTest.press(hand, ms)` | down, wait, up |
| `__xrTest.wait(ms)` | a promise that resolves after `ms` |

## Traps

Four, none of which says what it is:

1. **iwer declines quietly.** Chrome has a native `navigator.xr`; iwer replaces
   it only with `installRuntime({ forceInstall: true })`, which the script does.
2. **Mono passes for stereo.** With iwer's stereo off the canvas shows one view,
   so a broken stereo frame and a good one look the same. The script turns it
   on (`stereo: false` to compare).
3. **The scene freezes after entry.** `<tosi-b3d>` replaces
   `window.requestAnimationFrame` during a session and flushes it from XR
   frames, and iwer drives XR frames from `window.requestAnimationFrame`, so
   each waits on the other. The script stubs the replacement out as soon as
   `tosi-b3d` is defined, so a page that enters by itself is covered too.
   `frames()` is the check. (`enter()` on a page already in a session
   returns `true` without pressing the button, which would exit.)
4. **The first trigger press after entry may make no pointer-down.** Press once,
   aimed at nothing, before the press you care about.

Flat tests have one of their own: a synthetic pointer event dispatched on the
canvas needs `composed: true`, or it never leaves `<tosi-b3d>`'s shadow root,
and nothing outside it (the radial menu's listener, your own) hears it.

**Its session draws into the canvas's own framebuffer**, and a Quest's does
not, so a question about which framebuffer is cleared still needs a device.
Nor can it say anything about frame rate or multiview.

## Chrome's flags

`XR_EMULATOR_CHROME_ARGS` asks for the real GPU (ANGLE on Metal on a Mac; a
GPU runner elsewhere uses its own, and without one Playwright falls back to
SwiftShader, which renders but is nothing like what ships) and lets sound
start with no one there to click.

**Certificates.** A dev server with a local certificate is best trusted
where the test runs (`mkcert -install`), or per test with Playwright's
`ignoreHTTPSErrors: true`, which covers that test's context only.
`XR_EMULATOR_LOCAL_CERT_ARGS` (`--ignore-certificate-errors`) is there for
raw Chrome or Puppeteer, and turns certificate checks off for every site the
browser opens: use it only in a browser that opens nothing but your own pages.

In a checkout of this repo, `bun bin/xr-emulate.ts <path> --script file.js`
runs the same helpers against the dev server and screenshots both eyes.
*/
/*{ "parent": "utilities", "order": 90 }*/

/** Chrome's flags for a headset test: the real GPU (Metal on a Mac) and sound without a gesture. */
export const XR_EMULATOR_CHROME_ARGS: string[] = [
  ...((globalThis as any).process?.platform === 'darwin'
    ? ['--use-angle=metal']
    : []),
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required',
]

/**
 * Turns certificate checks off for EVERY site the browser opens, so a local
 * dev server's certificate passes. Only for a browser that opens nothing but
 * your own pages; prefer `mkcert -install` or Playwright's `ignoreHTTPSErrors`.
 */
export const XR_EMULATOR_LOCAL_CERT_ARGS: string[] = [
  '--ignore-certificate-errors',
]

export interface XrTestOptions {
  /** One of iwer's device presets (default `metaQuest3`). */
  device?: string
  /** Both eyes (default true). */
  stereo?: boolean
}

/**
 * The page side: `__deep`, `__xr` and `__xrTest`, as a script. It needs iwer's
 * build (`IWER`) loaded first; `xrEmulatorScript` puts the two together.
 */
export function xrTestHelpers(options: XrTestOptions = {}): string {
  const device = options.device ?? 'metaQuest3'
  if (!/^\w+$/.test(device))
    throw new Error(`xrTestHelpers: '${device}' is not an iwer device preset`)
  const stereo = options.stereo ?? true
  return `
window.__deep = (sel, root = document) => {
  const hit = root.querySelector(sel)
  if (hit) return hit
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) { const h = window.__deep(sel, el.shadowRoot); if (h) return h }
  }
  return null
}
try {
  const d = new IWER.XRDevice(IWER[${JSON.stringify(device)}])
  d.installRuntime({ forceInstall: true })
  d.stereoEnabled = ${stereo === false ? 'false' : 'true'}
  window.__xr = d
} catch (e) { window.__xrErr = String(e) }
// Trap 3, for every session, including one the page starts by itself: our rAF
// pump and iwer's frame loop wait on each other.
window.customElements?.whenDefined('tosi-b3d').then(() => {
  const C = window.customElements.get('tosi-b3d')
  if (C) C.prototype._installXrRafPump = () => () => {}
})
window.__xrTest = (() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const b3d = () => window.__deep('tosi-b3d')
  const controller = (hand = 'right') =>
    b3d().xrHelper.input.controllers.find((c) => c.inputSource.handedness === hand)
  const ray = (hand = 'right') => {
    const cam = b3d().scene.activeCamera
    const r = cam.getForwardRay(1e4)
    controller(hand).getWorldPointerRayToRef(r)
    return r
  }
  const cross = (a, c) => [a[1]*c[2]-a[2]*c[1], a[2]*c[0]-a[0]*c[2], a[0]*c[1]-a[1]*c[0]]
  const dot = (a, c) => a[0]*c[0] + a[1]*c[1] + a[2]*c[2]
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l) }
  const arc = (a, c) => {
    a = norm(a); c = norm(c)
    const x = cross(a, c); const w = 1 + dot(a, c); const l = Math.hypot(...x, w)
    return [x[0]/l, x[1]/l, x[2]/l, w/l]
  }
  // v turned by the unit quaternion q.
  const rot = (q, v) => {
    const u = [q[0], q[1], q[2]]
    const t = cross(u, v).map((n) => 2 * n)
    const tt = cross(u, t)
    return [v[0] + q[3]*t[0] + tt[0], v[1] + q[3]*t[1] + tt[1], v[2] + q[3]*t[2] + tt[2]]
  }
  const qmul = (p, q) => [
    p[3]*q[0] + p[0]*q[3] + p[1]*q[2] - p[2]*q[1],
    p[3]*q[1] - p[0]*q[2] + p[1]*q[3] + p[2]*q[0],
    p[3]*q[2] + p[0]*q[1] - p[1]*q[0] + p[2]*q[3],
    p[3]*q[3] - p[0]*q[0] - p[1]*q[1] - p[2]*q[2],
  ]
  return {
    wait, b3d, controller, ray,
    frames: () => b3d().scene.getEngine().frameId,
    async enter() {
      if (window.__xrErr) throw new Error('iwer: ' + window.__xrErr)
      const b = b3d()
      // Already in a session (the page entered by itself): the button would exit.
      if (b.xrActive) return true
      b._installXrRafPump = () => () => {}
      b.parts.enterVrButton.click()
      for (let i = 0; i < 100 && !b.xrActive; i++) await wait(100)
      await wait(1500)
      return b.xrActive
    },
    async exit() {
      const b = b3d()
      await b.xrHelper.baseExperience.exitXRAsync()
      await wait(1500)
      return !b.xrActive
    },
    async hold(hand = 'right', dx = 0.2, dy = -0.3, dz = -0.1) {
      const d = window.__xr
      d.controllers[hand].position.set(d.position.x + dx, d.position.y + dy, d.position.z + dz)
      await wait(400)
    },
    async aim(hand, point) {
      const c = window.__xr.controllers[hand]
      let q = [c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w]
      /*
      A scene direction in the device's space, MEASURED from the head: the
      device's head turn against the XR camera's turn in the scene. That
      covers whatever lies between them (the rig, a re-seat that turns the
      reference space, the world scale, either handedness), where a modelled
      map missed the playground's turned arrival and aimed backwards.
      */
      const rh = !!b3d().scene.useRightHandedSystem
      const toXr = (v) => {
        const cam = b3d().xrHelper.baseExperience.camera
        cam.computeWorldMatrix(true)
        const m = cam.getWorldMatrix().m
        const sx = norm([m[0], m[1], m[2]]), sy = norm([m[4], m[5], m[6]]), sz = norm([m[8], m[9], m[10]])
        const h = window.__xr.quaternion
        const qh = [h.x, h.y, h.z, h.w]
        const ex = rot(qh, [1, 0, 0]), ey = rot(qh, [0, 1, 0]), ez = rot(qh, [0, 0, 1])
        // Device x, y, z land on the camera's x, y and (left-handed) -z.
        const a = dot(sx, v), b = dot(sy, v), z = rh ? dot(sz, v) : -dot(sz, v)
        return [ex[0]*a + ey[0]*b + ez[0]*z, ex[1]*a + ey[1]*b + ez[1]*z, ex[2]*a + ey[2]*b + ez[2]*z]
      }
      for (let i = 0; i < 4; i++) {
        const r = ray(hand)
        const now = toXr([r.direction.x, r.direction.y, r.direction.z])
        const want = toXr([point.x - r.origin.x, point.y - r.origin.y, point.z - r.origin.z])
        q = qmul(arc(now, want), q)
        c.quaternion.set(q[0], q[1], q[2], q[3])
        await wait(350)
      }
      return ray(hand)
    },
    trigger(hand = 'right', value = 1) {
      window.__xr.controllers[hand].updateButtonValue('trigger', value)
    },
    async press(hand = 'right', holdMs = 500) {
      this.trigger(hand, 1); await wait(holdMs)
      this.trigger(hand, 0); await wait(800)
    },
  }
})()
`
}

/**
 * The whole script for a page: iwer's build, then the helpers. Reads iwer
 * from the project's `node_modules` unless `iwer` (its build's source) is
 * given. For Playwright's `addInitScript({ content })`.
 */
export async function xrEmulatorScript(
  options: XrTestOptions & { iwer?: string } = {}
): Promise<string> {
  let iwer = options.iwer
  if (iwer == null) {
    const { createRequire } = await import('node:module')
    const { readFileSync } = await import('node:fs')
    let file: string
    try {
      file = createRequire(import.meta.url).resolve('iwer/build/iwer.min.js')
    } catch {
      throw new Error(
        "xrEmulatorScript: iwer is not installed (it is an optional peer of tosijs-3d: add 'iwer' to the project's devDependencies)"
      )
    }
    iwer = readFileSync(file, 'utf8')
  }
  return `${iwer};${xrTestHelpers(options)}`
}
