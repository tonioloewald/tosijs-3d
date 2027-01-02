import { beforeAll, describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'

let systemBar: typeof import('./system-bar.js').systemBar
let barOverflow: typeof import('./system-bar.js').barOverflow
let barRoom: typeof import('./system-bar.js').barRoom
let ATTENTION_FILL = ''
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
  // happy-dom's own, or its dispatchEvent rejects Bun's (the hold event).
  g.Event = win.Event
  g.CustomEvent = win.CustomEvent
  ;({ systemBar, barOverflow, barRoom, ATTENTION_FILL } = await import(
    './system-bar.js'
  ))
})

const button = (opts: { hidden?: boolean; disabled?: boolean } = {}) => {
  const b = document.createElement('button') as HTMLButtonElement
  b.hidden = !!opts.hidden
  b.disabled = !!opts.disabled
  let clicks = 0
  b.addEventListener('click', () => clicks++)
  return { b, clicks: () => clicks }
}
// Button i's centre in the toolbar's own units.
const at = (i: number) => [7 + i * 43 + 20, 27] as const

describe('systemBar mirrors HTML buttons', () => {
  test('only the buttons that show are drawn, and a press clicks the right one', () => {
    const a = button(),
      hidden = button({ hidden: true }),
      c = button()
    const bar = systemBar([a.b, hidden.b, c.b])
    expect(bar.count).toBe(2)
    const hp = (bar.svg as any).handlePointer
    hp('down', ...at(1))
    hp('up', ...at(1))
    expect(c.clicks()).toBe(1)
    expect(a.clicks()).toBe(0)
    bar.dispose()
  })
  test('says where each shown button is drawn, so a menu can open under it', () => {
    const a = button(),
      hidden = button({ hidden: true }),
      c = button()
    const bar = systemBar([a.b, hidden.b, c.b])
    // The second SHOWN button: the hidden one takes no place.
    expect(bar.buttonCentre(a.b)).toBe(at(0)[0])
    expect(bar.buttonCentre(c.b)).toBe(at(1)[0])
    expect(bar.buttonCentre(hidden.b)).toBeNull()
    expect(bar.buttonCentre(button().b)).toBeNull()
    bar.dispose()
  })

  test('an icon is never nameless: the button title rides along as <title>', async () => {
    const a = button(),
      b = button()
    a.b.title = 'Inventory'
    const bar = systemBar([a.b, b.b])
    const names = () =>
      [...bar.svg.querySelectorAll('title')].map((t) => t.textContent)
    expect(names()).toEqual(['Inventory'])
    b.b.setAttribute('aria-label', 'Enter VR')
    await new Promise((r) => setTimeout(r, 0))
    expect(names()).toEqual(['Inventory', 'Enter VR'])
    bar.dispose()
  })
  test('a disabled button is drawn but ignores a press', () => {
    const a = button({ disabled: true })
    const bar = systemBar([a.b])
    const hp = (bar.svg as any).handlePointer
    hp('down', ...at(0))
    hp('up', ...at(0))
    expect(a.clicks()).toBe(0)
    bar.dispose()
  })
  test('a press that ends on another button is not a click', () => {
    const a = button(),
      c = button()
    const bar = systemBar([a.b, c.b])
    const hp = (bar.svg as any).handlePointer
    hp('down', ...at(0))
    hp('up', ...at(1))
    expect(a.clicks() + c.clicks()).toBe(0)
    bar.dispose()
  })

  test('a button styled away (display: none) is not drawn, and is drawn again when shown', async () => {
    const a = button(),
      b = button()
    document.body.append(a.b, b.b)
    b.b.style.display = 'none'
    const bar = systemBar([a.b, b.b])
    expect(bar.count).toBe(1)
    b.b.style.display = ''
    await new Promise((r) => setTimeout(r, 0))
    expect(bar.count).toBe(2)
    bar.dispose()
    a.b.remove()
    b.b.remove()
  })

  test('a button asking for attention is drawn in the attention fill, and back when it stops', async () => {
    const a = button()
    const bar = systemBar([a.b])
    const lit = () => bar.svg.outerHTML.includes(ATTENTION_FILL)
    expect(lit()).toBe(false)
    a.b.setAttribute('data-attention', '')
    await new Promise((r) => setTimeout(r, 0))
    expect(lit()).toBe(true)
    a.b.removeAttribute('data-attention')
    await new Promise((r) => setTimeout(r, 0))
    expect(lit()).toBe(false)
    bar.dispose()
  })
})

describe('systemBar press and hold', () => {
  test('held past HOLD_MS, the button gets systemhold and no click', async () => {
    const { HOLD_MS } = await import('./system-bar.js')
    const one = button()
    let holds = 0
    one.b.addEventListener('systemhold', () => holds++)
    const bar = systemBar([one.b])
    const h = (bar.svg as any).handlePointer
    h('down', ...at(0))
    await new Promise((r) => setTimeout(r, HOLD_MS + 50))
    h('up', ...at(0))
    expect(holds).toBe(1)
    expect(one.clicks()).toBe(0)
    bar.dispose()
  })
  test('a quick press is a click, and sliding off cancels the hold', async () => {
    const { HOLD_MS } = await import('./system-bar.js')
    const one = button()
    let holds = 0
    one.b.addEventListener('systemhold', () => holds++)
    const bar = systemBar([one.b])
    const h = (bar.svg as any).handlePointer
    h('down', ...at(0))
    h('up', ...at(0))
    h('down', ...at(0))
    h('move', 400, 400)
    await new Promise((r) => setTimeout(r, HOLD_MS + 50))
    expect(one.clicks()).toBe(1)
    expect(holds).toBe(0)
    bar.dispose()
  })
})

describe('barOverflow: which buttons a bar with too little room shows', () => {
  const none = (n: number) => Array.from({ length: n }, () => false)

  test('they all show when they fit', () => {
    expect(barOverflow(none(5), 5)).toEqual({
      shown: [0, 1, 2, 3, 4],
      rest: [],
      moreAt: -1,
    })
    expect(barOverflow(none(3), Infinity).rest).toEqual([])
  })

  test("a native tab bar's rule: the first four, then More", () => {
    expect(barOverflow(none(7), 5)).toEqual({
      shown: [0, 1, 2, 3],
      rest: [4, 5, 6],
      moreAt: 4,
    })
  })

  test('kept buttons stay, and More stands where the first lost one was', () => {
    // The owl, four panels, Enter VR, full screen; room for five.
    const keep = [true, false, false, false, false, true, false]
    expect(barOverflow(keep, 5)).toEqual({
      // The owl, two panels, [More], Enter VR.
      shown: [0, 1, 2, 5],
      rest: [3, 4, 6],
      moreAt: 3,
    })
  })

  test('with more kept than there is room, the first of them stay', () => {
    expect(barOverflow([true, true, true, true], 3)).toEqual({
      shown: [0, 1],
      rest: [2, 3],
      moreAt: 2,
    })
  })

  test('room for one is More alone', () => {
    expect(barOverflow(none(3), 1)).toEqual({
      shown: [],
      rest: [0, 1, 2],
      moreAt: 0,
    })
  })
})

describe('a bar with more buttons than room', () => {
  const setup = (n: number, fit: number) => {
    const made = Array.from({ length: n }, () => button())
    const more = button()
    let room = fit
    let asked = 0
    const told: number[] = []
    const bar = systemBar(
      made.map((m) => m.b),
      {
        fit: () => room,
        more: () => {
          asked++
          return more.b
        },
        handleOverflow: (rest) => told.push(rest.length),
      }
    )
    return {
      bar,
      made,
      more,
      told,
      asked: () => asked,
      setRoom: (r: number) => {
        room = r
      },
    }
  }

  test('shows the ones that fit and More in place of the first that did not', () => {
    const { bar, made, more, told } = setup(7, 5)
    expect(bar.count).toBe(5)
    expect(bar.overflow).toEqual([made[4].b, made[5].b, made[6].b])
    expect(told).toEqual([3])
    // More is the fifth button drawn, and a press on it is its click.
    expect(bar.buttonCentre(more.b)).toBe(at(4)[0])
    expect(bar.buttonCentre(made[5].b)).toBeNull()
    const hp = (bar.svg as any).handlePointer
    hp('down', ...at(4))
    hp('up', ...at(4))
    expect(more.clicks()).toBe(1)
    bar.dispose()
  })

  test('More is not asked for, or drawn, while everything fits', () => {
    const { bar, more, asked, told } = setup(4, 5)
    expect(bar.count).toBe(4)
    expect(asked()).toBe(0)
    expect(bar.buttonCentre(more.b)).toBeNull()
    expect(bar.overflow).toEqual([])
    expect(told).toEqual([])
    bar.dispose()
  })

  test('a kept button stays on the bar', () => {
    const made = Array.from({ length: 7 }, () => button())
    // The last one (Enter VR, say) stays whatever else has to go.
    made[6].b.setAttribute('data-bar-keep', '')
    const bar = systemBar(
      made.map((m) => m.b),
      { fit: () => 5, more: () => button().b }
    )
    expect(bar.overflow).toEqual([made[3].b, made[4].b, made[5].b])
    // Three that fit, More, then the kept one in the fifth place.
    expect(bar.buttonCentre(made[6].b)).toBe(at(4)[0])
    bar.dispose()
  })

  test('more room, and refit draws them again; none left over, More goes', () => {
    const { bar, made, more, told, setRoom } = setup(7, 5)
    expect(bar.refit()).toBe(false)
    setRoom(6)
    expect(bar.refit()).toBe(true)
    expect(bar.overflow).toEqual([made[5].b, made[6].b])
    setRoom(7)
    expect(bar.refit()).toBe(true)
    expect(bar.count).toBe(7)
    expect(bar.buttonCentre(more.b)).toBeNull()
    expect(told).toEqual([3, 2, 0])
    bar.dispose()
  })

  test('More asks for a look when a button under it does', async () => {
    const { bar, made } = setup(7, 5)
    const fills = () =>
      [...bar.svg.querySelectorAll('g > rect')].map((r) =>
        r.getAttribute('fill')
      )
    expect(fills()).not.toContain(ATTENTION_FILL)
    // The last button is under More.
    made[6].b.setAttribute('data-attention', '')
    await new Promise((r) => setTimeout(r, 0))
    // More is the fifth drawn.
    expect(fills()[4]).toBe(ATTENTION_FILL)
    expect(fills().filter((f) => f === ATTENTION_FILL).length).toBe(1)
    made[6].b.removeAttribute('data-attention')
    await new Promise((r) => setTimeout(r, 0))
    expect(fills()).not.toContain(ATTENTION_FILL)
    bar.dispose()
  })

  test('a hidden button takes no room, so one fewer is left out', () => {
    const made = Array.from({ length: 6 }, (_, i) => button({ hidden: i === 1 }))
    const bar = systemBar(
      made.map((m) => m.b),
      { fit: () => 5, more: () => button().b }
    )
    // Five show: they fit.
    expect(bar.count).toBe(5)
    expect(bar.overflow).toEqual([])
    bar.dispose()
  })
})

describe('barRoom: how many buttons a bar has room for', () => {
  test('a bar of n buttons is exactly wide enough for n', () => {
    for (const n of [1, 3, 8]) {
      const made = Array.from({ length: n }, () => button())
      const bar = systemBar(made.map((m) => m.b))
      const wide = bar.svg.viewBox.baseVal.width
      expect(barRoom(wide)).toBe(n)
      expect(barRoom(wide - 1)).toBe(n - 1)
      bar.dispose()
    }
  })
  test('a phone held upright has room for eight', () => {
    expect(barRoom(390 - 16)).toBe(8)
    expect(barRoom(0)).toBe(0)
  })
})
