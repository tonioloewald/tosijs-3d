/*
AN EMULATED HEADSET, so "does it work in VR" has an answer without a headset.

Headless Chrome on the real GPU, with Meta's `iwer` (a pure-JS WebXR runtime)
injected before the page loads. The page's own Enter VR button starts a session
against a fake Quest 3: both eyes render side by side into the canvas, and the
two controllers can be posed and their triggers pulled from script.

  bun bin/xr-emulate.ts <path> [--script file.js] [--pre file.js]
                        [--out dir] [--name shot] [--flat] [--wait ms]

  <path>     page on the dev server, e.g. /b3d-ssao/  (or a full URL)
  --pre      JS evaluated BEFORE entering VR (set attributes, open things)
  --script   JS evaluated AFTER entering VR (with --flat, after the page
             loads); its value is printed as JSON, and if it throws the
             run exits non-zero
  --flat     do not enter VR at all (a flat capture with the same plumbing)
  --phone    with --flat: an iPhone's screen (390×844 at 3×, touch, its user
             agent), and `window.__taps = [[x, y], …]` from the script are
             real touches, `window.__afterTap(i)` read after each
             (`[x, y, ms]` holds the finger down that long; `[x, y, ms, x2,
             y2]` then drags it there before lifting: shots `hold{i}` and
             `tdrag{i}`, and `window.__duringTap(i)` read while it is down)
  --landscape with --phone: the phone turned sideways (844×390)
  --cpu N    slow the page's CPU N times while the scripts run (a headset is
             several times slower than a laptop: timing bugs show here)
  --jitless  run the page's JavaScript with no JIT (V8's interpreter only), as
             a device that forbids one does (Apple TV, a console, an iPhone in
             Lockdown Mode): what a frame costs there. WebAssembly is off too
  --counters print documents / DOM nodes / listeners / JS heap before and after
             the --script (after a collection): is something accumulating?
  --again n  with --counters: call window.__again() n more times, reading the
             counters after each (the script sets it to the work to repeat)
  --out      where the PNGs go (default: $TMPDIR/xr-emulate)

Both scripts are one expression; write `(async () => { ... })()` to await.
They get `__deep(selector)` (pierces shadow roots — the doc site nests
`tosi-b3d`) and `__xrTest`, documented in `src/xr-emulate.ts` (shipped to
consumers as `tosijs-3d/xr-emulate`, for their own Playwright tests). Screenshots:
`<name>-flat.png` before entry, `<name>-vr.png` after the script.

It first earned its keep on 2026-10-07: it reproduced a Quest report ("one
image across both eyes" with SSAO on) and found three headset-only popup bugs
by pressing a popup's title bar with an emulated controller.

WHAT IT CANNOT TELL YOU: frame rate, multiview, or a real browser's quirks.
A device check is still the last word. It answers "is the frame stereo" and
"does a controller press reach this", which is most of what used to need one.

FOUR TRAPS, each of which cost time and none of which announces itself:

1. `installRuntime({ forceInstall: true })`. Chrome has a native
   `navigator.xr`, and without the flag iwer silently declines to install.
2. `stereoEnabled = true`. Off, the canvas shows ONE mono view, so a broken
   stereo frame and a healthy one look identical. Capture a known-good control.
3. OUR OWN rAF PUMP DEADLOCKS IT. `<tosi-b3d>` shims
   `window.requestAnimationFrame` during a session and flushes it from XR
   frames (see `_installXrRafPump`); iwer drives XR frames FROM
   `window.requestAnimationFrame`. Each waits for the other, the scene freezes
   a few frames after entry, and every later reading is of a dead loop. The
   pump is stubbed out here. `__xrTest.frames()` is the check: it must advance.
4. A CONTROLLER'S FIRST TRIGGER PRESS after entry may produce no pointer-down.
   `__xrTest.press()` once, aimed at nothing, before the press you care about.
*/

import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import {
  xrTestHelpers,
  XR_EMULATOR_CHROME_ARGS,
  XR_EMULATOR_LOCAL_CERT_ARGS,
} from '../src/xr-emulate.js'

const args = process.argv.slice(2)
const flag = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}
const has = (name: string): boolean => args.includes(`--${name}`)
const path = args.find((a) => !a.startsWith('--') && a !== flag('script'))

if (path == null || has('help')) {
  console.log(
    'usage: bun bin/xr-emulate.ts <path> [--script f.js] [--pre f.js] [--out dir] [--name shot] [--flat] [--wait ms] [--cpu N] [--jitless]'
  )
  process.exit(path == null ? 1 : 0)
}

const url = /^https?:/.test(path) ? path : `https://localhost:8030${path}`
const outDir = flag('out') ?? join(tmpdir(), 'xr-emulate')
const name = flag('name') ?? 'shot'
const waitMs = Number(flag('wait') ?? 20000)
const read = async (f?: string): Promise<string | undefined> =>
  f == null ? undefined : await Bun.file(f).text()
const pre = await read(flag('pre'))
const script = await read(flag('script'))
/** Did the last evaluation throw, and did the --script? */
let lastThrew = false
let scriptFailed = false
mkdirSync(outDir, { recursive: true })

const iwer = await Bun.file(
  join(import.meta.dir, '../node_modules/iwer/build/iwer.min.js')
).text()

// The page's helpers (`__deep`, `__xr`, `__xrTest`): one copy, shipped to
// consumers as `tosijs-3d/xr-emulate`, where they are documented.
const HELPERS = xrTestHelpers()

const port = 9300 + Math.floor(Math.random() * 400)
const chrome = Bun.spawn(
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${join(outDir, 'profile')}`,
    // The real GPU, and sound with no one there to click.
    ...XR_EMULATOR_CHROME_ARGS,
    // This browser opens only the dev server, whose certificate is local.
    ...XR_EMULATOR_LOCAL_CERT_ARGS,
    '--window-size=1400,800',
    ...(has('jitless') ? ['--js-flags=--jitless'] : []),
    'about:blank',
  ],
  { stdout: 'ignore', stderr: 'ignore' }
)
// A compacted or killed session must not leave a GPU process running.
const watchdog = setTimeout(() => chrome.kill(), 180000)

try {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/json/version`)
      break
    } catch {
      await Bun.sleep(500)
    }
  }
  const target = (await (
    await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
      method: 'PUT',
    })
  ).json()) as { webSocketDebuggerUrl: string }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))

  let id = 0
  const pending = new Map<number, (m: any) => void>()
  const exceptions: string[] = []
  const warnings = new Set<string>()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data as string)
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails
      exceptions.push(
        (d?.exception?.description ?? d?.text ?? '').slice(0, 300)
      )
    }
    if (
      m.method === 'Runtime.consoleAPICalled' &&
      ['warning', 'error'].includes(m.params.type)
    ) {
      warnings.add(
        m.params.args
          .map((a: any) => a.value ?? a.description ?? '')
          .join(' ')
          .slice(0, 300)
      )
    }
    pending.get(m.id)?.(m)
    pending.delete(m.id)
  }
  const send = (method: string, params = {}) =>
    new Promise<any>((r) => {
      pending.set(++id, r)
      ws.send(JSON.stringify({ id, method, params }))
    })
  const evaluate = async (expression: string) => {
    const r = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    })
    const thrown = r.result?.exceptionDetails?.exception?.description
    lastThrew = thrown != null
    return thrown ?? r.result?.result?.value ?? null
  }
  // What the page is holding, after a collection: a leak that is not JS heap
  // (an SVG image is a whole document) shows up here and nowhere in the page.
  const counters = async () => {
    await send('HeapProfiler.collectGarbage')
    const dom = (await send('Memory.getDOMCounters')).result
    const metrics = (await send('Performance.getMetrics')).result.metrics as {
      name: string
      value: number
    }[]
    const heap = metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0
    return {
      documents: dom.documents,
      nodes: dom.nodes,
      listeners: dom.jsEventListeners,
      heapMb: Math.round(heap / 1e5) / 10,
    }
  }
  const shot = async (suffix: string) => {
    const s = await send('Page.captureScreenshot', { format: 'png' })
    const file = join(outDir, `${name}-${suffix}.png`)
    await Bun.write(file, Buffer.from(s.result.data, 'base64'))
    console.log(`  ${file}`)
  }

  await send('Runtime.enable')
  await send('Page.enable')
  await send('Performance.enable')
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `${iwer};${HELPERS}`,
  })
  if (has('phone')) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: has('landscape') ? 844 : 390,
      height: has('landscape') ? 390 : 844,
      deviceScaleFactor: 3,
      mobile: true,
    })
    await send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 5,
    })
    await send('Emulation.setUserAgentOverride', {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
  }
  await send('Page.navigate', { url })
  // A live example takes a while to mount; there is no event for it.
  await Bun.sleep(waitMs)

  const ready = await evaluate(
    `JSON.stringify({ runtime: !!window.__xr, error: window.__xrErr || null, b3d: !!__deep('tosi-b3d') })`
  )
  console.log('page:', ready)
  // After load, so the page mounts at full speed and only the test is slowed.
  const cpu = Number(flag('cpu') ?? 1)
  if (cpu > 1) await send('Emulation.setCPUThrottlingRate', { rate: cpu })
  if (pre != null) console.log('pre:', JSON.stringify(await evaluate(pre)))
  await Bun.sleep(1500)
  await shot('flat')

  if (has('flat') && script != null) {
    console.log('script:', JSON.stringify(await evaluate(script), null, 1))
    scriptFailed = lastThrew
    // REAL clicks: a script that leaves `window.__clicks = [[x, y], …]` (page
    // coordinates) gets each as a mouse press and release from Chrome itself,
    // which synthetic DOM events are not, and `window.__afterClick(i)` read
    // after each. `[x, y, x2, y2]` is a DRAG: pressed at the first point,
    // moved to the second, screenshot `drag{i}` and `window.__duringDrag(i)`
    // taken before the release. A fifth number is how long the press is
    // HELD before it moves, in ms (a press and hold, then a drag).
    const clicks = (await evaluate(
      'JSON.stringify(window.__clicks || [])'
    )) as string
    for (const [i, [x, y, x2, y2, holdMs]] of (
      JSON.parse(clicks) as number[][]
    ).entries()) {
      const mouse = (type: string, at: [number, number], buttons: number) =>
        send('Input.dispatchMouseEvent', {
          type,
          x: at[0],
          y: at[1],
          button: type === 'mouseMoved' && buttons === 0 ? 'none' : 'left',
          buttons,
          clickCount: 1,
        })
      await mouse('mouseMoved', [x, y], 0)
      await Bun.sleep(120)
      await mouse('mousePressed', [x, y], 1)
      await Bun.sleep(holdMs ?? 120)
      let end: [number, number] = [x, y]
      if (x2 != null && y2 != null) {
        for (let k = 1; k <= 10; k++) {
          end = [x + ((x2 - x) * k) / 10, y + ((y2 - y) * k) / 10]
          await mouse('mouseMoved', end, 1)
          await Bun.sleep(50)
        }
        await Bun.sleep(400)
        await shot(`drag${i}`)
        console.log(
          `during drag ${i}:`,
          JSON.stringify(
            await evaluate(
              `window.__duringDrag ? window.__duringDrag(${i}) : null`
            )
          )
        )
      }
      await mouse('mouseReleased', end, 0)
      await Bun.sleep(800)
      console.log(
        `click ${i} (${x}, ${y}):`,
        JSON.stringify(
          await evaluate(
            `window.__afterClick ? window.__afterClick(${i}) : null`
          )
        )
      )
      await shot(`click${i}`)
    }
    // REAL touches (with --phone): `window.__taps = [[x, y], …]`, each a
    // finger down and up, `window.__afterTap(i)` read after each. A third
    // number is how long the finger stays down, in ms (a hold). Two more,
    // `[x, y, ms, x2, y2]`, are a HOLD THEN A DRAG: screenshot `hold{i}`
    // after the hold, the finger moved to the second point, screenshot
    // `tdrag{i}` and `window.__duringTap(i)` taken before it lifts.
    const taps = (await evaluate(
      'JSON.stringify(window.__taps || [])'
    )) as string
    for (const [i, [x, y, ms, x2, y2]] of (
      JSON.parse(taps) as number[][]
    ).entries()) {
      const touch = (type: string, points: { x: number; y: number }[]) =>
        send('Input.dispatchTouchEvent', { type, touchPoints: points })
      await touch('touchStart', [{ x, y }])
      await Bun.sleep(ms ?? 120)
      if (x2 != null && y2 != null) {
        await shot(`hold${i}`)
        for (let k = 1; k <= 10; k++) {
          await touch('touchMove', [
            { x: x + ((x2 - x) * k) / 10, y: y + ((y2 - y) * k) / 10 },
          ])
          await Bun.sleep(50)
        }
        await Bun.sleep(400)
        await shot(`tdrag${i}`)
        console.log(
          `during tap ${i}:`,
          JSON.stringify(
            await evaluate(`window.__duringTap ? window.__duringTap(${i}) : null`)
          )
        )
      }
      await touch('touchEnd', [])
      await Bun.sleep(800)
      console.log(
        `tap ${i} (${x}, ${y}):`,
        JSON.stringify(
          await evaluate(`window.__afterTap ? window.__afterTap(${i}) : null`)
        )
      )
      await shot(`tap${i}`)
    }
    await Bun.sleep(500)
    await shot('after')
  }

  if (!has('flat')) {
    const f0 = await evaluate('__xrTest.frames()')
    console.log('entered:', await evaluate('__xrTest.enter()'))
    const f1 = await evaluate('__xrTest.frames()')
    await Bun.sleep(500)
    const f2 = await evaluate('__xrTest.frames()')
    // Trap 3's tell. A session that is not ticking makes every reading a lie.
    console.log(
      `frames: ${f0} → ${f1} → ${f2}${f2 === f1 ? '  ⚠️ NOT ADVANCING' : ''}`
    )
    const before = has('counters') ? await counters() : null
    if (script != null) {
      console.log('script:', JSON.stringify(await evaluate(script)))
      scriptFailed = lastThrew
    }
    if (before != null) {
      console.log('counters before:', JSON.stringify(before))
      console.log('counters after: ', JSON.stringify(await counters()))
      // A slope needs more than two points: `--again n` reruns `window.__again`
      // (which the script may leave behind) and reads the counters each time.
      const again = Number(flag('again') ?? 0)
      for (let i = 0; i < again; i++) {
        const out = await evaluate('window.__again && window.__again()')
        console.log(`again ${i + 1}:`, JSON.stringify(out))
        console.log('counters:       ', JSON.stringify(await counters()))
      }
    }
    await Bun.sleep(1500)
    await shot('vr')
  }

  console.log('exceptions:', exceptions.length, exceptions.slice(0, 4))
  if (scriptFailed) process.exitCode = 1
  if (warnings.size) console.log('warnings:', [...warnings].slice(0, 8))
} finally {
  clearTimeout(watchdog)
  chrome.kill()
}
