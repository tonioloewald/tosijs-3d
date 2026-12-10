# bar-menu

**A button on the system bar that is a menu.** Press it and a short list
drops from that button, just under the bar, a notch on its top edge pointing
at the button; pick one and the list closes. It is the select you would
put in a panel, one press shorter, and the same flat and in a headset. The
camera mode of [inspect-view](/inspect-view/) uses one to pick its view:
`viewMenu(inspect)`.

```js
import { b3d, barMenu, b3dLight, b3dGround } from 'tosijs-3d'

const weather = barMenu({
  icon: 'sun',
  title: 'Weather',
  options: [
    { value: 'clear', icon: 'sun' },
    { value: 'cloudy', icon: 'cloud' },
    { value: 'storm', icon: 'cloudLightning' },
  ],
  layout: 'list',
  value: 'clear',
  handleChange: (v) => console.log(v),
})
preview.append(
  b3d(
    { xrPassthrough: 'offer' },
    b3dLight({ intensity: 1 }),
    b3dGround({ width: 20, height: 20, texture: 'checker', textureTiles: 10 }),
    weather
  )
)
```
```css
tosi-b3d { width: 100%; height: 100%; }
```

It returns the `<tosi-b3d-panel>`: put it in the scene to show the button,
take it out to hide it. `menu.value` reads or sets the choice (the list marks
it). When the chosen option has an icon, the button wears it, so the bar
shows the weather without opening the menu; otherwise it shows the menu's own
`icon`.

## A menu of actions

An option can be an action, not a choice (`handleSelect`, with a tick when
`checked`), a submenu (`items`, opened by a press, beside the list level with
the row that opened it, lifted to end no lower than that list; the lists are all one surface,
so in a headset there is no gap to aim across), a
rule (`separator: true`) or `disabled`. `options` may be a function, read each
time the menu opens, so a list of saved things is always current. The
character builder's **Character** menu is one:

```
barMenu({
  icon: 'character',
  title: 'Character',
  options: () => [
    { label: 'Select', items: () => saved.map((n) => ({ label: n, checked: n === current, handleSelect: () => load(n) })) },
    { label: 'Save', handleSelect: save },
    { separator: true },
    { label: 'Export JSON', handleSelect: exportJson },
  ],
})
```

A menu that fronts a panel (the panel has `barButton: 'off'` and the menu's
first item opens it, as the character builder's **Animation** menu does with
Playback controls) names it as `panel`: holding the menu's button then brings
that panel home and opens it, as holding a panel's own button does.

## Tools that stay lit, and one-press actions

Not every button on the bar opens something. `barTools` is a group of modal
tools, one button each: a press makes it the tool, and it stays lit while it
is (`aria-pressed`, drawn lit on the bar flat and in a headset, ticked in the
system ring). `barAction` is a button that just does something (undo): it
fires and nothing stays lit. The bar shows them in the order they are in the
scene, so put a tool group first, then the panels.

```
const tools = barTools({
  tools: [
    { value: 'select', icon: 'mousePointer', title: 'Select' },
    { value: 'insert', icon: 'plus', title: 'Insert' },
    { value: 'pan', icon: 'move', title: 'Pan' },
  ],
  value: 'select',
  handleChange: (tool) => editor.setTool(tool),
})
scene.append(...tools.buttons, barAction({ icon: 'rotateCcw', title: 'Undo', handleClick: undo }))
tools.value = 'pan' // from code: lights Pan, without calling handleChange
```

Each is a `<tosi-b3d-panel>` with a `whenPressed` callback and a `pressed`
flag, which a page can also set on its own.

`layout: 'list'` draws a row per option, its icon beside its caption; by
default a menu whose options all have icons is a toolbar of icons instead.
`viewMenu` uses the list, so "front" is not mistaken for "back".
