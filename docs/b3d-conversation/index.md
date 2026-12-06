# b3d-conversation

**Talk to someone in the scene.** Nest it in a `<tosi-b3d-biped>` and give it
a [[conversation]] script; `start(player)` begins the talk. The speaker turns
to face you and talks (UAL's talking loop) or gestures while a line plays,
the line appears in a speech balloon over its head, your replies appear in the
balloon as its line nears its end, and your character's own line goes in a
balloon over you. Pick a reply with the pointer (flat or a controller in a
headset), its number key, or on a gamepad the D-pad and **B**. Walk away and the talk ends: you are never held
in place.

```javascript
import { b3dBiped, b3dConversation, ualAnimationStates } from 'tosijs-3d'

const talk = b3dConversation()
talk.script = shopScript // see [[conversation]]
talk.host = {
  has: (kind, qty) => count(kind) >= qty,
  give: (kind, qty) => addToBag(kind, qty), // null, or why not
  take: (kind, qty) => takeFromBag(kind, qty),
  trade: (done) => openShop(done), // the talk resumes when it closes
}
const keeper = b3dBiped({ url, animationStates: ualAnimationStates() }, talk)
// when the player presses interact at the counter:
talk.start(hero)
```

A line's `gesture` is one of the biped's states (`yes`, `no`, `give`, `show`,
`surprise`, `foldArms` in `ualAnimationStates`), or any state you add; without
one the speaker talks for the line's length. A line with `audio` plays it (a
URL) and lasts as long as it; a line without one is spoken by the browser
with `voice` on (see [[speech]]). Recordings are fetched once the scene is
showing and play through the page's audio once a touch or key has started it
(an iPhone starts audio only inside that event, so every line plays there
too, and with the ringer on silent, as a video's sound does). The speaker's
recorded lines are heard from its mouth (`spatial`): off to the side as you
turn, quieter as you step back, and in a headset from where the speaker
stands. While a trade is open the balloons are hidden.
A balloon hangs in the world but is drawn over it (the UI layer), so a head,
a counter or a wall between you and it never cuts through it. On a screen it
stays in view, below the system bar: with no room above the speaker it comes
down beside the head, its tail turned to the speaker. Lines that follow one
another leave a short pause (the script's `pause`, see [[conversation]]).
A speaker that is busy (an [[b3d-npc]] walking about) stops to talk and goes
back to what it was doing when the talk ends.

| Attribute | Default | Description |
| --- | --- | --- |
| `reach` | `4` | Metres: walk further than this from the speaker and the talk ends |
| `balloonWidthDeg` | `26` | The balloon's width in view, in degrees, whatever the distance (UI size: a comic's balloons do not shrink with distance); `0` uses `balloonWidth` |
| `balloonWidth` | `1.2` | The balloon's width in metres, when `balloonWidthDeg` is 0 |
| `spatial` | `'on'` | The speaker's recorded lines are heard from its mouth, from where the camera is (in a headset, your head): full level within 3 m, half at 6. `'off'` plays them straight, as a radio or a narrator would be. The player's own lines are never placed |
| `voice` | `'off'` | `'on'`: a line of the other speaker's without `audio` is spoken by the browser, in a voice kept for that speaker ([[speech]]). Or the names of voices to try first, comma-separated (`'Daniel, Google UK English Male'`) |

`whenEvent(event, talk)` sees every [[conversation]] event; `whenEnded(talk)`
is called when it ends. `talk` (the property) is the running conversation.
