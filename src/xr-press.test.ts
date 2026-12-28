/*
What `pressWithEitherHand` (b3d-utils.ts) relies on in Babylon, pinned without a
headset.

It reads Babylon's PRIVATE per-controller pointer state to deliver a press that
Babylon would drop (a press on the controller that is not pointing only switches
to it). A rename in a Babylon upgrade would not throw: the workaround would
quietly do nothing and the dropped press would come back. These fail instead,
and the message says which way to go:

- a name we read is gone → update the workaround, or look for a public API;
- Babylon no longer drops the press → the workaround can go.

They read Babylon's own code (`Function.prototype.toString`), which is crude,
but it is the only thing that sees a private rename before a player does.
*/
import { describe, expect, test } from 'bun:test'
import * as BABYLON from '@babylonjs/core'
import { aimingPointer, pressWithEitherHand } from './b3d-utils.js'

const proto = (BABYLON as any).WebXRControllerPointerSelection.prototype
const src = (name: string): string => {
  const fn = proto[name]
  if (typeof fn !== 'function') {
    throw new Error(
      `Babylon's WebXRControllerPointerSelection has no ${name}: pressWithEitherHand in b3d-utils.ts reads it. Update it, or look for a public API.`
    )
  }
  return fn.toString()
}

describe('Babylon XR pointer selection: what pressWithEitherHand relies on', () => {
  test('switching the pointing controller is a public method', () => {
    expect(typeof proto.setAttachedController).toBe('function')
  })

  test('the private state it reads still has the names it reads', () => {
    const frame = src('_onXRFrame')
    // Which controller points, and each controller's state by id.
    expect(frame).toContain('this._attachedController')
    expect(frame).toContain('this._controllers')
    // A controller's current pick, which the delivered press goes to.
    expect(frame).toContain('controllerData.pick')
    const tracked = src('_attachTrackedPointerRayMode')
    // Set on a press so Babylon's own release pairs with it.
    expect(tracked).toContain('controllerData.pointerDownTriggered =')
  })

  test('its switch on a press can be turned off, read as it is pressed', () => {
    // tosi-b3d turns it off while a hand aims a weapon (`aimingPointer`).
    expect(src('_attachTrackedPointerRayMode')).toContain(
      'this._options.disableSwitchOnClick'
    )
  })

  test('Babylon still drops a press on the controller that is not pointing (else the workaround can go)', () => {
    // Only the attached controller (or every one, when all are enabled) may
    // press; any other gets nothing. If this stops matching, re-check whether
    // the drop is fixed upstream, and remove pressWithEitherHand if it is.
    expect(src('_attachTrackedPointerRayMode')).toContain(
      'this._options.enablePointerSelectionOnAllControllers || xrController.uniqueId === this._attachedController'
    )
  })
})

/*
THE BEAM SAYS WHERE THE SHOT GOES. A bow is aimed with the left hand and loosed
with the right, and touching the right trigger took the beam with it.
*/
describe('whose beam shows while a hand aims', () => {
  const none = { left: false, right: false }
  const rule = (over: Partial<Parameters<typeof aimingPointer>[0]>) =>
    aimingPointer({
      aiming: 'left',
      now: 'right',
      pressing: false,
      onUi: none,
      ...over,
    })

  test('the aiming hand’s, whichever had it', () => {
    expect(rule({})).toBe('left')
    expect(rule({ now: 'left' })).toBe('left')
    expect(rule({ now: null })).toBe('left')
    expect(rule({ aiming: 'right', now: 'left' })).toBe('right')
  })
  test('the other hand has it while it is on a panel', () => {
    expect(rule({ now: 'left', onUi: { left: false, right: true } })).toBe(
      'right'
    )
  })
  test('both on a panel: whoever has it keeps it', () => {
    const onUi = { left: true, right: true }
    expect(rule({ now: 'right', onUi })).toBe('right')
    expect(rule({ now: 'left', onUi })).toBe('left')
    expect(rule({ now: null, onUi })).toBe('left')
  })
  test('a press being held is never cut off', () => {
    expect(rule({ now: 'right', pressing: true })).toBe('right')
  })
})

describe('a press on the hand that is not pointing', () => {
  const run = (mayTake?: (c: any) => boolean) => {
    const seen = {
      took: 0,
      press: null as ((c: any) => void) | null,
    }
    const main = {
      pressed: true,
      onButtonStateChangedObservable: { add: (f: any) => (seen.press = f) },
    }
    const controller = {
      uniqueId: 'r',
      motionController: { getMainComponent: () => main },
    }
    const xr = {
      pointerSelection: {
        _controllers: { r: { id: 1 } },
        _attachedController: 'l',
        setAttachedController: () => (seen.took++, true),
      },
      baseExperience: {
        sessionManager: {
          onXRFrameObservable: { add: () => ({}), remove: () => {} },
        },
      },
      input: {
        onControllerAddedObservable: { add: (f: any) => f(controller) },
      },
    }
    pressWithEitherHand(xr as any, {} as any, mayTake)
    seen.press!({ changes: { pressed: { current: true } } })
    return seen.took
  }
  test('takes the pointer', () => expect(run()).toBe(1))
  test('unless it may not (the other hand is aiming)', () =>
    expect(run(() => false)).toBe(0))
})
