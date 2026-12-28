;(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const deep = (sel) => {
    const o = []
    const walk = (r) => {
      for (const e of r.querySelectorAll('*')) {
        if (e.matches(sel)) o.push(e)
        if (e.shadowRoot) walk(e.shadowRoot)
      }
    }
    walk(document)
    return o
  }
  let b3 = null
  for (
    let i = 0;
    i < 400 && !(b3 = deep('tosi-b3d').find((b) => b.scene))?.scene;
    i++
  )
    await sleep(250)
  if (!b3) return 'no scene'
  const scene = b3.scene,
    engine = scene.getEngine()
  const t = performance.now()
  let q = 0
  for (let i = 0; i < 3e6; i++) q += Math.sqrt(i) * 1.0001
  const loopMs = performance.now() - t
  await sleep(8000)
  // The whole of scene.render(), by wrapping it: what one frame's JavaScript takes.
  const ms = []
  const real = scene.render.bind(scene)
  scene.render = (...a) => {
    const t0 = performance.now()
    const r = real(...a)
    ms.push(performance.now() - t0)
    return r
  }
  const start = performance.now()
  await sleep(10000)
  const secs = (performance.now() - start) / 1000
  scene.render = real
  ms.sort((x, y) => x - y)
  const at = (f) => +(ms[Math.floor(f * (ms.length - 1))] ?? -1).toFixed(1)
  const total = ms.reduce((a, b) => a + b, 0)
  return JSON.stringify({
    page: location.pathname,
    tightLoopMs: +loopMs.toFixed(0),
    rendersPerSecond: +(ms.length / secs).toFixed(1),
    renderMs: { median: at(0.5), p90: at(0.9), worst: at(1) },
    jsMsPerSecond: +(total / secs).toFixed(0),
    activeMeshes: scene.getActiveMeshes().length,
    bones: scene.skeletons.reduce((n, s) => n + s.bones.length, 0),
  })
})()
