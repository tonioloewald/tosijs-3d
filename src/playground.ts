/*#
# Biped Playground

**A place to run around and murder things in.** One call returns a whole
arena — ground, light, cover, crates, a catwalk and something to shoot — as
ordinary scene children, so it composes into any demo rather than being one.

```js
import { assetUrl, b3d, b3dBiped, b3dBox, b3dChest, b3dDeath, b3dDoor, b3dPanel, createCarry, tradePanel, b3dInteractive, b3dLauncher, b3dLibrary, b3dNpc, b3dPickup, b3dTurret, button3d, characterStore, holdGrip, holdMount, holdClassOf, placeIn, stowGrip, STOW_MOUNT, heldGrip, mountNode, inputFocus, playground, select3d, studioEnvironment, ualAnimationStates, AIM_CLIPS, b3dConversation, WORKING_CHARACTER } from 'tosijs-3d'
import { tosi, svgElements } from 'tosijs'
import { demoLoadout } from 'tosijs-3d/demo-utils'

// TONIO'S WEAPONS (CC BY 4.0), the character builder's: every one is made
// the same way (origin at the grip, +Y up the grip, +Z forward, real size), so
// one grip holds them all, and the blades another. (Line comments in this
// demo: a block comment inside a fence would close the enclosing doc comment.)
const weapons = b3dLibrary({
  url: assetUrl('tonio/weapons-classic/weapons.glb', 3),
  type: 'weapons',
})
// Where the hand holds each one: the character builder's defaults, placed
// with its manipulator in the hand's socket frame (x/y/z is the grip).
// One grip per class of item (hold-grip): every one-handed blade alike.
// The character file the hero is made from (null: the mannequin), for a
// respawn and for its placements.
let heroDoc = null
// A character from the builder brings its own placements (one per class,
// set with the builder's manipulator); the mannequin uses the defaults.
const gripsKept = () => heroDoc?.settings?.grips ?? {}
// Adjustments for `name`'s class (a character from before grips were per
// class kept them per item).
const keptFor = (name) => {
  const kept = gripsKept()
  const c = holdClassOf(name)
  const own = kept[c] ?? kept[name]
  return own ? { ...kept, [c]: own } : kept
}
const gripFor = (name, side) => {
  const { scale, ...grip } = holdGrip(name, keptFor(name), undefined, side)
  return grip
}
// What each one is in the inventory (slot tags, mass, its picture), and for the
// guns how it fires. Guns and the bow are raised: a gun plays UAL's Pistol_*
// clips (a rifle shouldered by arm IK on top), the bow UAL's Bow_* clips in
// the left hand. Anything else is a melee weapon (`holdingWeapon`): on guard,
// and the trigger swings it.
const WEAPONS = {
  // A gun's magazine is `ammo` rounds, reloaded in `reloadTime` seconds from
  // what it `loads` in your bag.
  Pistol: { tags: ['side', 'hand'], mass: 1, art: 'pistol', loads: 'Pistol Ammo', fire: { sound: 'pistol', fireRate: 6, muzzleSpeed: 45, damage: 25, projRadius: 0.08, gravity: -2, directHit: 'on', ammo: 12, reloadTime: 1.2 } },
  SMG: { tags: ['side', 'hand'], mass: 2.5, art: 'pistol', loads: 'Pistol Ammo', fire: { sound: 'pistol', fireRate: 14, muzzleSpeed: 50, damage: 12, projRadius: 0.06, gravity: -2, directHit: 'on', ammo: 30, reloadTime: 1.6 } },
  'Assault Rifle': { tags: ['back', 'hand', 'two-handed'], mass: 3.5, art: 'rifle', loads: 'Rifle Ammo', fire: { sound: 'rifle', fireRate: 9, muzzleSpeed: 80, damage: 20, projRadius: 0.06, gravity: -1, directHit: 'on', ammo: 30, reloadTime: 2 } },
  'Rocket Launcher': { tags: ['back', 'hand', 'two-handed'], mass: 7, art: 'rifle', loads: 'Rockets', fire: { sound: 'heavy', fireRate: 0.8, muzzleSpeed: 25, damage: 120, projRadius: 0.16, gravity: -1, directHit: 'off', ammo: 1, reloadTime: 2.5 } },
  Dagger: { tags: ['side', 'hand'], mass: 0.4, art: 'knife' },
  'Short Sword': { tags: ['side', 'hand'], mass: 1, art: 'sword' },
  'Long Sword': { tags: ['side', 'hand'], mass: 1.5, art: 'sword' },
  'Hand and a Half': { tags: ['back', 'hand', 'two-handed'], mass: 2, art: 'sword' },
  'Plasma Blade': { tags: ['side', 'hand'], mass: 1, art: 'sword' },
  Spear: { tags: ['back', 'hand', 'two-handed'], mass: 2, art: 'sword' },
  // One arrow at a time: each shot is a reload (UAL's notch), and arrows drop.
  Bow: { tags: ['back', 'hand', 'two-handed'], mass: 1, art: 'rifle', loads: 'Arrows', fire: { sound: 'bow', fireRate: 1, muzzleSpeed: 40, damage: 45, projRadius: 0.03, gravity: -9.8, directHit: 'on', ammo: 1, reloadTime: 0.8 } },
  // A shield goes in the LEFT hand (strapped to the forearm) or on the back.
  Buckler: { tags: ['back', 'shield'], mass: 2.5, art: 'shield' },
  'Kite Shield': { tags: ['back', 'shield'], mass: 4, art: 'shield' },
  // Kept, not drunk: the shopkeeper wants one (see THE SHOPKEEPER).
  Potion: { tags: ['bag'], mass: 0.3, art: 'potion' },
  // Not a weapon: it lives in the bag, and opens the yard's door.
  'Iron Key': { tags: ['key'], mass: 0.1, art: 'key' },
  // Rounds, in stacks.
  'Pistol Ammo': { tags: ['ammo'], mass: 0.01, art: 'ammo', stack: 200 },
  'Rifle Ammo': { tags: ['ammo'], mass: 0.015, art: 'ammo', stack: 200 },
  Rockets: { tags: ['ammo'], mass: 1.5, art: 'rocket', stack: 10 },
  Arrows: { tags: ['ammo'], mass: 0.03, art: 'ammo', stack: 60 },
}
// What things are worth (the info floater shows it, in the purse's currency).
const COST = { Pistol: 40, SMG: 90, 'Assault Rifle': 160, 'Rocket Launcher': 300, Dagger: 8, 'Short Sword': 20, 'Long Sword': 35, 'Hand and a Half': 60, 'Plasma Blade': 120, Spear: 15, Bow: 50, Buckler: 12, 'Kite Shield': 30, 'Pistol Ammo': 0.5, 'Rifle Ammo': 1, Rockets: 25, Arrows: 0.5, Potion: 10 }
for (const [kind, cost] of Object.entries(COST)) WEAPONS[kind].cost = cost

// ONE LAUNCHER, carrying whatever you wield (your right hand's thing, or a
// two-handed one put in either hand). `socket` parents it
// to the hand BONE, so it follows the animation, and with a socket x/y/z/rx/
// ry/rz are the grip in the hand's frame. Swapping the item swaps its model.
const gun = b3dLauncher({
  library: 'weapons', meshName: 'Pistol',
  socket: 'right-hand',
  ...gripFor('Pistol'),
  ...WEAPONS.Pistol.fire,
  projColor: '#ffdd66',
})

// A QUATERNIUS UAL RIG, not omnidude, and the arena is the reason rather than
// the animation count. Every height in here is authored against a 1.8m person:
// the low wall is 1.1 so that crouching hides you and standing does not, and
// the crates are 0.4 / 0.9 / 1.6 to sit either side of what `mantle` will
// attempt. omnidude measures 0.88m — the 1.1m "crouch cover" is taller than he
// is, and the 0.9m "mantle" crate is over his head — so the playground could
// not demonstrate the one thing it was built to demonstrate.
//
// The wider clip set is the bonus: `Jog_Bwd_Loop` and the `Crouch_*` clips give
// a real backwards jog and a crouch to sneak in.
//
// OR A CHARACTER YOU BUILT: the settings panel lists the characters the
// character builder saved in this browser, and picking one swaps the hero for
// a biped made from it (`characterDoc`), carrying what you hold across.
const MANNEQUIN = 'UAL mannequin'
// A shop sells at an item's value and buys back at half.
const shopPrice = (item, from) => (WEAPONS[item.kind]?.cost ?? 0) * item.qty * (from?.holder === 'shop' ? 1 : 0.5)
const makeHero = (doc, at) => b3dBiped(
  {
    ...(doc ? { characterDoc: doc } : { url: assetUrl('quaternius/UAL1_core.glb', 5) }),
    animationStates: ualAnimationStates(),
    // WHERE THE ARENA IS IN FRONT OF YOU. Spawning at the origin put `pillar-b`
    // (0, -12.3) literally touching your muzzle line, so every shot from the
    // start hit it — which is precisely what "just cause explosions in front of
    // me" was. From here the cover line is 22m ahead with the low wall to the
    // left and the railing to the right, which is the comparison the arena is
    // built around, and there is room to see a round travel.
    x: at.x, z: at.z, ry: at.ry ?? 0,
    player: true, cameraType: 'follow',
    // Walk off the 6 m tower and you die where you land; jump off the
    // catwalk and you land hard.
    lethalFall: 5,
    // A turret's shell takes a quarter; out of its sight you heal.
    health: 100,
    healthRegen: 10,
  },
  gun
)
let hero = makeHero(null, { x: -4, z: 10 })

// THE INVENTORY says what you hold: the loadout (a button on the system bar)
// starts with the pistol on your hip and the rest in the bag. Whatever is in
// your right hand is what the launcher carries (a two-handed thing in either
// hand: `wielded`); a gun in hand is up (aim and fire), anything else is held
// with the weapon down. The weapon button draws
// from the hip or back, or puts away what is in hand; dragging works too.
//
// AND SOME OF IT IS LYING ON THE GROUND. Walk up and press E (interact) to
// pick a thing up into your bag; drag anything out of the loadout onto drop
// and it lands at your feet. A world item is a KIND: picking it up makes an
// item of that kind, so items are looked up by kind, never by id.
const loadout = demoLoadout({
  catalogue: WEAPONS,
  equip: { right_side: 'Pistol' },
  // The yard's two chests are holders in the same inventory.
  holders: { 'gate chest': {}, 'yard chest': {}, shop: { purse: { gold: 200 } } },
  price: (item, from) => shopPrice(item, from),
  // Money, written as the game writes it: `12 gold` (a label after the
  // amount; `€` or `$` would go before it).
  purse: { gold: 25 },
  currencies: [{ id: 'gold', label: 'gold' }],
  // Dropped is THROWN: 3 m off to the right front, low, and where it lands it
  // makes a noise, so it is how you lure the enemy away.
  handleDrop: (item) => {
    const node = hero.entries?.rootNodes[0]
    if (!node) return
    const f = node.forward
    // 45 degrees right of facing.
    const d = { x: (f.x + f.z) / Math.SQRT2, z: (f.z - f.x) / Math.SQRT2 }
    const p = node.position
    const thrown = pickup(item.kind, p.x + d.x * 0.4, p.z + d.z * 0.4)
    thrown.y = 1.1
    hero.owner?.append(thrown)
    requestAnimationFrame(() =>
      thrown.toss({ x: p.x + d.x * 3, z: p.z + d.z * 3 }, { height: 0.3, seconds: 0.45 })
    )
  },
})
const BAG = { holder: 'hero', container: 'bag' }
const stock = (holder) => ({ holder, container: 'stock' })
// AMMO: what your guns load is in the bag, in stacks. Start with 36 pistol
// rounds and nothing else; more lies around (and rockets are in the yard).
const AMMO = ['Pistol Ammo', 'Rifle Ammo', 'Rockets', 'Arrows']
for (const kind of AMMO) loadout.inv.move({ item: kind, to: null })
loadout.inv.move({ kind: 'Pistol Ammo', qty: 36, to: BAG })
const heroItems = () => Object.values(loadout.inv.doc.items).filter((i) => loadout.inv.where(i.id)?.holder === 'hero')
const rounds = (kind) => heroItems().filter((i) => i.kind === kind).reduce((n, i) => n + i.qty, 0)
const useRounds = (kind, n) => {
  let got = 0
  for (const i of heroItems().filter((i) => i.kind === kind)) {
    const take = Math.min(n - got, i.qty)
    if (take <= 0) break
    loadout.inv.move({ item: i.id, qty: take, to: null })
    got += take
  }
  return got
}
// The gun reloads from the bag: whatever the gun in hand loads.
const loads = () => WEAPONS[kindOf(wielded())]?.loads
gun.ammoSource = {
  count: () => (loads() ? rounds(loads()) : 0),
  take: (n) => (loads() ? useRounds(loads(), n) : 0),
}
// Lying on its side (the weapons stand on their grips, blade or barrel up +Y).
const pickup = (kind, x, z) => b3dPickup({
  library: 'weapons', meshName: kind, item: kind,
  x, y: 0.08, z, rz: 90,
  whenPickedUp: ({ item }) => loadout.inv.move({ kind: item, to: BAG }),
})
// AMMO AND HEALTH lying about (Kenney's ammo boxes, a potion and a heart),
// scaled up to be seen: Kenney's ammo is a real cartridge's size.
// Ammo goes in the bag; health is taken at once, and left lying while you
// are at full health.
const kenney = b3dLibrary({ url: assetUrl('kenney/libraries/weapon-pack.glb'), type: 'kenney-weapons' })
const survival = b3dLibrary({ url: assetUrl('kenney/libraries/survival-kit.glb'), type: 'survival' })
const platformer = b3dLibrary({ url: assetUrl('kenney/libraries/platformer-kit.glb'), type: 'platformer' })
const ammoBox = (kind, meshName, qty, x, z) => b3dPickup({
  library: 'kenney-weapons', meshName, item: kind, qty, x, y: 0.05, z, scale: 6,
  whenPickedUp: ({ item, qty }) => { loadout.inv.move({ kind: item, qty, to: BAG }); say(`${qty} ${item}`) },
})
const healer = (library, meshName, heals, x, z, scale = 1) => b3dPickup({
  library, meshName, item: meshName, x, y: 0.05, z, scale,
  refuse: () => (hero.hp >= 100 ? 'You are at full health.' : null),
  whenRefused: ({ reason }) => say(reason),
  whenPickedUp: () => { hero.heal(heals); say(`+${heals} health`) },
})
// THE SHOPKEEPER: a stand-in mannequin behind a counter by the start. E at
// the counter opens the shop: its stock beside your bag, priced; deal or
// cancel. It sells ammo by the box and buys anything at half its value.
loadout.inv.move({ item: 'SMG', to: stock('shop') }, { item: 'Plasma Blade', to: stock('shop') })
loadout.inv.move({ kind: 'Pistol Ammo', qty: 120, to: stock('shop') })
loadout.inv.move({ kind: 'Rifle Ammo', qty: 120, to: stock('shop') })
loadout.inv.move({ kind: 'Rockets', qty: 4, to: stock('shop') })
loadout.inv.move({ item: 'Kite Shield', to: stock('shop') })
loadout.inv.move({ kind: 'Arrows', qty: 40, to: stock('shop') })
const SHOP_AT = { x: 7.2, z: 9 }
// TALKING TO HIM: E at the counter starts a conversation (b3d-conversation).
// He talks and gestures, his lines and your replies are in a balloon over his
// head (click one, or press its number), "What do you sell?" opens the shop
// and the talk picks up when it closes, and his errand takes the potion from
// the gate chest out of your bag and pays you in rifle rounds.
// Voiced locally by Qwen3-TTS from bin/speech-shopkeeper.json (a direction per line).
const voice = (id) => assetUrl(`speech/shopkeeper-${id}.mp3`, 2)
const SHOP_TALK = {
  start: 'hello',
  nodes: {
    hello: {
      lines: [{ speaker: 'shopkeeper', text: 'Welcome, welcome. Looking for something?', audio: voice('hello'), gesture: 'show' }],
      replies: [
        { id: 'shop', label: 'What do you sell?', then: [{ goto: 'browse' }] },
        {
          id: 'work', label: 'Need anything?', line: 'Need a hand with anything?',
          when: { not: 'asked' },
          then: [{ set: 'asked' }, { goto: 'errand' }],
        },
        {
          id: 'potion', label: 'Your potion.', line: "Here's that potion I promised you.",
          when: [{ flag: 'asked' }, { not: 'paid' }, { has: 'Potion' }],
          then: [{ take: 'Potion' }, { give: 'Rifle Ammo', qty: 30 }, { set: 'paid' }, { goto: 'thanks' }],
        },
        { id: 'bye', label: 'Bye.', then: [{ goto: 'bye' }] },
      ],
    },
    errand: {
      lines: [
        { speaker: 'shopkeeper', text: 'My knees are not what they were.', audio: voice('knees'), gesture: 'no' },
        { speaker: 'shopkeeper', text: "Bring me a potion and I'll make it worth your while.", audio: voice('potion') },
      ],
      then: [{ goto: 'more' }],
    },
    thanks: {
      lines: [
        { speaker: 'shopkeeper', text: 'You remembered!', audio: voice('remembered'), gesture: 'surprise' },
        { speaker: 'shopkeeper', text: 'Here, thirty rounds, on the house.', audio: voice('rounds'), gesture: 'give' },
      ],
      then: [{ goto: 'more' }],
    },
    // He invites you to look, then the shop opens.
    browse: {
      lines: [{ speaker: 'shopkeeper', text: 'Please, take a look.', audio: voice('browse'), gesture: 'show' }],
      then: [{ trade: true }, { goto: 'after' }],
    },
    after: { lines: [{ speaker: 'shopkeeper', text: 'Pleasure doing business.', audio: voice('after'), gesture: 'yes' }], then: [{ goto: 'more' }] },
    more: {
      lines: [{ speaker: 'shopkeeper', text: 'Anything else?', audio: voice('more') }],
      replies: [], // filled from hello's, below
    },
    bye: { lines: [{ speaker: 'shopkeeper', text: 'Mind how you go.', audio: voice('bye') }], then: [{ end: true }] },
  },
}
SHOP_TALK.nodes.more.replies = SHOP_TALK.nodes.hello.replies
const shopTalk = b3dConversation()
shopTalk.script = SHOP_TALK
const heroCount = (kind) => heroItems().filter((i) => i.kind === kind).reduce((n, i) => n + (i.qty ?? 1), 0)
shopTalk.host = {
  has: (kind, qty) => heroCount(kind) >= qty,
  give: (kind, qty) => {
    const r = loadout.inv.move({ kind, qty, to: BAG })
    if (r.ok) say(`${qty} ${kind}`)
    return r.ok ? null : r.reasons.join(', ')
  },
  take: (kind, qty) => {
    const it = heroItems().find((i) => i.kind === kind)
    if (!it) return `no ${kind}`
    const r = loadout.inv.move({ item: it.id, qty, to: null })
    return r.ok ? null : r.reasons.join(', ')
  },
  trade: (done) => openTrade('shop', { title: 'Shop', at: () => counter.mesh?.position, price: shopPrice, done }),
}
const talkToHim = () => {
  if (!shopTalk.talk || shopTalk.talk.ended) shopTalk.start(hero)
}
const shopkeeper = b3dBiped({
  url: assetUrl('quaternius/UAL1_core.glb', 5),
  animationStates: ualAnimationStates(),
  id: 'Shopkeeper',
  ...SHOP_AT, ry: 90, // facing the start (-x)
},
  shopTalk,
  // A click on him talks too, not only one on his counter.
  b3dInteractive({ reach: 2.5, whenActivated: talkToHim })
)
const counter = b3dBox({ meshName: 'shop-counter', x: 6.2, y: 0.5, z: 9, width: 0.6, height: 1, depth: 2.4, color: '#8a6a44', solid: 'on' })
const shop = b3dInteractive({ target: 'shop-counter', reach: 2.5, whenActivated: talkToHim })
// MONEY lying about: a pile of gold by the gate chest, into your purse.
const gold = (qty, x, z) => b3dPickup({
  library: 'platformer', meshName: 'coin-gold', item: 'gold', qty, x, y: 0.05, z, scale: 1.5,
  whenPickedUp: ({ qty }) => {
    loadout.inv.move({ to: null, pay: { holder: '', in: 'gold' }, payee: 'hero', amount: qty })
    say(`+${qty} gold`)
  },
})
const LYING_ABOUT = [
  gold(50, -5, 21.5),
  shopkeeper, counter, shop,
  ammoBox('Pistol Ammo', 'ammo_uzi', 24, 1, 7),
  ammoBox('Rifle Ammo', 'ammo_machinegun', 30, -9, -6),
  ammoBox('Pistol Ammo', 'ammo_uzi', 24, 12, 12),
  healer('survival', 'bottle', 30, 3, 6.5, 2.5),
  healer('platformer', 'heart', 60, -14, -8),
]
const ON_THE_GROUND = [['Assault Rifle', -2, 6.5], ['Long Sword', -4.5, 6], ['Buckler', -7, 6.5], ['Bow', -9.5, 6]]
for (const [kind] of ON_THE_GROUND) loadout.inv.move({ item: kind, to: null })
// THE YARD, behind you: a walled pen (too high to climb) whose door is
// locked. The key is in the chest by the door; inside is a chest with the
// rocket launcher and the big sword in it. Having the key is having an item
// of its kind.
loadout.inv.move({ item: 'Iron Key', to: stock('gate chest') })
loadout.inv.move({ item: 'Rocket Launcher', to: stock('yard chest') }, { item: 'Hand and a Half', to: stock('yard chest') })
loadout.inv.move({ kind: 'Rockets', qty: 4, to: stock('yard chest') })
loadout.inv.move({ kind: 'Arrows', qty: 12, to: stock('gate chest') })
loadout.inv.move({ item: 'Potion', to: stock('gate chest') })
// One you carry: the key in the chest is in the same inventory, and is not yours yet.
const has = (kind) => heroItems().some((i) => i.kind === kind)
// OPENING A CHEST opens a trade: its contents beside your bag, take what you
// take and leave the rest. One panel (no button on the system bar), one
// trade per chest, made the first time it opens. Walk off and it closes.
const tradeBox = b3dPanel({ title: 'Chest', icon: 'lucideBackpack', barButton: 'off' })
// In front of you, in the middle of the view.
tradeBox.screenAnchor = { left: '50%', top: '50%', anchor: 'center' }
const trades = {}
let trading = null
const endTrade = () => {
  if (!trading) return
  const { chest, done } = trading
  trading = null
  tradeBox.hide()
  if (chest) chest.open = false
  // A trade opened from a conversation hands back to it.
  done?.()
}
// Closed with its own ×, it ends the same way.
tradeBox.addEventListener('paneltoggle', (e) => {
  if (!e.detail.open) endTrade()
})
// One trade per holder, made the first time; a shop's has prices.
const openTrade = (holder, { chest = null, title = 'Chest', at, price, done } = {}) => {
  trades[holder] ??= tradePanel({
    inv: loadout.inv, carry: createCarry(),
    mine: BAG, theirs: stock(holder),
    titles: { mine: 'you', theirs: holder },
    // The shopkeeper, in a sentence ("he can't offer more than 200 gold").
    they: holder === 'shop' ? 'he' : undefined,
    price,
    // How many, on a stack.
    decorations: (it) => (it.qty > 1 ? { badge: `×${it.qty}` } : undefined),
    // Ammo goes a box (24 rounds) at a time, not the whole stack.
    moveFor: (item, from, to) => {
      const it = loadout.inv.doc.items[item]
      return AMMO.includes(it?.kind) ? { item, qty: Math.min(24, it.qty), to } : { item, to }
    },
    handleDone: endTrade,
  })
  trades[holder].begin()
  tradeBox.title = title
  tradeBox.svg = trades[holder].svg
  tradeBox.show()
  trading = { chest, at: at ?? (() => chest?.mesh?.position), done }
}
const chest = (holder, at) => {
  const el = b3dChest({ ...at, whenOpening: () => freeHands(), whenOpened: () => openTrade(holder, { chest: el }), whenClosed: () => trading?.chest === el && endTrade() })
  return el
}
// Walls 2.8 m: a mantle reaches 2.2.
const wall = (x, z, width, depth, height = 2.8, y = 0) =>
  b3dBox({ x, y: y + height / 2, z, width, height, depth, color: '#9a9284', solid: 'on' })
const YARD = [
  wall(-2.4, 24, 3.4, 0.2), wall(2.4, 24, 3.4, 0.2), // the front, either side of the door
  wall(0, 24, 1.4, 0.2, 0.5, 2.3), // over the door
  wall(0, 30, 8.2, 0.2), wall(-4, 27, 0.2, 6), wall(4, 27, 0.2, 6),
  b3dDoor({
    x: 0, z: 24, lock: 'Iron Key',
    hasKey: (key) => has(key),
    whenRefused: ({ key }) => say(`Locked. It needs the ${key}.`),
    whenOpening: () => freeHands(),
  }),
  chest('gate chest', { x: -2.5, z: 22.8 }),
  chest('yard chest', { x: 0, z: 28.9 }),
  tradeBox,
]
const kindOf = (id) => (id ? loadout.inv.doc.items[id]?.kind ?? null : null)
const body = (slot) => ({ holder: 'hero', container: 'body', slot })
const slotsNow = () => loadout.inv.doc.holders.hero.containers.body.slots
// WHAT YOU WIELD: what is in your right hand, or a two-handed thing put in
// the left (a bow, a rifle, a spear). A two-handed thing takes both hands,
// whichever you put it in, so either hand's slot equips it; which hand
// carries it is its class's (a bow the left, a rifle the right).
const twoHanded = (id) => !!WEAPONS[kindOf(id)]?.tags.includes('two-handed')
const wielded = () => {
  const s = slotsNow()
  return s.hand_right.holds ?? (twoHanded(s.hand_left.holds) ? s.hand_left.holds : null)
}
// THE WEAPONS TO HAND: in the holsters and on the back. The bag is not to
// hand: what is in it is taken up in the loadout.
const STOW = ['right_side', 'left_side', 'back']
const stowed = () => STOW.map((s) => slotsNow()[s].holds).filter((id) => WEAPONS[kindOf(id)]?.tags.includes('hand'))
// PUT AWAY what you wield: a free holster or the back (the first that takes
// it), else the bag.
const putAway = () => {
  const held = wielded()
  const why = held ? loadout.putAway(held) : []
  if (why.length) say(why[0])
}
// TAKE UP a thing: to the right hand, and what you held is put away (as a
// drop on the hand does it in the loadout).
const draw = (id) => {
  if (id === wielded()) return
  const why = loadout.equip(id, 'hand_right')
  if (why.length) say(why[0])
}
// THE BUMPER'S TAP: a weapon up goes away; with none up, the one you held
// last comes back (wherever it went), else the first on a hip or your back.
let lastWeapon = null
const toggleWeapon = () => {
  if (wielded()) return putAway()
  const id = heroItems().some((i) => i.id === lastWeapon) ? lastWeapon : stowed()[0]
  if (id) draw(id)
  else say('Nothing to draw')
}
// A door or a chest takes a hand: a two-handed weapon is put away first (the
// bumper brings it back).
const freeHands = () => {
  if (twoHanded(wielded())) putAway()
}
const wire = (h) => {
  // The bumper is the ring's (see THE WEAPON BUTTONS); anything else that
  // presses the weapon button (an agent) toggles the same way.
  h.whenWeapon = toggleWeapon
  return h
}
// WHAT IS WORN, drawn on the body: what is in the left hand is held there
// (a shield strapped to the forearm, a dagger in the hand, each class's grip
// mirrored from the right if it is set for the right), and whatever is on the
// back rides across the shoulders (hold-grip's mounts). Only the right hand is
// a launcher; these are models.
let gear = { key: '', nodes: [] }
// Babylon, from sceneCreated (lowercase: see the doc transpiler's all-caps rule).
let babylon = null
const wearGear = (h) => {
  if (!babylon) return
  const skeleton = h.entries?.skeletons?.[0]
  // A two-handed thing put in the left hand is what you wield: the
  // launcher draws it, not this.
  const inLeft = slotsNow().hand_left.holds
  const left = inLeft === wielded() ? null : kindOf(inLeft)
  const back = kindOf(slotsNow().back.holds)
  const key = `${skeleton?.uniqueId}|${left}|${back}`
  if (!skeleton || key === gear.key) return
  for (const n of gear.nodes) n.dispose()
  gear = { key, nodes: [] }
  const mount = (kind, where, g) => {
    const at = mountNode(skeleton, where)
    const node = at && weapons.instantiate?.(kind, { canonical: true })
    if (!node) return
    node.parent = at
    const d = Math.PI / 180
    const turn = babylon.Quaternion.FromEulerAngles(g.rx * d, g.ry * d, g.rz * d)
    const grip = (heldGrip(node) ?? babylon.Vector3.Zero()).scale(g.scale).applyRotationQuaternion(turn)
    node.position.set(g.x - grip.x, g.y - grip.y, g.z - grip.z)
    node.rotationQuaternion = turn
    node.scaling.setAll(g.scale)
    gear.nodes.push(node)
  }
  // The left hand's thing on its LEFT mount (a shield strapped to the
  // forearm, a dagger in the hand), its grip mirrored if set for the right.
  // In the hand or on the forearm: the class's own place unless the
  // character wears it elsewhere (a buckler in the fist).
  const place = left && placeIn(left, gripsKept())
  if (left) mount(left, holdMount(holdClassOf(left), 'l', place), holdGrip(left, keptFor(left), undefined, 'l', place))
  if (back) mount(back, STOW_MOUNT, stowGrip(back, gripsKept()))
}
// Each gun keeps what is in its magazine while it is put away.
const magazines = {}
let inHand = null
const hold = (h) => {
  const id = wielded()
  const kind = kindOf(id)
  const w = kind ? WEAPONS[kind] : null
  // Any weapon in hand is the launcher's model, a sword too (it is shown, not
  // fired); only a gun has a magazine to keep.
  if (w && id !== inHand) {
    if (inHand && WEAPONS[kindOf(inHand)]?.fire) magazines[inHand] = gun.loaded
    inHand = id
    // A bow rides the LEFT hand's socket (hold-grip's mount for its class).
    const side = holdMount(holdClassOf(kind)).side
    const socket = side === 'l' ? 'left-hand' : 'right-hand'
    Object.assign(gun, gripFor(kind, side), w.fire ?? {}, { meshName: kind, socket })
    if (w.fire) gun.loaded = magazines[id] ?? w.fire.ammo
    gun.reloadModel()
  }
  // The clips the raised weapon plays (a new hero, after a respawn, too).
  if (w?.fire) h.setAimClips(holdClassOf(kind) === 'bow' ? AIM_CLIPS.bow : AIM_CLIPS.pistol)
  h.holdingWeapon = w != null && w.fire == null
  h.setGunplay(w?.fire != null)
}
wire(hero)
loadout.inv.subscribe(() => {
  lastWeapon = wielded() ?? lastWeapon
  hold(hero)
})

// THE WEAPON BUTTONS, as GTA uses them: a tap does the everyday thing, a hold
// opens a ring you point at. The right bumper's tap raises and lowers your
// weapon (`toggleWeapon`); D-pad right's tap, with a weapon up, takes the
// next of the weapons to hand. A hold on either opens the weapon wheel: what
// is in your holsters and on your back, and what you hold (ticked), then
// Unarmed. D-pad down: the loadout.
//
// THE WEAPONS TO HAND IN ONE ORDER, the catalogue's, whichever is in your
// hand and wherever the last one was put away: a ring you point at is only
// quick if each thing keeps its place on it, and a full turn of D-pad right
// visits each once.
const toHand = () => {
  const order = Object.keys(WEAPONS)
  const rank = (id) => order.indexOf(kindOf(id))
  const held = wielded()
  return [...(held ? [held] : []), ...stowed()].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1))
}
const wheel = () => {
  const held = wielded()
  const ring = toHand()
  // No weapon to hand at all: no ring, and the hold is a tap.
  if (!ring.length) return []
  return [
    ...ring.map((id) => ({ label: kindOf(id), id, checked: id === held })),
    // Empty hands: set apart, so it is always straight down whatever you carry.
    { label: 'Unarmed', id: null, apart: true, checked: !held },
  ]
}
const nextWeapon = () => {
  const held = wielded()
  if (!held) return say('Weapon down: the right bumper draws')
  const ring = toHand()
  if (ring.length < 2) return say('No other weapon to hand')
  draw(ring[(ring.indexOf(held) + 1) % ring.length])
}
const weaponRing = { title: 'Weapon', menu: wheel, handleSelect: (item) => (item.id ? draw(item.id) : putAway()) }

// The characters saved in this browser, and swapping the hero for one. The
// figure open in the character builder is one of them, under its own label.
const store = characterStore()
const BUILDER = 'from the character builder'
const stored = (name) => (name === BUILDER ? WORKING_CHARACTER : name)
const { playChar } = tosi({ playChar: { pick: MANNEQUIN } })
let saved = []
const listSaved = (host) =>
  Promise.all([store.list(), store.get(WORKING_CHARACTER).catch(() => null)]).then(([names, working]) => {
    const all = working ? [BUILDER, ...names] : names
    if (all.join() === saved.join()) return
    saved = all
    host?.refreshScenePanel?.()
  }).catch(() => {})
listSaved()
const useCharacter = async (name) => {
  const doc = name === MANNEQUIN ? null : await store.get(stored(name)).catch(() => null)
  // Gone (forgotten, or another browser's): the menu says who you are.
  if (name !== MANNEQUIN && !doc) { playChar.pick.value = MANNEQUIN; return }
  heroDoc = doc
  // Where the hero is now and which way he faces, so the new one takes over there.
  const was = hero.entries?.rootNodes[0]
  const p = was?.position
  const yaw = was?.rotationQuaternion?.toEulerAngles().y ?? 0
  const at = p ? { x: p.x, z: p.z, ry: (yaw * 180) / Math.PI } : { x: -4, z: 10 }
  const next = wire(makeHero(doc, at))
  hero.replaceWith(next)
  hero = next
  // Its own placements: the thing in hand is gripped again.
  if (inHand && WEAPONS[kindOf(inHand)]?.fire) magazines[inHand] = gun.loaded
  inHand = null
  gear.key = ''
  hold(next)
  playChar.pick.value = name
  try { localStorage.setItem('playground-character', name) } catch {}
}
// Who you play: the builder's "play in Biped Playground" (`?character=…`),
// else the one you picked last time, else the mannequin.
const asked = new URLSearchParams(location.search).get('character')
let last = null
try { last = localStorage.getItem('playground-character') } catch {}
const start = asked ? (asked === WORKING_CHARACTER ? BUILDER : asked) : last
if (start && start !== MANNEQUIN) useCharacter(start)
else playChar.pick.value = MANNEQUIN

// SOMETHING SHOOTS BACK: a turret past the cover line, slow enough to dodge,
// aiming at the hero's chest. Cover is cover now.
const turret = b3dTurret({ x: 0, z: -30, range: 35, fireRate: 0.5, muzzleSpeed: 25, smart: 1, damage: 25, blastRadius: 2 })
// ENEMIES ON FOOT (the mannequin, a sword swing for a blow): one stands
// guard with its back to where you start, one walks a loop past the cover
// line. Oblivious until they notice you; three pistol shots
// put one down, and a new one takes its place a little later.
const ENEMIES = [
  // (A biped's ry 0 faces -z; -35 faces away from the start, toward +x -z.)
  // Beyond the cover line, over 25 m (its sight) from the start, the shop and
  // everything lying about, so they are safe to play with.
  { x: 12, z: -22, ry: -35 },
  { x: -10, z: -20, patrol: [{ x: -10, z: -20 }, { x: 7, z: -20 }, { x: 7, z: -27 }, { x: -10, z: -27 }] },
]
const makeEnemy = ({ patrol, ...at }, i) => b3dBiped(
  {
    url: assetUrl('quaternius/UAL1_core.glb', 5),
    animationStates: ualAnimationStates([{ name: 'attack', animation: 'Sword_Attack', loop: false }]),
    ...at,
    health: 60,
  },
  // Sight 25 m: the start is out of reach of both, so you can learn the
  // controls before anything comes for you.
  b3dNpc({ skill: 0.1, attackDamage: 20, seed: i + 1, patrol: patrol ?? null, sightRange: 25 })
)
const enemies = ENEMIES.map(makeEnemy)
const focus = inputFocus(hero)
// A fresh one where it began: after it is put down, and when you respawn (or
// it would be waiting where you start).
const newEnemy = (i) => {
  const next = makeEnemy(ENEMIES[i], i)
  next.addEventListener('destroyed', () => setTimeout(() => newEnemy(i), 8000))
  enemies[i].replaceWith(next)
  enemies[i] = next
}
enemies.forEach((e, i) => e.addEventListener('destroyed', () => setTimeout(() => newEnemy(i), 8000)))
const enemyText = (e) => {
  const d = e.querySelector('tosi-b3d-npc')?.debugState
  if (!d) return ''
  if (e.halted) return 'down'
  return d.mode + (d.sees ? ', sees you' : d.senses ? ', senses you' : d.heard ? ', heard something' : '')
}

// THE HUD: health, what the gun holds and what just happened (a locked
// door, what a pickup gave), small, at the bottom middle of the view (where there is least to see), and in a
// headset with the other panels. A system panel with no button, open from the
// start; drag it anywhere (it is all grip), and it stays there.
const { svg: hudSvgEl, rect, text } = svgElements
const HUD_W = 180
const HUD_H = 40
const BAR_W = HUD_W - 16
const hudFont = { 'font-family': 'system-ui, sans-serif', 'font-size': 12 }
const hudBar = rect({ x: 8, y: 8, width: BAR_W, height: 7, rx: 3.5, fill: '#e04848' })
const hudAmmo = text({ x: 8, y: 31, fill: '#e8eef8', ...hudFont })
const hudSaid = text({ x: HUD_W - 8, y: 31, fill: '#ffd966', 'text-anchor': 'end', ...hudFont })
const hud = b3dPanel({ icon: 'heart', title: 'Status', barButton: 'off', exclusive: 'off', chrome: 'none', open: true })
// Its height stated: a system panel otherwise fits its height to the room,
// at least 80 px, twice this.
hud.screenAnchor = { left: '50%', anchorX: 0.5, bottom: '2%', anchorY: 1, height: HUD_H }
hud.svg = hudSvgEl(
  { viewBox: `0 0 ${HUD_W} ${HUD_H}`, width: HUD_W, height: HUD_H },
  rect({ x: 0, y: 0, width: HUD_W, height: HUD_H, rx: 8, fill: '#1b2230', 'fill-opacity': 0.45 }),
  rect({ x: 8, y: 8, width: BAR_W, height: 7, rx: 3.5, fill: '#3a4252', 'fill-opacity': 0.8 }),
  hudBar, hudAmmo, hudSaid
)
// All of it is a handle: a press anywhere drags it (it has no controls).
hud.svg.handlePointer = () => {}
hud.svg.gripHit = () => true
const shown = { hp: -1, ammo: null, said: null }
const showHud = () => {
  const hp = hero.halted ? 0 : Math.max(0, Math.round(hero.hp))
  if (hp !== shown.hp) hudBar.setAttribute('width', String((BAR_W * (shown.hp = hp)) / 100))
  const ammo = hero.gunplay && loads() ? `${loads()}: ${gun.reloading ? 'reloading' : gun.loaded} / ${rounds(loads())}` : ''
  if (ammo !== shown.ammo) hudAmmo.textContent = shown.ammo = ammo
  if (said !== shown.said) hudSaid.textContent = shown.said = said
}
// What just happened, for a few seconds.
let said = ''
let saidTimer = 0
const say = (text) => {
  said = text
  clearTimeout(saidTimer)
  saidTimer = setTimeout(() => { said = '' }, 4000)
}

preview.append(
  b3d(
    {
      style: 'flex: 1; min-height: 0',
      // Something for the weapons' metal to reflect: without it a PBR metal
      // has nothing to show and renders nearly black.
      sceneCreated(el, b) {
        babylon = b
        // For the console: the inventory (move things, read the purse).
        el.inventory = loadout.inv
        el.setDpad('right', { ...weaponRing, tap: nextWeapon })
        // Right shift and the middle mouse button are the bumper's keys.
        el.holdMenu('rightBumper', { ...weaponRing, tap: toggleWeapon, key: 'ShiftRight', mouse: 1 })
        el.setDpad('down', { tap: () => loadout.panels()[0].toggle() })
        studioEnvironment(el.scene, { sky: '#7d9cc4', horizon: '#e8e4da', ground: '#55604a' })
        el.scene.onBeforeRenderObservable.add(() => {
          wearGear(hero)
          // Walked away from an open chest: the trade closes.
          const chestAt = trading?.at()
          if (chestAt && hero.mesh && hero.mesh.position.subtract(chestAt).length() > 3) endTrade()
          if (hero.aimTarget && !hero.halted) turret.track(hero.aimTarget)
          else turret.clearTarget()
          showHud()
        })
        // What each enemy is doing, in Perf Stats (a diagnostic, not the game's).
        el.addDebugSource({
          name: 'enemies',
          lines: () => [`guard: ${enemyText(enemies[0])}`, `patrol: ${enemyText(enemies[1])}`],
        })
      },
      // The glass pad shows only what this demo USES. These are control names,
      // not a mapping name (`gamepad: 'biped'` names nothing and draws nothing).
      // Move, aim, shoot, jump, sneak, sprint; `Y` switches first/third person.
      // Clicking the left stick cycles walk, jog and run; the right one jumps.
      gamepad:
        'left_stick,right_stick,left_stick_click,right_stick_click,A,B,X,Y,right_bumper,left_bumper,left_trigger,right_trigger,dpad',
      // Not armed on load. Right bumper (or the on-screen RB) raises and lowers
      // the weapon.
      scenePanel: (host) => {
        listSaved(host)
        return [
          select3d({
            label: 'character',
            value: playChar.pick,
            options: [MANNEQUIN, ...saved],
            handleChange: (name) => useCharacter(String(name)),
          }),
          button3d({
            label: 'make your own character…',
            handleClick: () => { location.href = '/character-builder/' },
          }),
        ]
      },
    },
    weapons,
    kenney, survival, platformer,
    turret,
    ...LYING_ABOUT,
    ...ON_THE_GROUND.map(([kind, x, z]) => pickup(kind, x, z)),
    ...YARD,
    ...enemies,
    ...playground(),
    ...loadout.panels(),
    hud,
    // Death's exit: the panel, and a new hero back at the start.
    b3dDeath({
      title: 'DEAD',
      // A person, not an aircraft: watch from close by.
      orbitRadius: 5,
      orbitHeight: 2.5,
      respawn() {
        // The dead hero is already gone (death removes it), so the new one
        // goes into the focus manager, which takes it.
        const next = wire(makeHero(heroDoc, { x: -4, z: 10 }))
        focus.append(next)
        hero = next
        hold(next)
        enemies.forEach((_, i) => newEnemy(i))
      },
    }),
    focus
  )
)
```
```css
.preview { height: 100%; display: flex; flex-direction: column; }
```

**Two modes, and the right bumper is the switch.** You start with a pistol on your hip and the rest of
[Tonio's weapons](/character-builder/) in the bag: open the loadout from its
button on the system bar and drag any of them onto a hip, your back or your
right hand (a two-handed one, the bow or the rifle, takes both hands, so
either hand will do, and what the other hand held is put away: back in its
holster, on your back, or in the bag). With the weapon down you are walking: **R** sprints. Press **right
shift** (middle click, or the right bumper on a pad) and you draw the weapon you held last (at the start, the pistol on your hip), and if it is a gun it
comes up: now **R** fires, **Q** aims down the sights, and a ring shows where
the round will actually land, sinking as the range grows because it is the
real ballistic arc rather than a dot in the middle of the screen. You cannot
sprint with the gun up, which is why the trigger is free to do both jobs.
Each gun fires its own way (the SMG fast, the rocket launcher slow and heavy).
A blade, the spear or the buckler takes a guard (UAL's `Sword_Idle`) and **R**
swings it (`Sword_Attack`, played through; held, it swings again). Press the
bumper again to put away what is in your hand, and again to bring the same
weapon back. Only the right hand is drawn. A door or a chest takes a hand:
open one with a two-handed weapon up and it is put away first.

**The weapon wheel and the D-pad.** Hold the bumper, or D-pad **right**
(**K**), and the weapon wheel opens: the weapons in your holsters and on your
back and the one in your hand, each always in the same place on the ring,
and **Unarmed** straight down. Point either stick (or the mouse) at one and
let go. With a weapon up, a tap on D-pad right takes the next of them. Tap **down** (**M**) to open the loadout. There,
step to a thing (or a slot) with the D-pad and **hold B**: a ring of the
places it can go opens (on an empty slot, the things that fit); point either
stick at one and let go, and it goes there (with the mouse, drag the thing).
(A quick **B** picks it up instead; the D-pad then steps only to places it
can go.) **Drop** at the bottom of the ring and **close** at the top are
gated, like reverse gear: push straight out into one, then sideways to
confirm.

**Ammo.** A gun holds a magazine (the pistol 12, the SMG and rifle 30, the
rocket launcher one) and reloads from what is in your bag: **J** (d-pad
left) reloads, and an empty gun reloads itself when you pull the trigger.
The panel at the bottom of the view shows your health, what is loaded and what is left; drag it wherever you like. You start
with 36 pistol rounds; ammo boxes lie about, and each gun keeps its own
magazine while it is put away.

**Health.** A potion (30) and a heart (60) lie about: walk up and press
**E**. At full health they stay where they are.

**A shop, and someone to talk to.** The mannequin behind the counter to your
right is a shopkeeper: press **E** at the counter, or click him or it, and he talks. His lines and
your replies appear in a balloon over his head; click a reply or press its
number. Ask what he sells and his stock opens beside your bag, with prices;
when you close it he carries on. Ask whether he needs anything, then bring
him the potion from the gate chest. Walk away and the conversation ends.
In the shop, drag things across either way (ammo goes a box of 24 at a time); the line
under the lists says whether you pay or receive and how much. **Deal**
settles, **cancel** puts it all back. It sells at an item's value and buys
at half. You have 25 gold.

**Things to pick up.** A rifle, a sword and a buckler lie in front of you:
walk up and press **E** to pick one up (you kneel for it), and it goes in your
bag. Drag anything from the loadout onto **drop** and you throw it: it lands
6 m ahead with a clatter the enemy hears.

**A locked yard.** Behind the start is a walled yard with a locked door.
The key is in the chest beside it: press **E** and the chest opens with
what is inside next to your bag; take what you want and leave the rest. The
key opens the door, and the chest inside holds the rocket launcher, the big
sword and rockets.

**Something hunts you.** Two enemies: one stands guard
beyond the cover line with its back to you, one walks a loop near it. Neither
can see the start, the shop or the things lying about, so you can try those in
peace; the fight starts when you cross toward the cover line.
Each is oblivious until it notices you: anywhere in front of it within 25 m
(cover hides you; where you start, neither can see you), or within 10 m behind it. Crouch (left shift) and those
drop to a third, so you can creep to 3 m behind one. A shot is heard 25 m
off. Noticed, it chases and swings when it reaches you; lose it and it
searches where it last saw you, then goes back to its post or its route.
Throw something (drop it from the loadout) and it goes to look where it
landed. It is deliberately dumb: it runs to where you WERE, so a sidestep
beats it. Bullets hit where they land: a head shot does two and a half
times the damage, a limb half: one pistol round to the head puts one down,
three to the body, five to the arms and legs. Add `#debug` to the
page's address and Perf Stats, in the settings panel, says what each is doing.

**Something shoots back.** A turret past the cover line fires slow shells at
you (four hits kill); each hit staggers you, and out of its sight you heal.
Crouch behind the low wall or duck behind a pillar.

**Falls hurt.** Jump off the catwalk and you land hard (a roll that holds you a
moment); walk off the top of the tower and you die where you land, then
respawn at the start.

**WASD** moves, **arrow keys** look, **space** jumps, **left shift** sneaks,
**E** interacts, **Y** switches between third and first person. On a pad
the actions are on the right hand: **A** attacks, **B** uses (doors, chests,
the lift, picking up, talking; with the weapon up it ducks instead),
clicking the **right stick** jumps, and clicking the **left stick** (or **C**)
cycles walk, jog and run: pushing forward then moves at that pace.
**Hold D-pad up** and the system bar opens as a ring: point the right stick
at a button and let go. In the panel that opens, up and down cycle through
its controls, left and right move sliders, **B** presses. In the ring, a
panel that is showing is ticked: pick it to close it, or **close all**. On the keyboard, **Tab** steps
through an open panel.

**Play as a character of your own.** Make one in the
[character builder](/character-builder/) (or press **make your own
character…** in this page's settings panel, the goggles on the bar) and press
**play in Biped Playground** there, or save it and pick it from **character**
here. It takes the hero's place where he stands, holding what you held. Characters
belong to the browser that made them.

Things to try: put the pistol in the bag and try to raise it (nothing to raise), pick up the rifle and drag it into your hand (it comes up, and both hands are taken); carry a sword on your hip and draw it; swim and dive in the pool; climb the crates onto the catwalk; shoot from behind the low wall
and watch the ring disappear behind it until you stand; walk the cover line and
compare the railing with the wall beside it.

## Using it

It is a list of scene children, so it spreads into a scene of your own:

```javascript
b3d(
  { style: 'width:100%;height:100%' }, // your own scene options
  ...playground(),
  inputFocus(hero)
)
```

Every piece in here exists to exercise something the biped can do, and the
arrangement is a test you walk around in rather than one you read.

## What each part is there to prove

| | exercises |
| --- | --- |
| the **low wall** (1.1m) | crouch cover — `stanceFor` says crouch, and crouched you are fully hidden |
| the **pillars** | cover you can lean past on either side — `peekSide` returns `both` |
| the **bunker** (an L) | cover from a threat the wall does not face, which is why `shelterFrom` searches an arc |
| the **railing** | cover that ISN'T. Same height, same distance, gap underneath. The one everybody's first implementation gets wrong |
| the **crate steps** (0.4 / 0.9 / 1.6m) | the band between a step and a wall — `mantle` |
| the **catwalk** | verticality, a firing position, and something to fall off (a hard landing) |
| the **targets** | something to murder |
| the **pool** | swimming, diving (aim down and swim), surfacing, and a shelving ramp to walk in on slowly |

## Everything is an ELEMENT, deliberately

No `sceneCreated` hook, no `el.make` calls, no imperative build step — the
playground is a list of scene children, which means a caller can splice it,
override a piece, or take half of it. It also means the whole arena is already
in the shape a data format would want: *"the standard arena, plus the thing I am
showing you"* can be one line of data.

*/
/*{ "parent": "demos", "order": 10 }*/

import { b3dBox } from './b3d-primitives.js'
import { b3dElevator } from './b3d-elevator.js'
import { b3dInteractive } from './b3d-interactive.js'
import { b3dGround } from './b3d-primitives.js'
import { b3dDestroyable } from './b3d-destroyable.js'
import { b3dLight } from './b3d-light.js'
import { b3dSkybox } from './b3d-skybox.js'
import { b3dSun } from './b3d-shadows.js'
import { b3dWater } from './b3d-water.js'

export interface PlaygroundOptions {
  /** Metres across. The default is a field you can cross in about ten seconds. */
  size?: number
  /** Include the sun, sky and ambient light. `false` to light it yourself. */
  lighting?: boolean
  /** How many destroyable targets to scatter. `0` for a peaceful arena. */
  targets?: number
  /** Hour of the day for the skybox — low sun makes the cover read. */
  timeOfDay?: number
  /** The pool in the far corner (default on): swimming, diving, and a shelving ramp to walk in on. */
  pool?: boolean
}

const STONE = '#8d8880'
const DARK_STONE = '#6f6a63'
const CRATE = '#9a7748'
const METAL = '#7a828c'

/**
 * The arena, as scene children.
 *
 * Returns an array to be spread, so the caller keeps control of ordering and
 * can add or drop pieces — which is the whole reason this is not a component.
 */
export function playground(options: PlaygroundOptions = {}) {
  const size = options.size ?? 70
  const targets = options.targets ?? 8
  const half = size / 2
  const parts: HTMLElement[] = []

  if (options.lighting !== false) {
    parts.push(
      b3dSkybox({ timeOfDay: options.timeOfDay ?? 9 }),
      /*
      A LOW SUN, and `activeDistance` raised to cover the arena.

      The default is 30m, which is a character-scale number: it would shadow the
      middle of the field and nothing else, and the cover would stop reading as
      cover exactly where it starts mattering.
      */
      b3dSun({
        shadowMaxZ: size * 2,
        activeDistance: size,
        shadowTextureSize: 2048,
        shadowDarkness: 0.3,
      }),
      // `groundColor` because Babylon's default is black, so every vertical
      // face — which is most of a wall and all of a character — gets nothing
      // from the ambient light however far you push `intensity`.
      b3dLight({ intensity: 0.55, groundColor: '#55604a' })
    )
  }

  // THE POOL'S HOLE, in the far corner past the catwalk (whole metres: the
  // ground is cut by 1 m cells).
  const pool = options.pool !== false && size >= 60
  const POOL = { x: 23, z: 28, width: 14, depth: 10 }
  const ground = b3dGround({
    meshName: 'ground_nocast',
    width: size,
    height: size,
    color: '#7f8a6c',
    texture: 'noise',
    textureTiles: Math.round(size / 8),
  }) as HTMLElement & { holes: (typeof POOL)[] | null }
  if (pool) ground.holes = [POOL]
  parts.push(ground)

  /*
  THE COVER LINE — four kinds, in a row, so they can be compared by walking
  along it. The heights are the argument: 1.1 is crouch cover against a 1.8m
  person, 2.4 is full cover, and the railing is 1.1 with its legs showing.
  */
  /**
   * One solid block, sitting ON the ground unless told otherwise.
   *
   * `y` defaults to half the height because that is what "put a wall here"
   * means and a box is centred on its origin — the alternative is every call
   * site doing the same division, and one of them getting it wrong.
   */
  const wall = (
    name: string,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color = STONE,
    y = h / 2
  ) =>
    b3dBox({
      meshName: name,
      x,
      y,
      z,
      width: w,
      height: h,
      depth: d,
      color,
      solid: 'on',
    })

  const line = -half * 0.35
  parts.push(
    wall('lowwall', -18, line, 11, 1.1, 0.6),
    wall('pillar-a', -4, line, 1.2, 2.4, 1.2, DARK_STONE),
    wall('pillar-b', 0, line, 1.2, 2.4, 1.2, DARK_STONE),
    // The bunker: two walls meeting, so the shelter is off to one side of the
    // threat rather than facing it.
    wall('bunker-a', 12, line - 2.5, 0.6, 2.2, 6, DARK_STONE),
    wall('bunker-b', 15, line + 0.2, 6, 2.2, 0.6, DARK_STONE)
  )

  /*
  THE RAILING, which is the teaching case and the reason `shelterFrom` measures
  from the ground UP. Same height and same distance as the low wall, and it
  shelters nothing, because you can be shot under it.
  */
  parts.push(
    // Top rail at 1.1 — the same height as the low wall, which is the whole
    // comparison. The posts hold it up and leave the gap you get shot through.
    wall('rail-top', 24, line, 7, 0.22, 0.3, METAL, 1.1),
    wall('rail-post-a', 21, line, 0.18, 1.1, 0.18, METAL),
    wall('rail-post-b', 24, line, 0.18, 1.1, 0.18, METAL),
    wall('rail-post-c', 27, line, 0.18, 1.1, 0.18, METAL)
  )

  /*
  THE CLIMB — three crates: a step, a mantle and a pull-up.

  0.4 is a stair you walk up without noticing, 0.9 is the band `mantle` exists
  for, and 1.6 was the "no" until the rig gained `ClimbUp_2m` and `climbReach`
  went to 2.2: it is now the tall climb, a pull-up over your own head. The
  refusal to watch is the tower beside the lifts.
  */
  parts.push(
    wall('crate-step', -14, 10, 1.6, 0.4, 1.6, CRATE),
    wall('crate-mantle', -12, 12.5, 1.6, 0.9, 1.6, CRATE),
    wall('crate-high', -10, 15, 1.6, 1.6, 1.6, CRATE),
    // …and one stack that gets you onto the catwalk, if you take them in order.
    wall('crate-stair-a', 6, 14, 2, 0.5, 2, CRATE),
    wall('crate-stair-b', 8.5, 15.5, 2, 1.1, 2, CRATE),
    // 2.0, not 1.7 — see the catwalk note below. Makes the last rise 0.6 like
    // the three before it, instead of a 0.9 lunge at the top of a staircase.
    wall('crate-stair-c', 11, 17, 2, 2.0, 2, CRATE)
  )

  /*
  THE CATWALK — a firing position with a drop off the end, which makes it a
  decision rather than a platform.
  */
  /*
  ⚠️ THE DECK STARTS AT x = 12, WHICH IS WHERE THE STAIRCASE ENDS.

  It used to be centred at 16 with a width of 12, so it spanned x 10→22 — and
  `crate-stair-c` spans 10→12. The top crate was ENTIRELY UNDERNEATH THE
  CATWALK. Standing on it put a 1.83m character's head inside the deck, with
  0.5m of headroom, and the mantle probe found a ledge at head height.

  Tonio: "the final step onto the catwalk was a bit odd. The character
  transitioned into wall climb for a second." It was doing its best with a
  character wedged into a ceiling.

  Centred at 18 now, so the deck runs 12→24 and its west face meets the crate's
  east face exactly: you step up 0.6m onto the edge with nothing overhead. The
  rail moves with it, because a rail that stays where the deck was is a rail in
  mid-air.
  */
  /*
  A REAL RAILING — a thin top rail with an open gap under it.

  You could walk straight through the old one — Tonio: "I was able to walk
  through the handrail on the catwalk." The cause turned out to be general
  rather than anything about this rail (Babylon's swept ellipsoid misses a
  collider much under half a metre tall), so it is fixed in `b3d-primitives`
  with an invisible collision proxy rather than worked around here.

  Which means this can stay a RAILING: a thin bar with air beneath it, that
  stops you walking off the edge and still lets a shot pass underneath. A solid
  parapet would have fixed the walking and been wrong about the shooting —
  Tonio again: "you should be able to shoot through the gap."

  One side only, deliberately: the south edge is open, because the doc above
  promises "something to fall off" and a fully fenced catwalk is a corridor.
  */
  parts.push(
    wall('catwalk-deck', 18, 17, 12, 0.4, 3.5, METAL, 2.4),
    wall('catwalk-rail', 18, 15.45, 12, 0.14, 0.14, METAL, 3.35),
    wall('catwalk-midrail', 18, 15.45, 12, 0.1, 0.1, METAL, 2.98)
  )
  /*
  STANCHIONS EVERY TWO METRES, because that is what a railing has.

  The first version had three posts 5.4m apart, which is a fence rather than a
  handrail — Tonio: "a real railing would have some supports so they would be
  collidable." Right, and at a realistic spacing they carry a good deal of the
  collision themselves: a 0.75m post clears the 0.7m the swept ellipsoid needs,
  so each one blocks on its own geometry with no proxy involved.

  The top rail's proxy still earns its place — it is what makes the SPAN between
  stanchions solid, which is exactly what the real rail does and what a gap
  between posts would otherwise not.
  */
  for (let i = 0; i <= 6; i++) {
    parts.push(
      wall(
        `catwalk-post-${i}`,
        12.3 + i * 1.9,
        15.45,
        0.12,
        0.75,
        0.12,
        METAL,
        2.98
      )
    )
  }

  /*
  THE TOWER — a tall block with a way up each side.

  West face: A RAMP, not a ladder of shelves. The first pass built the scramble
  out of staggered ledges on the theory that `mantle` already measures a ledge,
  so a face made of real ledges is climbable without the engine being told
  anything. That reasoning was fine and the result was not. Tonio: "the
  climbable surface shouldn't need shelves, I should just be able to spiderman
  up it, at least if [it] weren't vertical. And when I stepped onto the shelf I
  just got completely stuck."

  Both halves of that are right. A shelf is a place to get stuck — 0.9 m deep,
  with a wall behind and a drop in front, is a pocket the collision ellipsoid
  fits into and cannot leave. And a scramble made of discrete pulls is a
  staircase wearing a costume; it is not the continuous thing "climbable
  surface" describes.

  SO WHAT ANGLE IS ACTUALLY WALKABLE? The first answer here was 70°, derived
  from the ground snap: it probes `STEP_UP` (0.5 m) up and down each frame, a
  run at 5 m/s covers 8.3 cm per frame, and 70° only lifts you 23 cm in that
  distance — comfortably inside the probe. The arena was built at 70° on that
  basis and Tonio could not climb it: "And I can't climb the climbable wall :D".

  The arithmetic was right and the model was wrong, which is the more useful
  kind of mistake to write down. It asked how far the FEET rise per frame. But
  the feet never get there — the character is a swept ellipsoid 0.3 m in radius,
  so it touches the slope 0.3 m AHEAD of its origin, and on a slope that contact
  is already `0.3 · tan(θ)` above the ground:

  | face | contact height | verdict |
  | ---- | -------------- | ------- |
  | 45°  | 0.30 m | a walkable hill |
  | 55°  | 0.43 m | steep — a scramble, still inside the step |
  | 59°  | 0.50 m | exactly `STEP_UP`; the knife edge |
  | 70°  | 0.82 m | a wall. Measured: he stops dead 2 cm short and never rises |

  Above 59° the collider is blocked by geometry taller than a step, the ground
  snap finds only the floor beneath his origin (there is no ramp under it yet),
  and the two deadlock — he stands at the foot walking on the spot. That is a
  DERIVED limit, `atan(STEP_UP / ellipsoid radius)`, not a tuning choice, and it
  moves if either of those moves.

  So the face is **55°**, which leaves margin and is still far steeper than any
  staircase. What is still missing is everything ABOVE that line: MOBILITY-DESIGN
  wants 75° by default, 85° on rough material, past vertical with skills and
  gear, and wet/encumbrance moving it back down. None of those are reachable by
  walking geometry — they need a real climbing verb (hang on the wall, move on
  it, `Climb_Up/Down/Left/Right_Loop`) plus the surface-material registry. Until
  that exists a steeper face is not "hard to climb", it is a wall you bounce off,
  and shipping the regime that works beats faking the two that do not.
  */
  const towerX = -26
  const towerZ = 20
  const CLIMB_DEG = 55
  const towerH = 6
  // The run a 70° face needs to reach the top, and the slab length that spans it.
  const climbRun = towerH / Math.tan((CLIMB_DEG * Math.PI) / 180)
  const climbLen = Math.hypot(towerH, climbRun)
  parts.push(
    wall('tower', towerX, towerZ, 6, towerH, 6, DARK_STONE),
    b3dBox({
      meshName: 'tower-climb',
      // Centred on the midpoint of the slope: it meets the ground at the far
      // edge of the run and the tower's west face at the top.
      x: towerX - 3 - climbRun / 2,
      y: towerH / 2,
      z: towerZ,
      width: climbLen,
      // 0.8 m, deliberately over `MIN_SOLID_HEIGHT` — a thinner slab would earn
      // a solid proxy, and a proxy is an axis-aligned box that would stand the
      // ramp's collision volume back up straight.
      height: 0.8,
      depth: 4,
      // Positive rz carries local +X toward +Y, so the long axis climbs from
      // the low-x foot to the high-x top. The face you walk on is its top.
      rz: CLIMB_DEG,
      color: '#6b6256',
      solid: 'on',
    })
  )

  /*
  AND THREE LIFTS on the east face, which is the point of putting them together:
  they differ only in what ASKS them to move, so standing between them is the
  cheapest way to feel the difference.
  */
  const liftX = towerX + 4.2
  parts.push(
    b3dElevator({
      meshName: 'lift-cycle',
      x: liftX,
      y: 0.1,
      z: towerZ - 2.4,
      travel: 5.6,
      stops: 3,
      speed: 1.1,
      pause: 1.6,
      mode: 'cycle',
      color: '#6f7a86',
    }),
    b3dElevator({
      meshName: 'lift-pressure',
      x: liftX,
      y: 0.1,
      z: towerZ,
      travel: 5.6,
      stops: 2,
      speed: 1.3,
      pause: 0.6,
      mode: 'pressure',
      color: '#7d8a6f',
    }),
    b3dElevator({
      meshName: 'lift-switch',
      x: liftX,
      y: 0.1,
      z: towerZ + 2.4,
      travel: 5.6,
      stops: 2,
      speed: 1.6,
      pause: 0.8,
      mode: 'switch',
      color: '#8a6f7a',
    })
  )

  /*
  THE SWITCHES that call the third lift — ONE AT EACH END, which is the whole
  point rather than a nicety.

  A call button only at the bottom is a lift that strands you. Tonio: "I can't
  figure out how to activate the red elevator but it doesn't have a control that
  goes with it / up top." Both halves of that were real and they were separate
  faults: the reach was measured from the camera (see `b3d-interactive` → "Reach
  is measured from the PLAYER"), so the bottom switch did nothing at all; and
  even once it worked, riding up left you on a ledge with no way to send the
  platform back.

  So the post is a factory and there are two of them. Real lifts work this way
  for the same reason.

  `b3d-interactive` is the "touch a mesh" substrate, and the rule it enforces is
  worth the post existing: a press must START and END on the thing, within
  `reach`. So you walk up to it and press it, rather than shooting it from
  across the arena or brushing it on the way past.
  */
  const callSwitch = (name: string, x: number, z: number, base: number) => {
    parts.push(
      wall(`${name}-post`, x, z, 0.18, 1.1, 0.18, METAL, base + 0.55),
      wall(`${name}-head`, x, z, 0.42, 0.42, 0.2, '#d8b24a', base + 1.15),
      b3dInteractive({
        target: `${name}-head`,
        reach: 2.5,
        highlight: '#ffdd66',
        whenActivated: () => {
          const lift = document.querySelector(
            'tosi-b3d-elevator[mesh-name="lift-switch"]'
          ) as unknown as { call?: () => void } | null
          lift?.call?.()
        },
      })
    )
  }
  // At the foot of the lift, and on the tower top beside where it arrives.
  callSwitch('lift-switch-call-low', liftX + 1.9, towerZ + 2.4, 0)
  callSwitch('lift-switch-call-high', towerX + 2.4, towerZ + 2.4, towerH)

  /*
  THE POOL: water to swim in, deep enough to dive under, with a shelving ramp
  at one end so you can walk in slowly. The ramp is the point as much as the
  water: `isSwimming` carries hysteresis because a gently shelving beach is
  where a threshold flickers, and until now there was nowhere to test it.

  SUNK, NOT RAISED. A biped swims wherever it is below the water's surface,
  scene-wide, so the water has to sit below the ground everywhere else: the
  ground has a hole cut in it (`holes`), walled down to a floor. A raised tank
  would have put the whole arena under water.
  */
  if (pool) {
    const { x: px, z: pz, width: pw, depth: pd } = POOL
    const deep = 3.5
    const t = 0.5
    const side = (name: string, x: number, z: number, w: number, d: number) =>
      wall(name, x, z, w, deep, d, DARK_STONE, -deep / 2)
    // A shelving end: 22 degrees, from the west rim down to the floor.
    const SHELF_DEG = 22
    const run = deep / Math.tan((SHELF_DEG * Math.PI) / 180)
    const slab = 0.8
    parts.push(
      side('pool-n', px, pz + pd / 2 + t / 2, pw + 2 * t, t),
      side('pool-s', px, pz - pd / 2 - t / 2, pw + 2 * t, t),
      side('pool-w', px - pw / 2 - t / 2, pz, t, pd),
      side('pool-e', px + pw / 2 + t / 2, pz, t, pd),
      wall('pool-floor', px, pz, pw, t, pd, DARK_STONE, -deep - t / 2),
      b3dBox({
        meshName: 'pool-shelf',
        // Its TOP face runs from the rim (y 0) to the floor: the centre sits
        // half a slab below the slope's midpoint, measured square to it.
        x: px - pw / 2 + run / 2,
        y: -deep / 2 - slab / 2 / Math.cos((SHELF_DEG * Math.PI) / 180),
        z: pz,
        width: Math.hypot(deep, run),
        height: slab,
        depth: pd,
        // Negative: the long axis goes DOWN as x grows, away from the rim.
        rz: -SHELF_DEG,
        color: '#6b6256',
        solid: 'on',
      }),
      b3dWater({
        x: px,
        z: pz,
        y: -0.3,
        // Square, and a little bigger than the hole: the rest is under the ground.
        waterSize: Math.max(pw, pd) + 2,
        twoSided: true,
      })
    )
  }

  /*
  TARGETS, placed so that shooting them MOVES you: some in the open, some behind
  the cover line, one on the catwalk. A range where every target is visible from
  the spawn point tests the gun and nothing else.
  */
  const spots: Array<[number, number, number]> = [
    [-20, 1.4, -30],
    [-8, 1.4, -32],
    [4, 1.4, -31],
    [16, 1.4, -29],
    [-16, 1.4, -12],
    [2, 1.4, -14],
    [16, 3.2, 17],
    [-12, 1.4, 14],
    [24, 1.4, -20],
    [-26, 1.4, -6],
    [10, 1.4, -24],
    [28, 1.4, 4],
  ]
  for (let i = 0; i < Math.min(targets, spots.length); i++) {
    const [x, y, z] = spots[i]
    parts.push(
      b3dDestroyable({
        meshName: `target#${i + 1}`,
        x,
        y,
        z,
        size: 0.55,
        color: '#c2552f',
      })
    )
  }

  return parts
}
