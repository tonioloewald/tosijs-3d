/*#
# system-bar

**The scene's system bar: one row of buttons, flat and in a headset.** Flat it
sits centred at the top of the screen; in a headset, ahead of you at the top
of your view (about 20° above the horizon on a Quest 3), where you notice it
without looking for it. The top of the view is yours to set (Headset view, see
view-comfort), and the bar moves with it. It opens the scene's settings panel (the owl),
the panels you put on it (a `<tosi-b3d-panel icon="personStanding" title="Inventory">`
with what it shows inside: it opens centred under the bar, and a bar menu drops
from its own button), and carries Enter or Exit VR and
full screen. One UI, arranged a little differently on each.

It does not re-implement its buttons. It MIRRORS a list of real HTML buttons:
a button that is hidden (by its `hidden` attribute or by a style, such as
`::part(enterVrButton) { display: none }`) is not drawn, one that is disabled
is drawn dimmed and ignores a press, one with `aria-pressed="true"` or
`aria-expanded="true"` is drawn lit (the scene sets it on a panel's button,
the owl included, while that panel shows), its icon and title come along, and a press
calls that button's own `click()` (held for `HOLD_MS`, it gets a `systemhold`
event instead: the scene puts that button's panel back where it started). So entering VR and going full screen keep
their one definition, and both still run inside the press the browser requires
for them. `<tosi-b3d flat-ui="dom">` keeps the HTML ones flat.

```javascript
import { systemBar } from 'tosijs-3d/system-bar'

const bar = systemBar([gearButton, vrButton, fullscreenButton])
// bar.svg: give it to a frame panel (its handlePointer is on it)
// bar.dispose(): stop watching the buttons
```
*/
/*{ "parent": "b3d-panel", "order": 30 }*/
import { svgElements } from 'tosijs';
import { panelRim } from './panel-rim.js';
import { iconExists, iconGlyph } from './svg-icons.js';
/** Is `b` set to `display: none` by a style (its own, or the page's)? */
function styledAway(b) {
    if (!b.isConnected)
        return b.style.display === 'none';
    return getComputedStyle(b).display === 'none';
}
/** Does the bar show `b` (not hidden by its attribute or a style)? */
export function barShows(b) {
    return !b.hidden && !styledAway(b);
}
/*
A button, the space between two, and the space between the outline and the
buttons: the same space, so the row reads as one even strip. Tonio: "halve
the space between the icon buttons … but add the same between the border
and the buttons". PAD starts inside the outline, which is drawn inset.
*/
export const BAR_BUTTON = 40;
export const BAR_GAP = 3;
// The room a 4-unit rim took, kept when the rim thinned, so the bar and every
// layout under it keep their size.
export const BAR_PAD = 4 + BAR_GAP;
/** The bar's height in its own units (a CSS pixel each, flat). */
export const BAR_HEIGHT = BAR_PAD * 2 + BAR_BUTTON;
const SIZE = BAR_BUTTON;
const GAP = BAR_GAP;
const PAD = BAR_PAD;
/** How long a press is held before it is a `systemhold` instead of a click (ms). */
export const HOLD_MS = 600;
/**
 * A button asking to be looked at: its `data-attention` attribute (the scene
 * blinks it for `panel.attention()`), drawn in this fill on both bars.
 */
export const ATTENTION_FILL = 'rgba(255,190,60,0.8)';
/** Mirror `buttons` as an SVG toolbar: what shows, what is enabled, and a press is their click. */
export function systemBar(buttons) {
    const { svg, g, rect, title } = svgElements;
    const root = svg({
        xmlns: 'http://www.w3.org/2000/svg',
        // Hover lights a button and goes: the texture keeps its pictures.
        'data-texture-cache': '',
    });
    let shown = [];
    let pressed = -1;
    let hover = -1;
    let padFocus = -1;
    const indexAt = (x, y) => {
        if (y < PAD || y > PAD + SIZE)
            return -1;
        const i = Math.floor((x - PAD) / (SIZE + GAP));
        const within = x - PAD - i * (SIZE + GAP);
        return i >= 0 && i < shown.length && within <= SIZE ? i : -1;
    };
    const build = () => {
        // Hidden by the attribute, or by the page's own styling (a
        // `::part(enterVrButton) { display: none }` should hide it here too).
        shown = buttons.filter(barShows);
        const w = shown.length
            ? PAD * 2 + shown.length * SIZE + (shown.length - 1) * GAP
            : 1;
        const h = PAD * 2 + SIZE;
        root.setAttribute('viewBox', `0 0 ${w} ${h}`);
        root.setAttribute('width', String(w));
        root.setAttribute('height', String(h));
        root.textContent = '';
        // The lozenge behind them, and the outline every panel wears (heavier
        // than the HTML lozenge's hairline: it is drawn into a texture and seen
        // smaller than its pixels).
        root.append(rect({
            x: 0,
            y: 0,
            width: w,
            height: h,
            rx: h / 2,
            fill: 'rgba(20,24,32,0.72)',
        }), panelRim(w, h, h / 2));
        shown.forEach((b, i) => {
            const x = PAD + i * (SIZE + GAP);
            const lit = !b.disabled && (i === pressed || i === hover);
            const ringed = i === padFocus;
            // A toggle that is on (its panel showing): lit until it is off.
            const on = !b.disabled &&
                (b.getAttribute('aria-pressed') === 'true' ||
                    b.getAttribute('aria-expanded') === 'true');
            /*
            A NAMED ICON IS DRAWN BY NAME (a system panel's button says which in
            `data-icon`): a composed one (`rotateCcw` is `rotateCw` flipped) carries
            its turn as a CSS transform, which a texture's copy does not keep, and
            it drew empty. `iconGlyph` applies the turn as an SVG transform.
            */
            const named = b.dataset.icon;
            const glyph = named && iconExists(named)
                ? iconGlyph(named, {
                    color: '#e8eef8',
                    size: SIZE - 16,
                    x: x + 8,
                    y: PAD + 8,
                })
                : null;
            const icon = glyph == null
                ? b.querySelector('svg')?.cloneNode(true)
                : null;
            if (icon) {
                icon.setAttribute('x', String(x + 8));
                icon.setAttribute('y', String(PAD + 8));
                icon.setAttribute('width', String(SIZE - 16));
                icon.setAttribute('height', String(SIZE - 16));
                // The page's stylesheet does not reach a texture: say the colour here.
                icon.setAttribute('color', '#e8eef8');
                icon.style.removeProperty('height');
            }
            // Icons first, but never nameless: the button's name rides along as
            // the SVG's own <title> (a texture does not draw it; everything else
            // reads it). See UI-DESIGN-NOTES → "Icons first".
            const name = b.title || b.getAttribute('aria-label') || '';
            root.append(g({ opacity: b.disabled ? '0.35' : '1' }, ...(name ? [title(name)] : []), rect({
                x,
                y: PAD,
                width: SIZE,
                height: SIZE,
                rx: SIZE / 2,
                fill: b.hasAttribute('data-attention')
                    ? ATTENTION_FILL
                    : lit
                        ? 'rgba(74,158,255,0.55)'
                        : on
                            ? 'rgba(74,158,255,0.35)'
                            : 'rgba(255,255,255,0.06)',
            }), ...(glyph ? [glyph] : icon ? [icon] : []), 
            // The gamepad's focus: a ring, so it reads apart from a hover.
            ...(ringed
                ? [
                    rect({
                        x: x + 1.5,
                        y: PAD + 1.5,
                        width: SIZE - 3,
                        height: SIZE - 3,
                        rx: SIZE / 2 - 1.5,
                        fill: 'none',
                        stroke: '#ffd25a',
                        'stroke-width': 3,
                    }),
                ]
                : [])));
        });
    };
    /*
    PRESS AND HOLD is a second verb: the button gets a `systemhold` event
    instead of its click (the scene puts that button's panel back where it
    started). Fired while still held, so it answers without waiting for the
    release; the release is then nothing.
    */
    let holdTimer = null;
    const stopHold = () => {
        if (holdTimer != null)
            clearTimeout(holdTimer);
        holdTimer = null;
    };
    const handlePointer = (kind, x, y) => {
        const i = kind === 'leave' ? -1 : indexAt(x, y);
        if (kind !== 'down' && i !== pressed)
            stopHold();
        if (kind === 'down') {
            pressed = i;
            stopHold();
            if (i >= 0 && !shown[i].disabled) {
                const b = shown[i];
                holdTimer = setTimeout(() => {
                    holdTimer = null;
                    if (shown[pressed] !== b)
                        return;
                    pressed = -1;
                    b.dispatchEvent(new CustomEvent('systemhold'));
                    build();
                }, HOLD_MS);
            }
        }
        else if (kind === 'up') {
            stopHold();
            // A press is down and up on the same button, as a click is.
            if (i >= 0 && i === pressed && !shown[i].disabled)
                shown[i].click();
            pressed = -1;
        }
        else if (kind === 'leave')
            pressed = -1;
        if (i !== hover || kind !== 'move') {
            hover = i;
            build();
        }
    };
    root.handlePointer =
        handlePointer;
    // What shows, what is enabled and the icon all live on the HTML buttons.
    const watch = new MutationObserver(build);
    for (const b of buttons)
        watch.observe(b, {
            attributes: true,
            attributeFilter: [
                'hidden',
                'disabled',
                'title',
                'aria-label',
                'style',
                'class',
                'part',
                'data-attention',
                'aria-pressed',
                'aria-expanded',
            ],
            childList: true,
        });
    build();
    return {
        svg: root,
        get count() {
            return shown.length;
        },
        buttonCentre(button) {
            const i = shown.indexOf(button);
            return i < 0 ? null : PAD + i * (SIZE + GAP) + SIZE / 2;
        },
        get padFocus() {
            return padFocus;
        },
        setPadFocus(i) {
            const next = i < 0 ? -1 : Math.min(i, shown.length - 1);
            if (next !== padFocus) {
                padFocus = next;
                build();
            }
        },
        padMove(dx) {
            if (shown.length === 0)
                return false;
            let i = padFocus < 0 ? (dx < 0 ? shown.length : -1) : padFocus;
            do
                i += dx;
            while (i >= 0 && i < shown.length && shown[i].disabled);
            if (i < 0 || i >= shown.length)
                return false;
            padFocus = i;
            build();
            return true;
        },
        padActivate() {
            const b = shown[padFocus];
            if (b != null && !b.disabled)
                b.click();
        },
        dispose() {
            stopHold();
            watch.disconnect();
        },
    };
}
//# sourceMappingURL=system-bar.js.map