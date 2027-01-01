import { describe, expect, test } from 'bun:test'
import {
  notificationCenter,
  toastHold,
  toastPose,
  NOTIFICATIONS_KEPT,
  TOAST_HOLD,
  TOAST_IN,
  TOAST_RISE,
  TOAST_TOGETHER,
} from './notifications.js'

describe('a toast in flight', () => {
  test('it grows in, stays put, then rises and shrinks into the bar', () => {
    expect(toastPose(0, 2.5)).toEqual({ rise: 0, scale: 0.7 })
    expect(toastPose(TOAST_IN, 2.5)).toEqual({ rise: 0, scale: 1 })
    expect(toastPose(TOAST_IN + 2.4, 2.5)).toEqual({ rise: 0, scale: 1 })
    const half = toastPose(TOAST_IN + 2.5 + TOAST_RISE / 2, 2.5)!
    expect(half.rise).toBeCloseTo(0.5, 6)
    expect(half.scale).toBeCloseTo(0.65, 6)
    expect(toastPose(TOAST_IN + 2.5 + TOAST_RISE + 0.001, 2.5)).toBeNull()
  })
  test('it never goes back down or grows again on the way up', () => {
    let last = { rise: 0, scale: 1 }
    for (let t = TOAST_IN + 2.5; t < TOAST_IN + 2.5 + TOAST_RISE; t += 0.02) {
      const p = toastPose(t, 2.5)!
      expect(p.rise).toBeGreaterThanOrEqual(last.rise)
      expect(p.scale).toBeLessThanOrEqual(last.scale)
      last = p
    }
  })
  test('a longer message stays longer, up to six seconds', () => {
    expect(toastHold('Saved')).toBe(TOAST_HOLD)
    expect(toastHold('x'.repeat(80))).toBeCloseTo(TOAST_HOLD + 2, 6)
    expect(toastHold('x'.repeat(1000))).toBe(6)
  })
})

describe('the notification centre', () => {
  test('what is posted is active until it is dismissed', () => {
    const c = notificationCenter()
    const close = c.post('Saved', 0)
    c.post({ message: 'Hot', type: 'warn' }, 1)
    expect(c.active.map((n) => [n.message, n.type])).toEqual([
      ['Saved', 'info'],
      ['Hot', 'warn'],
    ])
    c.step(1000)
    expect(c.active.length).toBe(2)
    close()
    expect(c.active.map((n) => n.message)).toEqual(['Hot'])
    // Dismissed twice is dismissed once.
    close()
    expect(c.active.length).toBe(1)
  })
  test('a duration runs out, and `close` is told once however it went', () => {
    const c = notificationCenter()
    let closed = 0
    c.post({ message: 'a', duration: 5, close: () => closed++ }, 10)
    c.post({ message: 'b', close: () => closed++ }, 10)
    c.step(14.9)
    expect(c.active.length).toBe(2)
    c.step(15)
    expect(c.active.map((n) => n.message)).toEqual(['b'])
    expect(closed).toBe(1)
    c.dismissAll()
    c.dismissAll()
    expect(c.active).toEqual([])
    expect(closed).toBe(2)
  })
  test('one is dismissed by its id', () => {
    const c = notificationCenter()
    c.post('a', 0)
    c.post('b', 0)
    c.dismiss(c.active[0].id)
    expect(c.active.map((n) => n.message)).toEqual(['b'])
  })
  test('progress is read as time passes, and at 100 it is done', () => {
    const c = notificationCenter()
    let p = 0
    c.post({ message: 'Baking', progress: () => p }, 0)
    expect(c.active[0].type).toBe('progress')
    p = 40
    c.step(1)
    expect(c.active[0].progress).toBe(40)
    p = 100
    c.step(2)
    expect(c.active).toEqual([])
  })
  test('subscribers hear every change to what is active', () => {
    const c = notificationCenter()
    let heard = 0
    const stop = c.subscribe(() => heard++)
    const close = c.post('a', 0)
    c.post({ message: 'b', duration: 1 }, 0)
    c.step(2)
    close()
    expect(heard).toBe(4)
    stop()
    c.post('c', 3)
    expect(heard).toBe(4)
  })
  test('only so many are kept: the oldest goes', () => {
    const c = notificationCenter()
    for (let i = 0; i <= NOTIFICATIONS_KEPT; i++) c.post(`n${i}`, i)
    expect(c.active.length).toBe(NOTIFICATIONS_KEPT)
    expect(c.active[0].message).toBe('n1')
  })
})

describe('flights', () => {
  test('a posted one appears in the first place, and is gone once it has risen', () => {
    const c = notificationCenter()
    c.post('Saved', 0)
    const up = c.fly(0)
    expect(up.length).toBe(1)
    expect(up[0].slot).toBe(0)
    expect(up[0].pose.rise).toBe(0)
    expect(c.fly(1)[0].pose).toEqual({ rise: 0, scale: 1 })
    expect(c.fly(TOAST_IN + TOAST_HOLD + TOAST_RISE + 0.01)).toEqual([])
    // It is still active: on the bar's list.
    expect(c.active.length).toBe(1)
  })
  test('its flight starts when it is first in view, not when it was posted', () => {
    const c = notificationCenter()
    c.post('Saved', 0)
    // Nobody looked for ten seconds (a hidden tab): it still gets its time.
    expect(c.fly(10)[0].pose.rise).toBe(0)
    expect(c.fly(10 + TOAST_IN + 1)[0].pose).toEqual({ rise: 0, scale: 1 })
  })
  test('each takes a place of its own, and the rest wait their turn', () => {
    const c = notificationCenter()
    for (let i = 0; i < TOAST_TOGETHER + 2; i++) c.post(`n${i}`, 0)
    const up = c.fly(0)
    expect(up.map((f) => f.slot)).toEqual([0, 1, 2])
    expect(up.map((f) => f.note.message)).toEqual(['n0', 'n1', 'n2'])
    // They rise in turn, 0.15 s apart.
    const rising = c.fly(TOAST_IN + TOAST_HOLD + 0.2)
    expect(rising[0].pose.rise).toBeGreaterThan(rising[1].pose.rise)
    expect(rising[2].pose.rise).toBe(0)
    // The first three have risen: the next two take the first two places.
    const later = c.fly(TOAST_IN + TOAST_HOLD + TOAST_RISE + 0.31)
    expect(later.map((f) => [f.note.message, f.slot])).toEqual([
      ['n3', 0],
      ['n4', 1],
    ])
  })
  test('a place is kept for the whole flight: nothing jumps when one leaves', () => {
    const c = notificationCenter()
    c.post('first', 0)
    c.fly(0)
    c.post('second', 1)
    expect(c.fly(1).map((f) => f.slot)).toEqual([0, 1])
    // The first has gone; the second stays where it was.
    const after = c.fly(TOAST_IN + TOAST_HOLD + TOAST_RISE + 0.5)
    expect(after.map((f) => [f.note.message, f.slot])).toEqual([['second', 1]])
  })
  test('dismissed in flight, it leaves the view at once', () => {
    const c = notificationCenter()
    const close = c.post('Saved', 0)
    c.fly(0)
    close()
    expect(c.fly(0.5)).toEqual([])
  })
  test('one whose time runs out while it is in view rises then, and is shown out', () => {
    const c = notificationCenter()
    c.post({ message: 'quick', duration: 1 }, 0)
    c.fly(0)
    c.step(1)
    expect(c.active).toEqual([])
    // Still in view, and on its way up from the moment it ran out.
    expect(c.fly(1)[0].pose.rise).toBe(0)
    expect(c.fly(1 + TOAST_RISE / 2)[0].pose.rise).toBeCloseTo(0.5, 6)
    expect(c.fly(1 + TOAST_RISE + 0.01)).toEqual([])
  })
  test('one whose time ran out before its turn came is never shown', () => {
    const c = notificationCenter()
    for (let i = 0; i < TOAST_TOGETHER; i++) c.post(`n${i}`, 0)
    c.post({ message: 'late', duration: 1 }, 0)
    c.fly(0)
    c.step(2)
    const later = c.fly(TOAST_IN + TOAST_HOLD + TOAST_RISE + 0.31)
    expect(later).toEqual([])
  })
})
