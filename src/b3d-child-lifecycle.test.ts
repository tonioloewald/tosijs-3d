import { beforeAll, describe, expect, test } from 'bun:test'

/**
 * `sceneReady` must not run twice without a `sceneDispose` between.
 *
 * Written after the live measurement that found it: a `b3d-launcher` with
 * `fireRate: 6` was firing eleven shots a second on a doc page, and the cause
 * was two render observers subtracting `dt` from the same cooldown. The
 * launcher could not see the duplicate — it keeps a handle on the last observer
 * it added — and neither could `tsc`, a unit test of the launcher, or the
 * launcher's own demo.
 *
 * What produces it is the queue. `whenReady` defers when the scene is not up
 * yet, and a child that is connected → disconnected → reconnected in that
 * window queues a callback each time, while the disconnect in between disposes
 * nothing because nothing was set up. The doc system does precisely this when
 * it mounts a live example.
 */
let B: typeof import('@babylonjs/core')
let utils: typeof import('./b3d-utils.js')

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
  B = await import('@babylonjs/core')
  utils = await import('./b3d-utils.js')
})

/**
 * The smallest thing that behaves like a `<tosi-b3d>` for this purpose: it has
 * a scene, a `register`, and a `whenReady` that QUEUES — which is the whole
 * mechanism under test.
 */
function fakeOwner(scene: any) {
  const queued: Array<() => void> = []
  let ready = false
  return {
    scene,
    register() {},
    whenReady(cb: () => void) {
      if (ready) cb()
      else queued.push(cb)
    },
    becomeReady() {
      ready = true
      for (const cb of queued.splice(0)) cb()
    },
  }
}

/**
 * A child that counts what it was asked to do.
 *
 * Created through `customElements` rather than with `new`, because a custom
 * element constructed directly throws "Illegal constructor" — the element has
 * to be upgraded by the document that owns it. One tag per call, so tests
 * cannot leak state into each other through a shared definition.
 */
let tagSeq = 0
function makeChild(): HTMLElement & { readied: number; disposed: number } {
  const tag = `test-b3d-child-${++tagSeq}`
  customElements.define(
    tag,
    class extends utils.B3dChild {
      readied = 0
      disposed = 0
      sceneReady() {
        this.readied++
      }
      sceneDispose() {
        this.disposed++
      }
    }
  )
  return document.createElement(tag) as any
}

/**
 * Drive the lifecycle through the REAL DOM, not by calling the callbacks.
 *
 * `findB3dOwner` duck-types its way up the tree looking for something with a
 * `scene` and a `register`, so a plain div carrying those IS an owner as far as
 * the code under test is concerned. Appending and removing then produces the
 * genuine `connectedCallback`/`disconnectedCallback` pairs, which matters: the
 * bug is about which of those run and in what order.
 */
function hostFor(owner: any): HTMLElement {
  const host = document.createElement('div')
  Object.assign(host, owner)
  document.body.append(host)
  return host
}

function connect(child: any, host: HTMLElement) {
  host.append(child)
}

function disconnect(child: any) {
  child.remove()
}

/**
 * Let the attach microtask run.
 *
 * `B3dChild` defers its `whenReady` registration by one microtask, because an
 * element can be CONNECTED BEFORE ITS ATTRIBUTES ARRIVE — measured on a
 * hyphenated attribute that was still null at the first `connectedCallback`.
 * These tests drive the real DOM, so they have to give that turn back.
 *
 * A macrotask rather than a microtask: it is unconditionally enough, and a test
 * that has to count microtask turns is a test that will break the next time the
 * chain gains a link.
 */
const settle = () => new Promise<void>((r) => setTimeout(r, 0))

describe('B3dChild attach lifecycle', () => {
  test('a plain connect readies exactly once', async () => {
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const child = makeChild()
    connect(child, host)
    await settle()
    owner.becomeReady()
    expect(child.readied).toBe(1)
    expect(child.disposed).toBe(0)
  })

  test('THE BUG: reconnecting before the scene is up readies only once', async () => {
    // Three connects while the scene is still loading queue three callbacks.
    // Before the guard, all three ran — and each one added a render observer.
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const child = makeChild()
    connect(child, host)
    await settle()
    disconnect(child)
    connect(child, host)
    await settle()
    disconnect(child)
    connect(child, host)
    await settle()
    owner.becomeReady()
    expect(child.readied).toBe(1)
  })

  test('a disconnect BEFORE the scene is up disposes nothing', async () => {
    // There is nothing to tear down, and calling `sceneDispose` anyway is how a
    // subclass ends up guarding every field against a teardown that precedes
    // its own construction.
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const child = makeChild()
    connect(child, host)
    await settle()
    disconnect(child)
    expect(child.disposed).toBe(0)
    expect(child.readied).toBe(0)
  })

  test('a callback queued by a connection that has since ended does not fire', async () => {
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const child = makeChild()
    connect(child, host)
    await settle()
    disconnect(child)
    owner.becomeReady()
    expect(child.readied).toBe(0)
  })

  test('removed and put back: ready → dispose → ready', async () => {
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const child = makeChild()
    connect(child, host)
    await settle()
    owner.becomeReady()
    expect(child.readied).toBe(1)
    disconnect(child)
    await settle()
    expect(child.disposed).toBe(1)
    connect(child, host)
    await settle()
    expect(child.readied).toBe(2)
  })

  test('MOVED is not removed: a child moved where it is stays set up', async () => {
    /*
    Appending a node already in the tree is a move, which the DOM does as a
    disconnect then a connect in the same task. Tearing down and setting up
    again on that left a scene half rebuilt when a page moved it after it was
    up (bipeds in T-pose, the camera elsewhere).
    */
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const child = makeChild()
    connect(child, host)
    await settle()
    owner.becomeReady()
    expect(child.readied).toBe(1)
    connect(child, host)
    await settle()
    expect(child.readied).toBe(1)
    expect(child.disposed).toBe(0)
  })

  test('moving an ANCESTOR keeps every child set up', async () => {
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const wrap = document.createElement('div')
    const other = document.createElement('div')
    host.append(wrap, other)
    const child = makeChild()
    connect(child, wrap)
    await settle()
    owner.becomeReady()
    host.append(wrap)
    await settle()
    expect(child.readied).toBe(1)
    expect(child.disposed).toBe(0)
  })

  test('moved to ANOTHER parent, it is torn down and set up there, in balance', async () => {
    // Where a child is nested is part of what it set up (a mesh is
    // parented to its parent's), so a new parent is a new setup.
    const owner = fakeOwner(new B.Scene(new B.NullEngine()))
    const host = hostFor(owner)
    const a = document.createElement('div')
    const b = document.createElement('div')
    host.append(a, b)
    const child = makeChild()
    connect(child, a)
    await settle()
    owner.becomeReady()
    connect(child, b)
    await settle()
    expect(child.disposed).toBe(1)
    expect(child.readied).toBe(2)
  })

  test('a NEW scene readies again — the guard is per scene, not once ever', async () => {
    // An engine can be disposed and rebuilt under a child that never moved.
    const child = makeChild()
    const first = fakeOwner(new B.Scene(new B.NullEngine()))
    connect(child, hostFor(first))
    await settle()
    first.becomeReady()
    disconnect(child)
    const second = fakeOwner(new B.Scene(new B.NullEngine()))
    connect(child, hostFor(second))
    await settle()
    second.becomeReady()
    expect(child.readied).toBe(2)
  })
})
