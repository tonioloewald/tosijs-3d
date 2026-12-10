# view-comfort

In a headset, panels are laid out inside the view and fold to a tab at its
edge (see edge-tab). How far out of view a panel may go before it folds, and
where the edge of the view is, are the person's to set, because the view a
headset reports is where it draws, which is not quite what a person sees
comfortably: the bottom of the lens is hard to look at, and at the sides one
eye still sees past where both eyes do.

- **fold**: how much of a panel, as a percentage of it, may be out of view
  before it folds (50 by default: a panel stays open until its middle leaves
  the view, so glancing past it does not fold it).
- **sides**: degrees added to the view on the left and the right (0 by
  default).
- **top**: degrees added at the top (-18 by default). The system bar sits at
  the top of the view, so this is also where the bar is: about 20° up on a
  Quest 3, whose lens reaches 44°.

No edge goes past what either eye draws (the top and bottom of the lens, and
at the sides each eye's outer edge), whatever the number says.
- **bottom**: degrees added at the bottom (-10 by default: the layout keeps
  panels higher, and one low in the view folds sooner).

For the three edges, a positive number gives more room and a negative one
less. In a headset, the settings panel's header has a **Headset view** button
(the corners icon). It shows the view as a box ahead of you, the rest dimmed
and the headset's own edges as thin lines, and you drag the box's edges to
where you see comfortably (the left and right move together). A card in the
middle sets the fold point. A change shows at once, on the edge tabs, the
system bar and where system panels are laid out, and is kept only when you
press **Save**. **Cancel** (or leaving the session) puts back what you had,
and **Restore defaults** shows the defaults, kept on Save. The box holds still
where you were looking when it opened: turn your head to reach an edge at the
side, then look at the card to judge it. **Face this way** turns the box, and
the scene's headset UI, to where you are facing now (the settings panel's
re-seat).

The setting belongs to the person, not the page: it is kept in this browser
for the whole site (localStorage), so it follows them from scene to scene.
Only what they changed is kept, so the defaults still reach the rest.

```javascript
import { viewComfort, setViewComfort } from 'tosijs-3d/view-comfort'

setViewComfort({ bottom: -15 })
viewComfort() // { fold: 50, sides: 0, top: -18, bottom: -15 }
```

`editViewComfort()` is the editor's way in: an edit whose `set` and
`restoreDefaults` show at once (in `viewComfort()` and to every listener),
`save` keeps and `cancel` puts back. Nothing is stored until `save`.

`comfortView(view, comfort)` applies the edges to a view given as tangents
(an edge-tab `TangentBounds`); `onViewComfort(cb)` is told of each change and
returns a function that stops it.
