/*
AN AGENT ON FOOT (#3699): with only the scene's tools, walk the Biped
Playground's hero to a point, turn it to face the shopkeeper, run to another
point, walk up to the shopkeeper by name, and be told `stuck` at the yard's
wall. Then the player's side: a key takes the controls back, and with a
weapon up (where the stick turns the aim and the feet follow it) a go still
arrives and a face turns the aim. Run against the dev server in headless
Chrome:

  bun run agent-check

(its second half: `bun bin/xr-emulate.ts /playground/ --flat --script
bin/agent-walk-check.js`). Prints what each go answered and throws on the
first that did not do what it should.
*/
/* global __deep */
;(async () => {
  const lib = document.querySelector('tosi-doc-system').context['tosijs-3d']
  const b = __deep('tosi-b3d')
  b.agent = 'on'
  lib.enableSceneAgents({ expose: 'none', webmcp: false })
  const a = window.b3dAgent
  const go = a.tools().find((t) => t.name.endsWith('_control_go'))
  if (go == null) throw new Error('agent-walk-check: no control_go tool')
  const prefix = go.name.replace(/control_go$/, '')
  const call = (name, input) => a.call(prefix + name, input)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const you = async () => (await call('scene')).you

  // The hero loads after the page does, and stands once its clips are in.
  let me = await you()
  for (let i = 0; i < 120 && me == null; i++) {
    await sleep(500)
    me = await you()
  }
  if (me == null) throw new Error('agent-walk-check: the hero never loaded')
  if (me.kind !== 'biped')
    throw new Error(`agent-walk-check: in focus is a ${me.kind}, not a biped`)
  await sleep(2000)

  const result = { start: me.at }
  const fail = (why) => {
    throw new Error(`agent-walk-check: ${why}: ${JSON.stringify(result)}`)
  }
  const off = (at, x, z) => Math.hypot(at[0] - x, at[2] - z)
  const trip = async (label, input) => {
    const r = await call('control_go', { ...input, wait: 60 })
    const at = (await you()).at
    result[label] = {
      state: r.state,
      ...(r.reason ? { reason: r.reason } : {}),
      seconds: Math.round(r.elapsed * 10) / 10,
      at,
    }
    return { r, at }
  }

  // 1. A point ahead, at a walk: 7 m at 1.3 m/s.
  let t = await trip('walk', { x: -4, z: 2 })
  if (t.r.state !== 'arrived' || off(t.at, -4, 2) > 1.05) fail('the walk')
  if (t.r.elapsed < 4) fail('a walk that was no walk')

  // 1b. Turn to face the shopkeeper, by name, without a step.
  const stood = t.at
  let f = await call('control_face', { place: 'Shopkeeper', wait: 10 })
  let seen = (await call('places')).find((p) => p.name === 'Shopkeeper')
  result.face = { state: f.state, bearing: seen?.bearing, at: (await you()).at }
  if (f.state !== 'done' || !(Math.abs(seen?.bearing) <= 3)) fail('the face')
  if (off(result.face.at, stood[0], stood[2]) > 0.05) fail('a face that walked')

  // 2. A run: 5 m/s is past a walk, so the sprint is held.
  t = await trip('run', { x: 4, z: -4, speed: 5 })
  if (t.r.state !== 'arrived' || off(t.at, 4, -4) > 1.05) fail('the run')
  if (t.r.elapsed > 5) fail('a run at a walk')

  // 3. A named place: up to the shopkeeper.
  const places = await call('places')
  const keeper = places.find((p) => p.name === 'Shopkeeper')
  if (keeper == null) fail('no Shopkeeper among the places')
  t = await trip('shopkeeper', { place: 'Shopkeeper', speed: 4 })
  if (t.r.state !== 'arrived' || off(t.at, keeper.at[0], keeper.at[2]) > 1.05)
    fail('the walk to the shopkeeper')

  // 4. Into the walled yard through its wall: stuck, and says so.
  await trip('toTheWall', { x: 2.4, z: 21, speed: 5 })
  t = await trip('throughTheWall', { x: 2.4, z: 27 })
  if (t.r.state !== 'stuck' || !/no progress/.test(t.r.reason ?? ''))
    fail('the wall')
  if (t.at[2] > 24) fail('it is through the wall')

  // 5. The player's own hands win: a key takes the controls back.
  const key = (type, code) =>
    window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }))
  await call('control_go', { x: -4, z: 10 })
  await sleep(700)
  key('keydown', 'KeyS')
  await sleep(300)
  key('keyup', 'KeyS')
  const taken = await call('control_status')
  result.taken = { state: taken.state, reason: taken.reason }
  if (taken.state !== 'cancelled' || !/player/.test(taken.reason ?? ''))
    fail('the player did not get the controls back')

  // 6. A weapon up (right shift draws): the stick turns the aim, and the go
  // still gets there.
  key('keydown', 'ShiftRight')
  await sleep(80)
  key('keyup', 'ShiftRight')
  await sleep(700)
  const hero = [...b.querySelectorAll('tosi-b3d-biped')].find((x) => x.player)
  result.gunplay = hero.gunplay
  if (!hero.gunplay) fail('the weapon did not come up')
  t = await trip('weaponUp', { x: -4, z: 10, speed: 3 })
  if (t.r.state !== 'arrived' || off(t.at, -4, 10) > 1.05)
    fail('the walk with a weapon up')
  // And a face turns the aim: east, 90 degrees.
  f = await call('control_face', { heading: 90, wait: 10 })
  const aim = hero.aimDirection
  const aimed = ((Math.atan2(aim.x, aim.z) * 180) / Math.PI + 360) % 360
  result.aim = { state: f.state, heading: Math.round(aimed * 10) / 10 }
  if (f.state !== 'done' || Math.abs(aimed - 90) > 3) fail('the aim')
  return result
})()
