import { describe, test, expect, beforeAll, afterAll } from 'bun:test'
import { Window } from 'happy-dom'

let barMenu: typeof import('./bar-menu.js').barMenu
// happy-dom's elements take only its own events: Bun's are swapped out for
// this file and put back after it.
const g = globalThis as any
const bunEvents = { Event: g.Event, CustomEvent: g.CustomEvent }
afterAll(() => Object.assign(g, bunEvents))

beforeAll(async () => {
  const win = new Window() as any
  g.Event = win.Event
  g.CustomEvent = win.CustomEvent
  g.window ??= win
  for (const k of Object.getOwnPropertyNames(win)) {
    try {
      g[k] ??= win[k]
    } catch {
      /* off-document getters */
    }
  }
  ;({ barMenu } = await import('./bar-menu.js'))
})

const ROW = 36
const PAD = 6
/** Press and release on list row `i` (rows below separators shift: pass y). */
const tap = (menu: any, y: number) => {
  menu.svg.handlePointer('down', 40, y)
  menu.svg.handlePointer('up', 40, y)
}
const rowY = (i: number) => PAD + i * ROW + ROW / 2

describe('barMenu', () => {
  test('a select: picking an option sets the value and calls handleChange', () => {
    const picked: string[] = []
    const m: any = barMenu({
      icon: 'sun',
      title: 'Weather',
      options: ['clear', 'cloudy', 'storm'],
      handleChange: (v) => picked.push(v),
    })
    expect(m.value).toBe('clear')
    tap(m, rowY(2))
    expect(picked).toEqual(['storm'])
    expect(m.value).toBe('storm')
  })

  test('an action runs and leaves the value alone', () => {
    let ran = 0
    const m: any = barMenu({
      icon: 'character',
      title: 'Character',
      options: [{ label: 'Save', handleSelect: () => ran++ }],
    })
    tap(m, rowY(0))
    expect(ran).toBe(1)
  })

  // The top list is LIST_WIDTH (168) wide for short captions; a submenu
  // starts after a 4-unit gap.
  const SUB_X = 168 + 4 + 40
  const tapAt = (menu: any, x: number, y: number) => {
    menu.svg.handlePointer('down', x, y)
    menu.svg.handlePointer('up', x, y)
  }

  test('a submenu opens beside the list, lifted to end with it', () => {
    let loaded = ''
    const m: any = barMenu({
      icon: 'character',
      title: 'Character',
      options: [
        { label: 'Save', handleSelect: () => {} },
        {
          label: 'Select',
          items: () => [
            { label: 'Ada', handleSelect: () => (loaded = 'Ada') },
            { label: 'Bo', handleSelect: () => (loaded = 'Bo') },
          ],
        },
      ],
    })
    const top = m.svg
    tap(m, rowY(1))
    expect(m.svg).not.toBe(top) // a new shape is a new SVG
    // Both lists show: the top one is still there beside it.
    expect(m.svg.textContent).toContain('Save')
    expect(m.svg.textContent).toContain('Ada')
    // Two rows beside two rows: lifted to the top, so Bo is the second row
    // (level with its opener, it would have hung below the list).
    tapAt(m, SUB_X, rowY(1))
    expect(loaded).toBe('Bo')
  })

  test('the list swapped out cannot paint over the submenu or act', () => {
    const m: any = barMenu({
      icon: 'character',
      title: 'Character',
      options: [{ label: 'Select', items: ['Ada', 'Bo'] }],
    })
    const top = m.svg
    tap(m, rowY(0))
    // The panel tells the old SVG its gesture ended as it swaps.
    top.handlePointer('leave', 0, 0)
    expect(m.svg.textContent).toContain('Ada')
    top.handlePointer('down', 40, rowY(0))
    top.handlePointer('up', 40, rowY(0))
    expect(m.svg.textContent).toContain('Ada')
  })

  test('submenus cascade, and a press on the open one closes it', () => {
    const m: any = barMenu({
      icon: 'animation',
      title: 'Animation',
      options: [
        {
          label: 'More',
          items: [
            { label: 'Pistol', items: ['Pistol_Aim', 'Pistol_Shoot'] },
            { label: 'Sword', items: ['Sword_Slash'] },
          ],
        },
      ],
    })
    tap(m, rowY(0))
    tapAt(m, SUB_X, rowY(0)) // Pistol: a third list
    expect(m.svg.textContent).toContain('Pistol_Shoot')
    // Sword in the middle list swaps the third.
    tapAt(m, SUB_X, rowY(1))
    expect(m.svg.textContent).toContain('Sword_Slash')
    expect(m.svg.textContent).not.toContain('Pistol_Shoot')
    // More again: everything beside the top list closes.
    tap(m, rowY(0))
    expect(m.svg.textContent).not.toContain('Sword')
  })

  test('separators and disabled rows are not pickable', () => {
    let ran = 0
    const m: any = barMenu({
      icon: 'character',
      title: 'Character',
      options: [
        { label: 'Rename', disabled: true, handleSelect: () => ran++ },
        { separator: true },
        { label: 'Export', handleSelect: () => ran++ },
      ],
    })
    tap(m, rowY(0))
    expect(ran).toBe(0)
    tap(m, PAD + ROW + 5) // the rule
    expect(ran).toBe(0)
    tap(m, PAD + ROW + 11 + ROW / 2) // Export, below the 11-unit rule
    expect(ran).toBe(1)
  })

  test('options as a function are read when the menu opens', () => {
    let saved = ['Ada']
    const m: any = barMenu({
      icon: 'character',
      title: 'Character',
      layout: 'list',
      options: () => saved.map((n) => ({ label: n, handleSelect: () => {} })),
    })
    expect(m.svg.textContent).toContain('Ada')
    saved = ['Ada', 'Bo']
    m.dispatchEvent(new CustomEvent('paneltoggle', { detail: { open: true } }))
    expect(m.svg.textContent).toContain('Bo')
  })

  test('every option with an icon: a toolbar, unless the layout says list', () => {
    const opts = [
      { value: 'front', icon: 'bipedFront' },
      { value: 'back', icon: 'bipedBack' },
    ]
    const tool: any = barMenu({ icon: 'camera', title: 'View', options: opts })
    const list: any = barMenu({
      icon: 'camera',
      title: 'View',
      options: opts,
      layout: 'list',
    })
    // A toolbar is one row; a list is a row per option (and the notch, 6).
    expect(Number(tool.svg.getAttribute('height'))).toBe(PAD * 2 + 44 + 6)
    expect(Number(list.svg.getAttribute('height'))).toBe(PAD * 2 + 2 * ROW + 6)
    expect(list.svg.textContent).toContain('front')
  })

  test('a notch on its top edge points at its button: the middle, or where the scene says', () => {
    const menu: any = barMenu({
      icon: 'camera',
      title: 'View',
      options: ['front', 'back'],
      layout: 'list',
    })
    const tip = () => {
      const rim = menu.svg.querySelector('path[data-w3d-rim]')
      const m = /L ([\d.]+) -[\d.]+/.exec(rim?.getAttribute('d') ?? '')
      return m == null ? null : Number(m[1])
    }
    const w = Number(menu.svg.getAttribute('width'))
    expect(tip()).toBe(w / 2)
    menu.pointFrom(40)
    expect(tip()).toBe(40)
    menu.pointFrom(null)
    expect(tip()).toBe(w / 2)
  })
})

describe('a bar menu with no room across (a phone)', () => {
  const deep = () =>
    barMenu({
      icon: 'animation',
      title: 'Animation',
      layout: 'list',
      options: [
        { label: 'Idle' },
        {
          label: 'Weapons',
          items: [
            { label: 'Pistol', items: ['Pistol_Aim', 'Pistol_Shoot'] },
            { label: 'Sword', items: ['Sword_Slash'] },
          ],
        },
      ],
    }) as any
  const words = (m: any) =>
    [...m.svg.querySelectorAll('text')].map((t: any) => t.textContent)
  const wide = (m: any) => m.svg.viewBox.baseVal.width
  /** Press and release on the row that says `label`, wherever it is drawn. */
  const pick = (m: any, label: string) => {
    const t = ([...m.svg.querySelectorAll('text')] as any[]).find(
      (n) => n.textContent === label
    )
    if (t == null) throw new Error(`no row says ${label}`)
    let x = Number(t.getAttribute('x')) + 10
    let y = Number(t.getAttribute('y')) - 6
    for (let n = t.parentNode; n && n !== m.svg; n = n.parentNode) {
      const at = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(
        n.getAttribute?.('transform') ?? ''
      )
      if (at) {
        x += Number(at[1])
        y += Number(at[2])
      }
    }
    m.svg.handlePointer('down', x, y)
    m.svg.handlePointer('up', x, y)
  }

  test('with room, lists cascade as they always did', () => {
    const m = deep()
    pick(m, 'Weapons')
    expect(wide(m)).toBeGreaterThan(330)
    expect(words(m)).toContain('Idle')
    expect(words(m)).toContain('Pistol')
    pick(m, 'Pistol')
    // Three lists side by side, and no way back: none is needed.
    expect(wide(m)).toBeGreaterThan(500)
    expect(words(m)).toContain('Idle')
    expect(words(m)).toContain('Pistol_Shoot')
    expect(words(m)).not.toContain('◂')
    expect(m.firstWidth).toBe(168)
  })

  test('two lists fit a phone; the third takes the place of the first', () => {
    const m = deep()
    m.maxWidth = 374 // a 390 px screen, less a margin each side
    pick(m, 'Weapons') // two lists, 340 across
    expect(wide(m)).toBeLessThanOrEqual(374)
    expect(words(m)).toContain('Idle')
    // Pistol, in the second list: three lists are 512 across, so the first
    // is left out and the second has a way back, named for what opened it.
    pick(m, 'Pistol')
    expect(wide(m)).toBeLessThanOrEqual(374)
    const shown = words(m)
    expect(shown).not.toContain('Idle')
    expect(shown.slice(0, 2)).toEqual(['◂', 'Weapons'])
    expect(shown).toContain('Sword')
    expect(shown).toContain('Pistol_Shoot')
  })

  test('the way back shows the list before, and picking still works', () => {
    const picked: string[] = []
    const m: any = barMenu({
      icon: 'animation',
      title: 'Animation',
      layout: 'list',
      options: [
        { label: 'Idle' },
        {
          label: 'Weapons',
          items: [
            {
              label: 'Pistol',
              items: [
                { label: 'Aim', handleSelect: () => picked.push('Aim') },
                { label: 'Shoot', handleSelect: () => picked.push('Shoot') },
              ],
            },
            { label: 'Sword', handleSelect: () => picked.push('Sword') },
          ],
        },
      ],
    })
    m.maxWidth = 374
    pick(m, 'Weapons')
    pick(m, 'Pistol') // the first list goes
    expect(words(m).slice(0, 2)).toEqual(['◂', 'Weapons'])
    // A choice in the last list.
    pick(m, 'Shoot')
    expect(picked).toEqual(['Shoot'])
    // Open it again, go down, and back: the first list is there again, and
    // Pistol's list is gone.
    m.dispatchEvent(new CustomEvent('paneltoggle', { detail: { open: true } }))
    pick(m, 'Weapons')
    pick(m, 'Pistol')
    pick(m, 'Weapons') // the way back is named for what opened this list
    const back = words(m)
    expect(back).toContain('Idle')
    expect(back).toContain('Pistol')
    expect(back).not.toContain('Aim')
    expect(back).not.toContain('◂')
    // A row of the list with the way back above it is still its own row.
    pick(m, 'Pistol')
    pick(m, 'Sword')
    expect(picked).toEqual(['Shoot', 'Sword'])
  })

  test('one list alone is never left out, however little room there is', () => {
    const m = deep()
    m.maxWidth = 100
    pick(m, 'Weapons') // only its list fits
    const shown = words(m)
    expect(shown.slice(0, 2)).toEqual(['◂', 'Weapons'])
    expect(shown).toContain('Pistol')
    expect(shown).not.toContain('Idle')
  })
})
