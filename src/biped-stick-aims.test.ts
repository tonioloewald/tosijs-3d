import { describe, test, expect, beforeAll } from 'bun:test'
import { Window } from 'happy-dom'

/*
ONE STICK, ONE JOB. A headset's chase view zooms and peeks with the right
stick unless the thing you drive says the stick is aiming. The tank said so and
the biped did not, so tilting a raised gun also flew the camera from five
metres behind you to one.
*/

let make: () => { stickAims: boolean; gunplay: boolean; aiming: string }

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
  const { b3dBiped } = await import('./b3d-biped.js')
  make = () => b3dBiped({}) as any
})

describe('a biped says when the right stick is aiming', () => {
  test('weapon down: the stick is the camera’s', () => {
    expect(make().stickAims).toBe(false)
  })
  test('weapon raised: it aims, and the camera is left alone', () => {
    const b = make()
    b.gunplay = true
    expect(b.stickAims).toBe(true)
    b.gunplay = false
    expect(b.stickAims).toBe(false)
  })
  test('a rig that always aims says so too', () => {
    const b = make()
    b.aiming = 'on'
    expect(b.stickAims).toBe(true)
  })
})
