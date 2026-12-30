/*
MAKING ROOM FOR A DROP, pure. A drop the model refuses as it stands may still
be what the person means: a bow dragged to a hand while the other holds a
pistol means "take the bow", and the pistol is put away. So when a move with
`swap` is refused, what is in its way is moved out first, and the move is made
if that lets it through:

- what is in the slot it goes to (and cannot go back where the newcomer came
  from, which is what the swap alone tried),
- what is in the other slots the newcomer takes up there (`alsoIn`: a
  two-handed weapon's other hand),
- and anything elsewhere that takes up the slot it goes to (a bow in the left
  hand, when a pistol is dropped on the right).

Each goes to its `spill`: one place, or places in order of preference (a free
holster, the back, then the bag), the last of which should take anything.
All of it is one set of moves, made together or not at all.
*/
import type {
  InventoryApi,
  Item,
  ItemKind,
  Move,
  Place,
} from './inventory.js'

/** Where a displaced thing goes: a place, or places in order of preference. */
export type Spill =
  | Place
  | ((item: Item, kind: ItemKind | undefined) => Place[])

export interface RoomOptions {
  spill?: Spill
  /** Other slots a thing takes up where it is (the other hand). */
  alsoIn?: (item: Item, kind: ItemKind | undefined, at: Place) => string[]
}

/**
 * The moves that make `move`: itself when it goes as it is (or cannot be
 * helped), else what is in its way sent to the spill and then the move.
 */
export function roomMoves(
  inv: Pick<InventoryApi, 'doc' | 'kinds' | 'check'>,
  move: Move,
  opts: RoomOptions
): Move[] {
  const plain = [move]
  const to = move.to
  const spill = opts.spill
  if (spill == null || !move.swap || to == null || move.item == null)
    return plain
  if (inv.check(move).length === 0) return plain
  const c = inv.doc.holders[to.holder]?.containers[to.container]
  const item = inv.doc.items[move.item]
  if (c?.type !== 'slots' || to.slot == null || item == null) return plain
  const also = (it: Item, at: Place) =>
    opts.alsoIn?.(it, inv.kinds[it.kind], at) ?? []
  // The slots the newcomer takes up, and what is in them or reaches them.
  const taken = new Set([to.slot, ...also(item, to)])
  const out: string[] = []
  for (const [name, slot] of Object.entries(c.slots)) {
    const id = slot.holds
    const it = id ? inv.doc.items[id] : null
    if (!id || !it || id === move.item) continue
    const at = { holder: to.holder, container: to.container, slot: name }
    if (taken.has(name) || also(it, at).some((s) => taken.has(s))) out.push(id)
  }
  if (out.length === 0) return plain
  const places = (id: string): Place[] => {
    const it = inv.doc.items[id]
    return typeof spill === 'function' ? spill(it, inv.kinds[it.kind]) : [spill]
  }
  // Everything in the way to its last resort, then the move…
  const base: Move[] = []
  for (const id of out) {
    const last = places(id).at(-1)
    if (last == null) return plain
    base.push({ item: id, to: last })
  }
  base.push(move)
  if (inv.check(...base).length > 0) return plain
  // …then each on to the first better place that takes it, now that the
  // newcomer has left its own (a rifle to the back the bow came off).
  const better: Move[] = []
  for (const id of out)
    for (const p of places(id).slice(0, -1)) {
      const on = { item: id, to: p }
      if (inv.check(...base, ...better, on).length > 0) continue
      better.push(on)
      break
    }
  return [...base, ...better]
}
