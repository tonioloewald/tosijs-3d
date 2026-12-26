# Library browser

Search Tonio's creatures, bipeds and props, turn each model round, play its clips,
and download it.

```js
import { libraryBrowser } from 'tosijs-3d/library-browser'
import { tosiSelect } from 'tosijs-ui'

preview.closest('tosi-example')?.style.setProperty('--tosi-example-height', '780px')
preview.append(libraryBrowser({ select: tosiSelect }))
```

In a page of your own, say where the library is:

```javascript
document.body.append(libraryBrowser({ base: 'https://your-site.example/library' }))
```

The CDN lets browsers on tosijs.net and localhost read the library, and no other
site, so a published page needs its own copy: host a folder holding
`tonio/creatures/`, `tonio/bipeds/` and `tonio/props/` (each with its
`catalogue.json` and the files it names, with credit as their licence asks), and
give that folder as `base`. While you develop on localhost,
`base: 'https://cdn.tosijs.net'` works as it is.

`libraryBrowser({ base, section, select })`: `base` is where the library is (default:
`assetUrl`'s base, which is your own site unless you called `setAssetBase`; the doc site
points it at cdn.tosijs.net), `section` the section to
open on (default: all), `select` the element creator for the two menus (tosijs-ui's
`tosiSelect` here: options as `{ caption, value }`, a `value`, a `change` event; the
library does not depend on tosijs-ui), a plain `<select>` without it. To review a local
copy before it is published, put `?library=http://127.0.0.1:8099/assets` in the page's
address (this machine, or tosijs.net over https). The data is
[library-catalogue](/library-catalogue/).

**Pose** (the skeleton button on the view's bar, for a rigged subject): show how a
clip should look instead of describing it. It pauses the clip and draws the
skeleton, a dot at every joint; drag a dot to correct the frame
([pose-editor](/pose-editor/)): **reach** moves a joint and the bones above it
follow (two, or as many as **reach bones** says, never past where the limb meets
the body), **bend** swings an elbow or knee with both ends held, **turn** turns the
bone above the dot. With **mirror** on, a drag on one side moves the other side's
bones the same way; **across** does on the other side what your drag did on
this one: the same joint goes to the same place, mirrored, by bending as many bones
as **reach bones** says (for a whole wing: its fingertip, and all of them). In bend
and turn it copies the bones those drags turn.
Pointing at a dot colours what a drag on it would move, and the joint last
pressed has arrows to move it along one axis (a click on empty space, or
Escape, lets go of it). A wing's feathers and other bones a pose seldom needs are
small and faint until you point at them, and the feathers sweep back by themselves as
you fold the arm. A correction belongs to ONE frame of the clip: play on, or scrub
away, and the clip is as it was; **corrected** goes back to the frames you changed,
one after another. They are kept while the page is open, for each subject: pick
another and come back, and Pose opens on the last frame you corrected. On the dev site **Send to Claude** posts
them, with a line of text, to the dev server's debug sink (`bun run pose-notes`
reads them back); **Copy** gives the same JSON anywhere.
