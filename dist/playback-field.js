/*#
# Playback

**A clip's transport on ONE row**: play or pause, a scrub bar you can drag to
any moment, the playback speed, and a button that plays it backwards. Given
`handleTrim`, the bar has trim handles: the range the clip is cut to and loops
over. A [[widgets3d|Widget3d]], so it sits in a
`panel3d` beside the rest of a panel and works the same flat, in a scene and in
a headset.

## Demo

```js
import { b3d, b3dLight, panelScene, panel3d, label3d, playback3d } from 'tosijs-3d'
import { elements } from 'tosijs'
const { div, pre } = elements

// A pretend clip, four seconds long, run by the page; it loops over its trim.
const clip = { time: 0, duration: 4, playing: true, speed: 1, from: 0.5, to: 3.5 }
const readout = pre({ style: 'margin:8px 16px;color:#8ea;font:12px ui-monospace,monospace' }, '')
setInterval(() => {
  const span = clip.to - clip.from
  if (clip.playing) clip.time = clip.from + (((clip.time - clip.from + 0.05 * clip.speed) % span) + span) % span
  readout.textContent = `${clip.time.toFixed(2)} s of ${clip.duration} s, looping ${clip.from.toFixed(2)} to ${clip.to.toFixed(2)}  ·  ${clip.playing ? 'playing' : 'paused'}  ·  ×${clip.speed}`
}, 50)

const panel = panel3d(
  { width: 400 },
  label3d({ text: 'Walk_Loop', muted: true, compact: true }),
  playback3d({
    read: () => clip,
    handlePlay: (on) => { clip.playing = on },
    handleSeek: (t) => { clip.time = t },
    handleSpeed: (s) => { clip.speed = s },
    handleTrim: (from, to) => { clip.from = from; clip.to = to },
  })
)

const { plane, sceneCreated } = panelScene({ svg: panel, target: panel, width: 2.4, camera: { radius: 3.2 } })
const scene = b3d({ xrPassthrough: 'on', style: 'border-radius:8px;overflow:hidden', sceneCreated }, b3dLight({ intensity: 1 }), plane)

preview.append(
  div(
    { style: 'display:flex;flex-direction:column;height:100%;background:#0c0e14' },
    div(
      { style: 'display:flex;gap:24px;flex:1;min-height:0;padding:16px 16px 4px' },
      div({ style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' }, 'DOM', panel),
      div({ style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' }, '3D texture', scene)
    ),
    readout
  )
)
```
```css
.preview {
  height: 100%;
}
```

Press the button to pause, drag the bar to any moment (it pauses there, so
you can look), pick a speed from the menu, and press the arrow at the end to
play the clip backwards (does a walk still read as a walk in reverse?). Drag
the brackets under the bar to trim: the clip loops between them.

## The clip is the host's

The widget holds no clock. It asks `read()` what the clip is doing (its
`time` and `duration` in seconds, whether it is `playing`, its `speed`) a few
times a second while it is on screen, and reports what a hand does through
`handlePlay`, `handleSeek` and `handleSpeed`. So it follows a clip however
the clip is driven, and a pause in the scene shows in the button.

Scrubbing pauses the clip, since a moment you drag to is one you want to see
held. Press play to carry on from there.

## Trimming

With `handleTrim`, two brackets under the bar mark the range the clip is cut
to, the rest of the bar dimmed. A press on or under the bar near a bracket
drags it; anywhere else scrubs. Either drag reports `handleTrim(from, to)` in
seconds, and `read()` gives them back as `from` and `to`, so the host decides
what the trim means: the [character builder](/character-builder/) loops the
range and can keep it as a clip of its own ([[clip-edit]]). A pose is the
moment the bar is on, kept. To an agent or a screen reader the brackets are
two sliders, `trim start` and `trim end`.

`speeds` sets the menu (default 0.1, 0.25, 0.5, 0.75, 1, 1.5 and 2). The
direction is the speed's SIGN: backwards at ×0.5 is `handleSpeed(-0.5)`, and a
`read()` with a negative speed lights the arrow. Babylon's `speedRatio` takes
it as it is.
*/
/*{ "parent": "widgets3d", "order": 30 }*/
import { svgElements } from 'tosijs';
import { w3dTheme } from './w3d-theme.js';
import { slider3d, select3d } from './widgets3d.js';
const { g, rect, path } = svgElements;
/** A value as a slider's `Bindable`: the row pushes the clip's time into it. */
function box(initial) {
    let v = initial;
    const subs = new Set();
    return {
        get value() {
            return v;
        },
        set value(n) {
            v = n;
        },
        observe(cb) {
            subs.add(cb);
            return () => subs.delete(cb);
        },
        push(n) {
            if (n === v)
                return;
            v = n;
            for (const cb of subs)
                cb();
        },
    };
}
const SPEEDS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2];
/**
 * A clip's transport: play/pause, a scrub bar and a speed menu, on one row.
 *
 * ```js
 * playback3d({ read: () => ({ time, duration, playing, speed }), handlePlay, handleSeek, handleSpeed })
 * ```
 */
export function playback3d(config) {
    const speeds = config.speeds ?? SPEEDS;
    const now = () => config.read() ?? { time: 0, duration: 0, playing: false, speed: 1 };
    const first = now();
    // The bar is 0..1 of the clip; seconds only cross the boundary.
    const where = box(first.duration > 0 ? first.time / first.duration : 0);
    // The menu holds how fast; the arrow holds which way (the sign).
    const speed = box(Math.abs(first.speed));
    let backwards = first.speed < 0;
    let playing = first.playing;
    const scrub = slider3d({
        value: where,
        min: 0,
        max: 1,
        step: 0.01,
        // The moment held, in seconds: what the bar means to a person.
        format: (f) => `${(f * now().duration).toFixed(2)} s`,
        handleChange: (f) => {
            const s = now();
            if (s.playing)
                config.handlePlay?.(false);
            config.handleSeek?.(Math.max(0, Math.min(1, f)) * s.duration);
            api.refresh();
        },
    });
    const pick = select3d({
        value: speed,
        options: speeds.map((s) => ({ label: `×${s}`, value: s })),
        handleChange: (v) => {
            config.handleSpeed?.(Math.abs(Number(v)) * (backwards ? -1 : 1));
            api.refresh();
        },
    });
    // THE BUTTON is drawn here: its glyph changes with the clip, which a
    // button3d's fixed label cannot.
    const el = g();
    const button = g();
    /*
    ONE ROW, ONE LOOK: each segment's background is drawn here, the same height
    and in the panel's row colour, lit where the pointer is. The slider's and
    the menu's own (different heights, lit only on hover) are hidden.
    */
    const segBg = [0, 1, 2, 3].map(() => rect({ rx: 6, ry: 6, fill: w3dTheme.rowBg }));
    const glyph = path({ fill: w3dTheme.text });
    button.append(glyph);
    // Backwards: an arrow pointing left, in the accent colour while on.
    const reverse = g();
    const arrow = path({
        fill: 'none',
        'stroke-width': 2.2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
    });
    reverse.append(arrow);
    const scrubWrap = g();
    scrubWrap.appendChild(scrub.el);
    /*
    TRIM: two handles under the scrub bar's track, the range outside them
    dimmed. A press near a handle, on or below the track, drags it; anywhere
    else on the bar scrubs.
    */
    const trimmable = config.handleTrim != null;
    const trimG = g({ 'pointer-events': 'none' });
    const dimL = rect({ fill: w3dTheme.rowBg, opacity: 0.7 });
    const dimR = rect({ fill: w3dTheme.rowBg, opacity: 0.7 });
    const handleIn = path({ fill: w3dTheme.accent });
    const handleOut = path({ fill: w3dTheme.accent });
    if (trimmable) {
        trimG.append(dimL, dimR, handleIn, handleOut);
        scrubWrap.appendChild(trimG);
    }
    /** The scrub track, in the bar's own units: where the handles live. */
    let track = { x: 0, w: 1, y: 0 };
    /** The trim, as fractions of the clip. */
    let trim = { from: 0, to: 1 };
    const readTrim = (s) => {
        const d = s.duration > 0 ? s.duration : 1;
        return {
            from: Math.max(0, Math.min(1, (s.from ?? 0) / d)),
            to: Math.max(0, Math.min(1, (s.to ?? s.duration) / d)),
        };
    };
    trim = readTrim(first);
    const drawTrim = () => {
        if (!trimmable)
            return;
        const xIn = track.x + trim.from * track.w;
        const xOut = track.x + trim.to * track.w;
        const top = track.y - 4;
        const h = 6 + 14;
        dimL.setAttribute('x', String(track.x));
        dimL.setAttribute('width', String(Math.max(0, xIn - track.x)));
        dimR.setAttribute('x', String(xOut));
        dimR.setAttribute('width', String(Math.max(0, track.x + track.w - xOut)));
        for (const r of [dimL, dimR]) {
            r.setAttribute('y', String(top));
            r.setAttribute('height', String(14));
        }
        // A bracket each: a post through the track and a foot pointing in.
        handleIn.setAttribute('d', `M${xIn - 1.5} ${top}h3v${h - 6}l6 6h-9z`);
        handleOut.setAttribute('d', `M${xOut + 1.5} ${top}h-3v${h - 6}l-6 6h9z`);
    };
    const setTrim = (which, f) => {
        const gap = 0.01;
        const v = Math.max(0, Math.min(1, f));
        trim =
            which === 'from'
                ? { from: Math.min(v, trim.to - gap), to: trim.to }
                : { from: trim.from, to: Math.max(v, trim.from + gap) };
        drawTrim();
        const d = now().duration;
        config.handleTrim?.(trim.from * d, trim.to * d);
    };
    /** Which handle a press at (x, y), in the bar's units, takes, if any. */
    const handleAt = (x, y) => {
        if (!trimmable || y < track.y - 3)
            return null;
        const xIn = track.x + trim.from * track.w;
        const xOut = track.x + trim.to * track.w;
        const dIn = Math.abs(x - xIn);
        const dOut = Math.abs(x - xOut);
        if (Math.min(dIn, dOut) > 9)
            return null;
        return dIn <= dOut ? 'from' : 'to';
    };
    /** The handle being dragged. */
    let trimming = null;
    const pickWrap = g();
    pickWrap.appendChild(pick.el);
    el.append(...segBg, button, scrubWrap, pickWrap, reverse);
    let rowH = 0;
    let cols = [];
    /** The row's own button being pressed (0 play, 3 backwards), or -1. */
    let pressed = -1;
    /** The segment under the pointer, lit. */
    let lit = -1;
    const drawButton = () => {
        const s = rowH;
        const c = s / 2;
        const r = s * 0.22;
        glyph.setAttribute('d', playing
            ? // Pause: two bars.
                `M${c - r} ${c - r}h${r * 0.7}v${2 * r}h${-r * 0.7}z` +
                    `M${c + r * 0.3} ${c - r}h${r * 0.7}v${2 * r}h${-r * 0.7}z`
            : // Play: a triangle, nudged right to look centred.
                `M${c - r * 0.7} ${c - r}L${c + r * 1.1} ${c}L${c - r * 0.7} ${c + r}z`);
        const a = rowH * 0.2;
        arrow.setAttribute('d', `M${c + a} ${c}H${c - a}M${c - a * 0.1} ${c - a * 0.9}L${c - a} ${c}L${c - a * 0.1} ${c + a * 0.9}`);
        arrow.setAttribute('stroke', backwards ? w3dTheme.accent : w3dTheme.muted);
        segBg.forEach((r, i) => r.setAttribute('fill', i === lit || (i === pressed && pressed !== -1)
            ? w3dTheme.rowHover
            : i === 3 && backwards
                ? w3dTheme.selectedBg
                : w3dTheme.rowBg));
    };
    const flip = () => {
        backwards = !backwards;
        config.handleSpeed?.(Math.abs(speed.value) * (backwards ? -1 : 1));
        drawButton();
    };
    const toggle = () => {
        playing = !now().playing;
        config.handlePlay?.(playing);
        drawButton();
    };
    const at = (x) => {
        for (const c of cols)
            if (x >= c.x && x <= c.x + c.width)
                return c;
        return null;
    };
    let held = null;
    // Follows the clip while shown; `dispose` (the panel's) stops it.
    const timer = setInterval(() => api.refresh(), 1000 / (config.rate ?? 12));
    const api = {
        el,
        refresh() {
            const s = now();
            if (s.playing !== playing) {
                playing = s.playing;
                drawButton();
            }
            // While the bar is held, the hand says where it is.
            if (held?.w !== scrub)
                where.push(s.duration > 0 ? (s.time % s.duration) / s.duration : 0);
            speed.push(Math.abs(s.speed));
            if (trimmable && trimming == null) {
                const t = readTrim(s);
                if (t.from !== trim.from || t.to !== trim.to) {
                    trim = t;
                    drawTrim();
                }
            }
            if (s.speed < 0 !== backwards && s.speed !== 0) {
                backwards = s.speed < 0;
                drawButton();
            }
        },
        layout(width) {
            // Wide enough for "×0.25" beside its chevron.
            const pickW = Math.max(96, Math.round(w3dTheme.fontSize * 6.4));
            const gap = 6;
            const scrubH = scrub.layout(40);
            const buttonW = Math.max(scrubH, 28);
            const scrubW = Math.max(40, width - buttonW * 2 - pickW - gap * 3);
            scrub.layout(scrubW);
            const pickH = pick.layout(pickW);
            rowH = Math.max(scrubH, pickH, 28);
            // Their own backgrounds go; ours stand in for them.
            for (const w of [scrub, pick])
                w.el.querySelector('rect')?.setAttribute('visibility', 'hidden');
            // Centred on the row: the slider by its track (it keeps a line above
            // for its readout), the menu by its text.
            const trackRect = [...scrub.el.querySelectorAll('rect')].find((r) => r.getAttribute('height') === '6');
            const trackMid = trackRect
                ? Number(trackRect.getAttribute('y')) + 3
                : rowH / 2;
            track = {
                x: Number(trackRect?.getAttribute('x') ?? 0),
                w: Number(trackRect?.getAttribute('width') ?? scrubW) || scrubW,
                y: Number(trackRect?.getAttribute('y') ?? rowH / 2 - 3),
            };
            const label = pick.el.querySelector('text');
            const textMid = label ? Number(label.getAttribute('y')) : rowH / 2;
            const xs = [0, buttonW + gap, buttonW + gap + scrubW + gap];
            xs.push(xs[2] + pickW + gap);
            const ws = [buttonW, scrubW, pickW, buttonW];
            cols = [
                { x: xs[0], dy: 0, width: ws[0], w: null, act: toggle },
                { x: xs[1], dy: rowH / 2 - trackMid, width: ws[1], w: scrub },
                { x: xs[2], dy: rowH / 2 - textMid, width: ws[2], w: pick },
                { x: xs[3], dy: 0, width: ws[3], w: null, act: flip },
            ];
            segBg.forEach((r, i) => {
                r.setAttribute('x', String(xs[i]));
                r.setAttribute('width', String(ws[i]));
                r.setAttribute('height', String(rowH));
            });
            scrubWrap.setAttribute('transform', `translate(${xs[1]}, ${cols[1].dy})`);
            pickWrap.setAttribute('transform', `translate(${xs[2]}, ${cols[2].dy})`);
            // The arrow is drawn in a rowH square; centred in its segment.
            reverse.setAttribute('transform', `translate(${xs[3] + (buttonW - rowH) / 2}, 0)`);
            drawButton();
            drawTrim();
            return rowH;
        },
        handle(kind, x, y) {
            // A drag stays with what it started on, as a slider's does.
            const c = kind === 'down' || held == null ? at(x) : held;
            if (kind === 'down')
                held = c;
            const was = lit;
            lit = kind === 'leave' ? -1 : c == null ? -1 : cols.indexOf(c);
            if (lit !== was)
                drawButton();
            if (c == null)
                return;
            // A trim handle: pressed near one on the bar, dragged until let go.
            if (c.w === scrub && (trimming != null || kind === 'down')) {
                const bx = x - c.x;
                const by = y - c.dy;
                if (kind === 'down')
                    trimming = handleAt(bx, by);
                if (trimming != null) {
                    if (kind === 'down' || kind === 'move')
                        setTrim(trimming, (bx - track.x) / track.w);
                    else if (kind === 'up') {
                        trimming = null;
                        held = null;
                    }
                    return;
                }
            }
            if (c.w == null) {
                if (kind === 'down') {
                    pressed = cols.indexOf(c);
                    drawButton();
                }
                else if (kind === 'up') {
                    pressed = -1;
                    c.act?.();
                }
            }
            else
                c.w.handle?.(kind, x - c.x, y - c.dy);
            if (kind === 'up') {
                held = null;
                pressed = -1;
                drawButton();
            }
        },
        hitTest(x, y) {
            const c = at(x);
            if (c == null)
                return false;
            if (c.w == null)
                return true;
            return c.w.hitTest ? c.w.hitTest(x - c.x, y - c.dy) : true;
        },
        setHost(h) {
            scrub.setHost?.(h);
            pick.setHost?.(h);
        },
        setState(state) {
            // The pointer left the row: nothing under it is lit.
            if (!state.hovered && !state.pressed)
                lit = -1;
            drawButton();
        },
        dispose() {
            clearInterval(timer);
            scrub.dispose?.();
            pick.dispose?.();
        },
        semantics: () => ({
            role: 'group',
            name: config.name ?? 'playback',
            children: [
                {
                    handle: true,
                    semantics: () => ({
                        role: 'button',
                        name: playing ? 'pause' : 'play',
                        activate: toggle,
                    }),
                },
                {
                    handle: true,
                    semantics: () => ({ ...scrub.semantics(), name: 'time' }),
                },
                {
                    handle: true,
                    semantics: () => ({ ...pick.semantics(), name: 'speed' }),
                },
                ...(trimmable
                    ? ['from', 'to'].map((which) => ({
                        handle: true,
                        semantics: () => ({
                            role: 'slider',
                            name: which === 'from' ? 'trim start' : 'trim end',
                            value: trim[which] * now().duration,
                            min: 0,
                            max: now().duration,
                            set: (v) => {
                                const d = now().duration;
                                const s = Number(v);
                                if (d > 0 && Number.isFinite(s))
                                    setTrim(which, s / d);
                            },
                        }),
                    }))
                    : []),
                {
                    handle: true,
                    semantics: () => ({
                        role: 'toggle',
                        name: 'backwards',
                        value: backwards,
                        set: (v) => {
                            const on = v === true || v === 'true' || v === 'on' || v === 1;
                            if (on !== backwards)
                                flip();
                        },
                        activate: flip,
                    }),
                },
            ],
        }),
    };
    drawButton();
    return api;
}
//# sourceMappingURL=playback-field.js.map