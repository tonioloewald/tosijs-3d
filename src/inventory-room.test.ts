import { describe, expect, test } from 'bun:test'
import {
  createInventory,
  type InventoryDoc,
  type ItemKind,
  type Place,
  type Rule,
} from './inventory.js'
import { roomMoves } from './inventory-room.js'

const kinds: Record<string, ItemKind> = {
  pistol: { id: 'pistol', tags: ['side', 'hand'], mass: 1 },
  knife: { id: 'knife', tags: ['side', 'hand'], mass: 1 },
  bow: { id: 'bow', tags: ['back', 'hand', 'two-handed'], mass: 1 },
  rifle: { id: 'rifle', tags: ['back', 'hand', 'two-handed'], mass: 4 },
  shield: { id: 'shield', tags: ['back', 'shield'], mass: 3 },
}
const slot = (...accepts: string[]) => ({ accepts, holds: null as any })
const doc = (worn: Record<string, string>): InventoryDoc => {
  const items = Object.fromEntries(
    Object.keys(kinds).map((id) => [id, { id, kind: id, qty: 1 }])
  )
  const slots: Record<string, ReturnType<typeof slot>> = {
    back: slot('back'),
    left_side: slot('side'),
    right_side: slot('side'),
    hand_left: slot('hand', 'shield'),
    hand_right: slot('hand'),
  }
  for (const [s, id] of Object.entries(worn)) slots[s].holds = id
  return {
    items,
    holders: {
      hero: {
        id: 'hero',
        containers: {
          body: { type: 'slots', slots },
          bag: {
            type: 'list',
            holds: Object.keys(items).filter(
              (id) => !Object.values(worn).includes(id)
            ),
          },
        },
      },
    },
  } as any
}
const twoHanded: Rule = ({ doc: d, kinds: ks }) => {
  const s = (d.holders.hero.containers.body as any).slots
  const hands = [s.hand_left.holds, s.hand_right.holds]
  const two = hands.find(
    (id: string | null) => id && ks[d.items[id].kind].tags?.includes('two-handed')
  )
  return two && hands[0] && hands[1]
    ? ['two-handed: both hands must be free']
    : []
}
const body = (s: string): Place => ({
  holder: 'hero',
  container: 'body',
  slot: s,
})
const BAG: Place = { holder: 'hero', container: 'bag' }
const alsoIn = (_item: unknown, k: ItemKind | undefined, at: Place) =>
  k?.tags?.includes('two-handed') && at.slot?.startsWith('hand_')
    ? [at.slot === 'hand_left' ? 'hand_right' : 'hand_left']
    : []
/** A free holster or the back first, the bag at last. */
const spill = () => [body('right_side'), body('left_side'), body('back'), BAG]
const make = (worn: Record<string, string>) =>
  createInventory(doc(worn), { kinds, rules: [twoHanded] })
const at = (inv: ReturnType<typeof make>, id: string) => {
  const w = inv.where(id)
  return w?.slot ?? w?.container
}
const drop = (inv: ReturnType<typeof make>, item: string, to: Place) =>
  inv.move(...roomMoves(inv, { item, to, swap: true }, { spill, alsoIn }))

describe('making room for a drop', () => {
  test('a move that goes as it is stays one move', () => {
    const inv = make({})
    const m = { item: 'bow', to: body('hand_left'), swap: true }
    expect(roomMoves(inv, m, { spill, alsoIn })).toEqual([m])
  })
  test('a bow to the free hand puts the pistol in the other back in its holster', () => {
    const inv = make({ hand_right: 'pistol' })
    // As it stands the model refuses.
    expect(inv.check({ item: 'bow', to: body('hand_left'), swap: true })).toEqual(
      ['two-handed: both hands must be free']
    )
    expect(drop(inv, 'bow', body('hand_left')).ok).toBe(true)
    expect(at(inv, 'bow')).toBe('hand_left')
    expect(at(inv, 'pistol')).toBe('right_side')
  })
  test('with both holsters full it goes in the bag', () => {
    const inv = make({ hand_right: 'pistol', right_side: 'knife' })
    inv.move({ kind: 'knife', to: body('left_side') })
    expect(drop(inv, 'bow', body('hand_left')).ok).toBe(true)
    expect(at(inv, 'pistol')).toBe('bag')
  })
  test('a pistol to the free hand puts the bow in the other on the back', () => {
    const inv = make({ hand_left: 'bow' })
    expect(drop(inv, 'pistol', body('hand_right')).ok).toBe(true)
    expect(at(inv, 'pistol')).toBe('hand_right')
    expect(at(inv, 'bow')).toBe('back')
  })
  test('dropped on the hand that holds a thing, that thing is put away', () => {
    // The bow comes off the back, where a pistol cannot go: no swap.
    const inv = make({ hand_right: 'pistol', back: 'bow' })
    expect(drop(inv, 'bow', body('hand_right')).ok).toBe(true)
    expect(at(inv, 'bow')).toBe('hand_right')
    expect(at(inv, 'pistol')).toBe('right_side')
  })
  test('what is displaced may take the place the newcomer left', () => {
    // A rifle in the right hand, the bow on the back, dropped on the LEFT.
    const inv = make({ hand_right: 'rifle', back: 'bow' })
    expect(drop(inv, 'bow', body('hand_left')).ok).toBe(true)
    expect(at(inv, 'bow')).toBe('hand_left')
    expect(at(inv, 'rifle')).toBe('back')
  })
  test('both hands full: both are put away', () => {
    const inv = make({ hand_right: 'pistol', hand_left: 'shield' })
    expect(drop(inv, 'bow', body('hand_right')).ok).toBe(true)
    expect(at(inv, 'bow')).toBe('hand_right')
    expect(at(inv, 'pistol')).toBe('right_side')
    expect(at(inv, 'shield')).toBe('back')
  })
  test('one place for a spill is where everything displaced goes', () => {
    const inv = make({ hand_right: 'pistol' })
    const moves = roomMoves(
      inv,
      { item: 'bow', to: body('hand_left'), swap: true },
      { spill: BAG, alsoIn }
    )
    expect(inv.move(...moves).ok).toBe(true)
    expect(at(inv, 'pistol')).toBe('bag')
  })
  test('what the slot does not take is still refused, and nothing moves', () => {
    const inv = make({ hand_right: 'pistol' })
    const m = { item: 'shield', to: body('right_side'), swap: true }
    const moves = roomMoves(inv, m, { spill, alsoIn })
    expect(moves).toEqual([m])
    expect(inv.check(...moves).length).toBeGreaterThan(0)
    expect(at(inv, 'pistol')).toBe('hand_right')
  })
  test('a plain swap is still a swap', () => {
    // Knife on the hip, pistol in hand: they change places, no spill.
    const inv = make({ hand_right: 'pistol', right_side: 'knife' })
    expect(drop(inv, 'knife', body('hand_right')).ok).toBe(true)
    expect(at(inv, 'knife')).toBe('hand_right')
    expect(at(inv, 'pistol')).toBe('right_side')
  })
})
