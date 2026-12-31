import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'
import {
  _resetSceneAgents,
  callSceneTool,
  controlTools,
  enableSceneAgents,
  panelTools,
  registerAgentScene,
  sceneAgentTools,
  sceneTools,
  syncAgents,
  toolSafe,
  type AgentExposure,
  type AgentSceneHost,
} from './b3d-agent.js'
import { controlTree, type ControlNode } from './widget-semantics.js'

let W: typeof import('./widgets3d.js')

beforeAll(async () => {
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
  W = await import('./widgets3d.js')
})

afterEach(() => _resetSceneAgents())

/** A scene with a settings panel, as `<tosi-b3d>` gives the registry. */
function fakeScene(name: string, agent: AgentExposure | '' = '') {
  const state = { time: 6, night: false, resets: 0 }
  let rows: ReturnType<typeof build> | null = null
  function build() {
    return [
      W.label3d({ text: 'Sky', collapsible: true, open: true }),
      W.slider3d({
        label: 'time of day',
        value: state.time,
        min: 0,
        max: 24,
        handleChange: (v) => (state.time = v),
      }),
      W.toggle3d({
        label: 'night',
        value: state.night,
        handleChange: (v) => (state.night = v),
      }),
      W.button3d({ label: 'reset', handleClick: () => state.resets++ }),
    ]
  }
  const host: AgentSceneHost & {
    agentControls(fresh?: boolean): ControlNode[]
    agentPanelOpen(): boolean
  } = {
    agentName: () => name,
    agentExposure: () => agent,
    agentTools: () => panelTools(host),
    agentPanelOpen: () => false,
    agentControls: (fresh = true) => {
      if (fresh || rows == null) rows = build()
      for (const w of rows) w.layout?.(300)
      return controlTree(rows)
    },
  }
  return { host, state }
}

describe('exposure', () => {
  test('closed by default: no tools, no global', () => {
    registerAgentScene(fakeScene('City Drive').host)
    syncAgents()
    expect(sceneAgentTools()).toEqual([])
    expect((globalThis as any).b3dAgent).toBeUndefined()
  })

  test('the page opens every scene; read leaves out the writes', () => {
    registerAgentScene(fakeScene('City Drive').host)
    enableSceneAgents({ expose: 'read', webmcp: false })
    expect(sceneAgentTools().map((t) => t.name)).toEqual([
      'b3d_scenes',
      'b3d_city_drive_panel',
    ])
    enableSceneAgents({ expose: 'all', webmcp: false })
    expect(sceneAgentTools().map((t) => t.name)).toEqual([
      'b3d_scenes',
      'b3d_city_drive_panel',
      'b3d_city_drive_panel_set',
      'b3d_city_drive_panel_activate',
    ])
    expect((globalThis as any).b3dAgent).toBeDefined()
  })

  test("a scene's own setting wins over the page's", () => {
    registerAgentScene(fakeScene('a', 'off').host)
    registerAgentScene(fakeScene('b', 'read').host)
    enableSceneAgents({ expose: 'all', webmcp: false })
    expect(sceneAgentTools().map((t) => t.name)).toEqual([
      'b3d_scenes',
      'b3d_b_panel',
    ])
  })

  test('two scenes with one name are numbered; a nameless one is counted', () => {
    registerAgentScene(fakeScene('demo').host)
    registerAgentScene(fakeScene('demo').host)
    registerAgentScene(fakeScene('').host)
    enableSceneAgents({ expose: 'read', webmcp: false })
    expect(
      sceneAgentTools()
        .map((t) => t.name)
        .filter((n) => n.endsWith('_panel'))
    ).toEqual(['b3d_demo_panel', 'b3d_demo_2_panel', 'b3d_scene3_panel'])
    expect(toolSafe('  Land & Sky! ')).toBe('land_sky')
  })
})

describe('the panel tools', () => {
  test("read, set and press through each control's own path", async () => {
    const { host, state } = fakeScene('city drive')
    registerAgentScene(host)
    enableSceneAgents({ webmcp: false })

    const panel = (await callSceneTool('b3d_city_drive_panel')) as any
    expect(panel.open).toBe(false)
    expect(panel.controls[0].children.map((c: any) => c.path)).toEqual([
      'Sky/time of day',
      'Sky/night',
      'Sky/reset',
    ])

    expect(
      await callSceneTool('b3d_city_drive_panel_set', {
        control: 'Sky/time of day',
        value: 21,
      })
    ).toEqual({ control: 'Sky/time of day', value: 21 })
    expect(state.time).toBe(21)

    await callSceneTool('b3d_city_drive_panel_set', {
      control: 'night',
      value: true,
    })
    expect(state.night).toBe(true)

    expect(
      await callSceneTool('b3d_city_drive_panel_activate', { control: 'reset' })
    ).toEqual({ control: 'Sky/reset' })
    expect(state.resets).toBe(1)
  })

  test('refusals say why', async () => {
    registerAgentScene(fakeScene('s').host)
    enableSceneAgents({ webmcp: false })
    const set = (input: Record<string, unknown>) =>
      callSceneTool('b3d_s_panel_set', input) as Promise<any>
    expect((await set({ control: 'reset', value: 1 })).error).toMatch(
      /cannot be set \(activate it instead\)/
    )
    expect((await set({ control: 'fog', value: 1 })).error).toMatch(
      /no control "fog". Controls: Sky, Sky\/time of day/
    )
    expect((await callSceneTool('b3d_nope')) as any).toMatchObject({
      error: expect.stringMatching(/no tool "b3d_nope". Tools: b3d_scenes/),
    })
  })
})

describe('WebMCP', () => {
  test('registered with registerTool, withdrawn when closed again', async () => {
    const tools = new Map<string, any>()
    ;(globalThis as any).document.modelContext = {
      registerTool: (t: any) => {
        tools.set(t.name, t)
        return { unregister: () => tools.delete(t.name) }
      },
    }
    try {
      const { host, state } = fakeScene('x')
      registerAgentScene(host)
      enableSceneAgents({ expose: 'all' })
      expect([...tools.keys()]).toContain('b3d_x_panel_set')
      await tools.get('b3d_x_panel_set').execute({ control: 'night', value: 1 })
      expect(state.night).toBe(true)
      enableSceneAgents({ expose: 'none' })
      expect(tools.size).toBe(0)
    } finally {
      delete (globalThis as any).document.modelContext
    }
  })

  test('a host with only provideContext is declined, never called', () => {
    let provided = 0
    ;(globalThis as any).document.modelContext = {
      provideContext: () => provided++,
    }
    try {
      registerAgentScene(fakeScene('x').host)
      enableSceneAgents({ expose: 'all' })
      expect(provided).toBe(0)
      expect((globalThis as any).b3dAgent).toBeDefined()
    } finally {
      delete (globalThis as any).document.modelContext
    }
  })
})

describe('the scene tools', () => {
  const posed = (x: number, z: number, fx = 0, fz = 1) => ({
    getAbsolutePosition: () => ({ x, y: 0, z }),
    forward: { x: fx, y: 0, z: fz },
  })
  function sceneHost() {
    // A document of its own: where an earlier test file has defined the
    // real elements, `tosi-b3d-car` here would be a live component, not a
    // stand-in carrying the mesh it is given.
    const doc = (new Window() as any).document as Document
    const root = doc.createElement('div')
    const add = (
      tag: string,
      attrs: Record<string, string>,
      mesh?: unknown
    ) => {
      const el = doc.createElement(tag) as any
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
      if (mesh) el.mesh = mesh
      root.appendChild(el)
      return el
    }
    const car = add('tosi-b3d-car', { id: 'car' }, posed(0, 0))
    add('tosi-b3d-beacon', { name: 'harbour' }, posed(10, 10))
    add('tosi-b3d-beacon', { name: 'gate' }, posed(-3, 0))
    add('tosi-b3d-biped', {}, posed(1, 1)) // unnamed: not listed
    add('tosi-b3d-skybox', { id: 'sky' }) // no mesh: not listed
    const focus = add('tosi-b3d-input-focus', {})
    Object.defineProperty(focus, 'focused', { value: car })
    const host = {
      querySelector: (s: string) => root.querySelector(s),
      querySelectorAll: (s: string) => root.querySelectorAll(s),
      originOffset: { x: 100, z: 0 },
      scene: { activeCamera: null },
    }
    return host
  }

  test('named things, nearest first, in world metres, with bearing', () => {
    const tools = sceneTools(sceneHost())
    const places = tools.find((t) => t.name === 'places')!.execute({}) as any[]
    expect(places.map((p) => p.name)).toEqual(['gate', 'harbour'])
    expect(places[0]).toMatchObject({
      kind: 'beacon',
      at: [97, 0, 0],
      distance: 3,
      near: 'obvious',
      bearing: -90,
    })
    expect(places[1].bearing).toBe(45)
    expect(places[1].near).toBe('noticeable')
    const scene = tools.find((t) => t.name === 'scene')!.execute({}) as any
    expect(scene.you).toMatchObject({ name: 'car', kind: 'car', focused: true })
    expect(scene.entities.map((e: any) => e.name)).toEqual([
      'car',
      'gate',
      'harbour',
    ])
  })

  /** The thing in focus, as a controllable gives itself to the driver. */
  function inFocus(host: ReturnType<typeof sceneHost>, more: object) {
    const who = (host.querySelector('tosi-b3d-input-focus') as any).focused
    Object.assign(who, {
      agentDriver: null,
      // World metres: the origin's 100 m added back.
      agentPose: () => ({ x: 100, z: 0, heading: 0, speed: 0 }),
      ...more,
    })
    return who
  }
  const goTo = (
    host: ReturnType<typeof sceneHost>,
    input: Record<string, unknown>
  ) =>
    controlTools(host as any)
      .find((t) => t.name === 'control_go')!
      .execute(input) as Promise<any>

  test('go: a person in focus walks to a named place, and stops a metre off', async () => {
    const host = sceneHost()
    const who = inFocus(host, {
      agentGo: () => ({ walk: 1.3, run: 7, sprint: 0 }),
    })
    const r = await goTo(host, { place: 'Harbour' })
    expect(r).toMatchObject({
      driving: 'car',
      state: 'running',
      command: 'go',
      place: 'harbour',
      target: { x: 110, z: 10 },
    })
    // The harbour is 45° round: it walks, turning, with no handbrake.
    const step = who.agentDriver.step(1 / 60, who.agentPose())
    expect(step.forward).toBeGreaterThan(0)
    expect(step.forward).toBeLessThan(1)
    expect(step.turn).toBe(1)
    expect(step.sprint).toBeUndefined()
    // A metre off is there, with no braking and no jump.
    expect(
      who.agentDriver.step(1 / 60, { x: 109.4, z: 9.4, heading: 45, speed: 0 })
    ).toEqual({ forward: 0 })
    expect(who.agentDriver.status.state).toBe('arrived')
  })

  test('go: a speed past a walk holds the sprint', async () => {
    const host = sceneHost()
    const who = inFocus(host, {
      agentGo: () => ({ walk: 1.3, run: 7, sprint: 0 }),
    })
    await goTo(host, { x: 100, z: 50, speed: 4.15 })
    const step = who.agentDriver.step(1 / 60, who.agentPose())
    expect(step.forward).toBe(1)
    expect(step.sprint).toBeCloseTo(0.5)
  })

  test('go: a vehicle in focus drives, braking to a stop four metres off', async () => {
    const host = sceneHost()
    // No `agentGo` of its own: a speed along its nose is a vehicle.
    const who = inFocus(host, { speed: 0 })
    const r = await goTo(host, { place: 'harbour' })
    expect(r.state).toBe('running')
    // Three metres off and still rolling, it brakes; at rest it has arrived.
    expect(
      who.agentDriver.step(1 / 60, { x: 108, z: 8, heading: 45, speed: 3 })
    ).toEqual({ forward: -1 })
    expect(
      who.agentDriver.step(1 / 60, { x: 108, z: 8, heading: 45, speed: 0 })
    ).toEqual({ forward: 0, jump: 1 })
    expect(who.agentDriver.status.state).toBe('arrived')
  })

  const faceTo = (
    host: ReturnType<typeof sceneHost>,
    input: Record<string, unknown>
  ) =>
    controlTools(host as any)
      .find((t) => t.name === 'control_face')!
      .execute(input) as Promise<any>

  test('face: a person turns to a place, a point or a heading', async () => {
    const host = sceneHost()
    const who = inFocus(host, {
      agentGo: () => ({ walk: 1.3, run: 7, sprint: 0 }),
    })
    expect(await faceTo(host, { place: 'gate' })).toMatchObject({
      state: 'running',
      command: 'face',
      place: 'gate',
      target: { x: 97, z: 0 },
    })
    // The gate is 90° to the left.
    expect(who.agentDriver.step(1 / 60, who.agentPose())).toEqual({ turn: -1 })
    expect(who.agentDriver.status.bearing).toBe(-90)
    expect(await faceTo(host, { x: 100, z: 10 })).toMatchObject({
      target: { x: 100, z: 10 },
    })
    const r = await faceTo(host, { heading: 180 })
    expect(r.command).toBe('face')
    expect(r.target).toBeUndefined()
    expect(who.agentDriver.step(1 / 60, who.agentPose())).toEqual({ turn: 1 })
  })

  test('face: refused for what cannot turn where it stands, and for nothing to face', async () => {
    const host = sceneHost()
    const who = inFocus(host, { speed: 0 })
    expect(await faceTo(host, { heading: 90 })).toEqual({
      error:
        'face turns a person where they stand; tosi-b3d-car can take control_go',
    })
    who.agentGo = () => null
    expect(await faceTo(host, { place: 'gate' })).toEqual({
      error:
        'face turns a person where they stand; tosi-b3d-car can take control_hold',
    })
    who.agentGo = () => ({ walk: 1.3, run: 7 })
    expect(await faceTo(host, {})).toEqual({
      error: 'face: a place, x and z, or a heading',
    })
    // A place that names nothing is not rescued by a heading.
    expect(await faceTo(host, { place: 'market', heading: 90 })).toEqual({
      error: 'no place "market". Places: gate, harbour',
    })
  })

  test('go: what cannot be taken there is refused, and no place says which there are', async () => {
    const host = sceneHost()
    const who = inFocus(host, { agentGo: () => null })
    expect(await goTo(host, { x: 0, z: 0 })).toEqual({
      error:
        'go takes ground vehicles and people on foot; tosi-b3d-car can take control_hold',
    })
    expect(who.agentDriver.running).toBe(false)
    expect(await goTo(host, { place: 'market' })).toEqual({
      error: 'no place "market". Places: gate, harbour',
    })
  })
})
