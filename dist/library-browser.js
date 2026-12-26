/*#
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
*/
/*{ "parent": "library", "order": 10, "layout": "full-width", "keywords": "creature, animal, monster, bestiary, beast, dinosaur, bird, fish, insect, dog, cat, horse, tiger, bear, rat, dragon, wyvern, pegasus, manticore, hydra, naga, sphinx, centaur, mermaid, owl, hawk, shark, whale, snake, spider, scorpion, elephant, gorilla, zombie, ghost, people, character, knight, goblin, soldier, robot, mech, spaceship, vehicle, weapon, sword, 3d model, mesh, glb, free, cc by" }*/
import * as BABYLON from '@babylonjs/core';
import { elements, StyleSheet } from 'tosijs';
import { b3d } from './tosi-b3d.js';
import { b3dLight } from './b3d-light.js';
import { b3dSun } from './b3d-shadows.js';
import { studioEnvironment } from './environment.js';
import { barMenu } from './bar-menu.js';
import { b3dPanel } from './b3d-panel.js';
import { button3d, panel3d, row3d, slider3d, textBlock3d } from './widgets3d.js';
import { playback3d } from './playback-field.js';
import { iconGrid3d } from './icon-grid.js';
import { inputField } from './keyboard.js';
import { debugSink, sendDebug } from './debug-sink.js';
import { poseEditor } from './pose-editor.js';
import { changedBones, frameSummary, splitNote, } from './pose-solve.js';
import { springChainsOn } from './spring-chain-babylon.js';
import { readSpringChains } from './spring-vrm.js';
import { LIBRARY_LEVELS, LIBRARY_SECTIONS, downloads, entryStatus, meshUrl, fileUrl, filterEntries, formatBytes, formatTriangles, libraryBase, loadLibrary, previewMesh, statusText, webUrl, } from './library-catalogue.js';
const { div, input, button, img, a, span, h3, p, select, option } = elements;
function plainSelect(props) {
    const el = select({ title: props.title, 'aria-label': props.title }, ...props.options.map((o) => option({ value: o.value }, o.caption)));
    el.value = props.value;
    return el;
}
const STATUS_BADGE = {
    animated: 'animated',
    rigged: 'rigged',
    model: 'model',
    original: 'original only',
    reference: 'sheet only',
};
StyleSheet('tosi-library-browser', {
    '.tosi-library': {
        display: 'grid',
        gridTemplateColumns: 'minmax(260px, 340px) 1fr',
        gap: '12px',
        height: '100%',
        minHeight: '520px',
        font: 'inherit',
        color: 'inherit',
    },
    // (hidden has to win over the display rules below: an author display beats the UA's)
    '.tosi-library [hidden]': { display: 'none !important' },
    '.tosi-library .lib-side': {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        minHeight: 0,
    },
    '.tosi-library .lib-filters': { display: 'flex', gap: '6px' },
    '.tosi-library .lib-filters > *': { flex: '1 1 0', minWidth: 0 },
    '.tosi-library .lib-search, .tosi-library .lib-filters select': {
        padding: '6px 8px',
        border: '1px solid rgba(127,127,127,0.4)',
        borderRadius: '6px',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        minWidth: 0,
    },
    '.tosi-library .lib-search': { width: '100%', boxSizing: 'border-box' },
    '.tosi-library .lib-count': { fontSize: '0.85em', opacity: 0.7 },
    '.tosi-library .lib-notice': { fontSize: '0.85em', fontWeight: 'bold' },
    '.tosi-library .lib-list': {
        overflowY: 'auto',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
    },
    '.tosi-library .lib-row': {
        display: 'grid',
        gridTemplateColumns: '96px 1fr',
        gap: '8px',
        alignItems: 'center',
        padding: '4px',
        border: '1px solid transparent',
        borderRadius: '6px',
        background: 'transparent',
        color: 'inherit',
        textAlign: 'left',
        cursor: 'pointer',
        font: 'inherit',
    },
    '.tosi-library .lib-row:hover': { background: 'rgba(127,127,127,0.12)' },
    '.tosi-library .lib-row[aria-current="true"]': {
        borderColor: 'rgba(127,127,127,0.6)',
        background: 'rgba(127,127,127,0.18)',
    },
    '.tosi-library .lib-row img': {
        width: '96px',
        height: '54px',
        objectFit: 'cover',
        borderRadius: '4px',
        background: 'rgba(127,127,127,0.2)',
    },
    '.tosi-library .lib-row .lib-name': { fontWeight: 600, display: 'block' },
    '.tosi-library .lib-badge': {
        display: 'inline-block',
        fontSize: '0.75em',
        padding: '0 6px',
        marginRight: '4px',
        borderRadius: '8px',
        border: '1px solid rgba(127,127,127,0.5)',
        opacity: 0.85,
    },
    '.tosi-library .lib-detail': {
        overflowY: 'auto',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
    },
    '.tosi-library .lib-detail h3': { margin: 0 },
    '.tosi-library .lib-meta, .tosi-library .lib-license': {
        fontSize: '0.9em',
        opacity: 0.85,
        margin: 0,
    },
    '.tosi-library .lib-view': {
        position: 'relative',
        // never the whole screen: on a phone turned sideways (390 px tall) a 380 px view pushed
        // the sheet three screens down a narrow column
        height: 'min(380px, 62vh)',
        flex: 'none',
        borderRadius: '8px',
        overflow: 'hidden',
    },
    '.tosi-library .lib-view tosi-b3d': { position: 'absolute', inset: 0 },
    '.tosi-library .lib-sheet': {
        width: '100%',
        borderRadius: '6px',
        display: 'block',
    },
    '.tosi-library .lib-sheets': {
        display: 'flex',
        gap: '6px',
        flexWrap: 'wrap',
    },
    '.tosi-library .lib-sheets img': {
        height: '64px',
        borderRadius: '4px',
        cursor: 'pointer',
    },
    '.tosi-library .lib-downloads': { margin: 0, paddingLeft: '18px' },
    // only on a narrow screen (below), where the subject replaces the list
    '.tosi-library .lib-back': {
        display: 'none',
        alignSelf: 'flex-start',
        padding: '6px 10px',
        border: '1px solid rgba(127,127,127,0.4)',
        borderRadius: '6px',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        cursor: 'pointer',
    },
    /*
    A NARROW SCREEN SHOWS ONE COLUMN AT A TIME, as a phone app does: the list, or a
    subject with a way back to it, each filling the library and scrolling inside it.
    Stacked, the library outgrew the box it sits in (a doc page's example has a fixed
    height and hides what overflows), and scrolling that box to the subject left the
    list above it, out of a finger's reach. Both stay laid out (visibility, not
    display), so the view keeps its size and the list its place.
    */
    '@media (max-width: 720px)': {
        '.tosi-library': {
            gridTemplateColumns: '1fr',
            gridTemplateRows: 'minmax(0, 1fr)',
        },
        '.tosi-library > *': { gridArea: '1 / 1' },
        '.tosi-library[data-showing="detail"] .lib-side, .tosi-library:not([data-showing="detail"]) .lib-detail': { visibility: 'hidden' },
        '.tosi-library .lib-back': { display: 'inline-block' },
    },
});
/** Browse Tonio's content library: search, a live view of each mesh, its sheets and downloads. */
export function libraryBrowser(options = {}) {
    const base = libraryBase(options.base);
    let catalogues = {};
    let entries = null;
    let section = options.section ?? '';
    let level = 'reference';
    const makeSelect = options.select ?? plainSelect;
    let selected = null;
    // ---- the view: one scene, reused for every subject
    let scene = null;
    let camera = null;
    let ground = null;
    let loaded = null;
    // the subject's springs (tail, ears), read from its file
    let springs = [];
    let wanted = { mesh: null };
    let token = 0;
    // the clips are a menu on the view's system bar, so they can be changed in a headset:
    // ONE menu for the viewer, its options read when it opens (a menu replaced by a new
    // one each time a subject loaded stopped answering after the first switch). It also
    // opens the transport (play, scrub, speed, backwards) as a panel.
    let clipNames = [];
    // the subject's levels of detail (its rigged meshes if it has any) and the one shown
    let levels = [];
    let shownMesh = null;
    let current = null;
    let speed = 1;
    let paused = false;
    const SPEEDS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2];
    const clipFps = () => current?.targetedAnimations[0]?.animation.framePerSecond || 30;
    function setPlaying(on) {
        paused = !on;
        if (!current)
            return;
        if (on)
            current.play(true);
        else {
            // Put on the frame it stands at, too: a clip paused before it has drawn one
            // (Pose opening by itself on the next subject) left the body in its bind pose.
            const at = current.animatables[0]?.masterFrame ?? current.from;
            current.pause();
            current.goToFrame(Math.max(current.from, at));
        }
    }
    function setSpeed(s) {
        speed = s;
        if (current)
            current.speedRatio = s;
    }
    const playbackPanel = b3dPanel({
        icon: 'playCircle',
        title: 'Playback',
        exclusive: 'off',
        barButton: 'off',
    });
    playbackPanel.svg = panel3d({ width: 360 }, playback3d({
        name: 'clip playback',
        read: () => {
            if (!current)
                return null;
            const fps = clipFps();
            const frame = current.animatables[0]?.masterFrame ?? current.from;
            return {
                time: (frame - current.from) / fps,
                duration: (current.to - current.from) / fps,
                playing: !paused,
                speed,
            };
        },
        handlePlay: (on) => setPlaying(on),
        handleSeek: (t) => current?.goToFrame(current.from + t * clipFps()),
        handleSpeed: (s) => setSpeed(s),
        speeds: SPEEDS,
    }));
    const clipBar = barMenu({
        icon: 'motion',
        title: 'Clip',
        layout: 'list',
        // holding the button brings the transport home
        panel: playbackPanel,
        options: () => [
            {
                label: 'Playback controls',
                icon: 'playCircle',
                checked: playbackPanel.isOpen,
                handleSelect: () => playbackPanel.toggle(),
            },
            { separator: true },
            ...clipNames.map((name) => ({
                label: name,
                checked: name === current?.name,
                handleSelect: () => play(name),
            })),
        ],
    });
    // DETAIL: switch between a subject's levels (the 10k and the 3k, say),
    // keeping the clip that is playing
    const levelBar = barMenu({
        icon: 'mesh',
        title: 'Detail',
        layout: 'list',
        options: () => levels.map((m) => ({
            label: `${formatTriangles(m.triangles)} triangles`,
            checked: m === shownMesh,
            handleSelect: () => {
                if (m === shownMesh)
                    return;
                leavePose(); // its corrections kept under the level they were made on
                shownMesh = m;
                void show(m, current?.name);
            },
        })),
    });
    // picking a clip plays it: a pause left over from the last one hid the choice
    function play(name) {
        current = null;
        paused = false;
        for (const g of loaded?.animationGroups ?? []) {
            if (g.name === name) {
                current = g;
                g.start(true, speed);
            }
            else
                g.stop();
        }
    }
    /*
    POSE: show how a clip should look instead of describing it. The Pose panel pauses
    the clip and draws the skeleton; a joint dragged on a frame is a correction to that
    frame (pose-editor: reach, bend, turn). Corrections are kept per frame while the page
    is open, and Send posts them to the dev server's debug sink as a PoseNote (bone
    rotations before and after, the joints moved, the camera), which is how they reach
    the agent rigging the creature. Copy gives the same JSON for a chat.
    */
    const DRAGS = ['reach', 'bend', 'turn'];
    let drag = 'reach';
    // each drag on one side makes the other side's bones turn the same way, mirrored
    let mirror = false;
    // how many bones a reach bends; the top of the slider is all of them, up to the body
    const CHAIN_ALL = 10;
    let chain = 2;
    const chainBones = () => (chain >= CHAIN_ALL ? Infinity : chain);
    // a line for a moment, after a button that had nothing to do
    let poseHint = '';
    let editor = null;
    let editingKey = '';
    // the file the editor's skeleton came from: its corrections are that file's, whatever
    // has been picked since
    let editingFile = '';
    // Pose was open when another subject was picked: it opens again on the new one
    let posing = false;
    // Pose has not been opened since this subject was shown
    let unposed = false;
    let poseComment = '';
    let afterAnimations = null;
    // the frames corrected, per file (a subject's level), kept while the page is open
    const notes = new Map();
    const fileNotes = (key = shownMesh?.path ?? '') => {
        if (!notes.has(key))
            notes.set(key, new Map());
        return notes.get(key);
    };
    const clipTime = () => {
        if (!current)
            return 0;
        const frame = current.animatables[0]?.masterFrame ?? current.from;
        return (frame - current.from) / clipFps();
    };
    const frameKey = () => current ? `${current.name}@${clipTime().toFixed(3)}` : '';
    function stash() {
        if (!editor || !editingKey)
            return;
        const [clip, at] = editingKey.split('@');
        const bones = changedBones(editor.changes());
        const kept = fileNotes(editingFile);
        // the one touched last is last: where coming back to this file goes
        kept.delete(editingKey);
        if (Object.keys(bones).length)
            kept.set(editingKey, {
                clip,
                time: Number(at),
                bones,
                moves: editor.moves(),
            });
    }
    /** Hold a clip still, `at` seconds in. */
    function showFrame(clip, at) {
        play(clip);
        setPlaying(false);
        current?.goToFrame(current.from + at * clipFps());
    }
    /**
     * The corrected frame to look at next: the one after this, round and round, or
     * the last one touched when this frame has none.
     */
    function nextCorrected() {
        const kept = [...fileNotes()];
        const here = kept.findIndex(([key]) => key === editingKey);
        return (here < 0 ? kept[kept.length - 1] : kept[(here + 1) % kept.length])?.[1];
    }
    function poseLines() {
        const kept = [...fileNotes().values()];
        const here = fileNotes().get(editingKey);
        return [
            poseHint ||
                (here ? frameSummary(here, 2) : 'As the clip has it: drag a dot'),
            kept.length
                ? `${kept.length} frame${kept.length === 1 ? '' : 's'} corrected${sent ? `, ${sent}` : ''}`
                : 'No corrections yet',
        ];
    }
    let sent = '';
    let shownLines = '';
    // rebuilt (into the same plane) when what it says changes: a text block keeps the
    // height it was first laid out at
    function refreshPose(force = false) {
        const lines = poseLines();
        if (!force && lines.join('\n') === shownLines)
            return;
        shownLines = lines.join('\n');
        posePanel.svg = posePanelContent(lines);
    }
    function poseNote() {
        stash();
        const frames = [...fileNotes().values()];
        if (!frames.length || !editor || !camera || !selected || !shownMesh)
            return null;
        return {
            kind: 'pose-note',
            subject: selected.name,
            mesh: shownMesh.path,
            size: framing?.r ?? 1,
            camera: {
                position: editor.modelPoint(camera.position),
                target: editor.modelPoint(camera.target),
            },
            frames,
            comment: poseComment,
        };
    }
    const posePanel = b3dPanel({
        icon: 'rig',
        title: 'Pose',
        exclusive: 'off',
    });
    // beside the subject, not over it
    posePanel.screenAnchor = { right: '2vmin', top: '17vmin' };
    function posePanelContent(lines) {
        const send = () => {
            const note = poseNote();
            if (!note)
                return;
            for (const part of splitNote(note))
                sendDebug('pose-note', { ...part });
            sent = 'sent';
            refreshPose();
        };
        const copy = () => {
            const note = poseNote();
            if (note)
                void navigator.clipboard?.writeText(JSON.stringify(note));
        };
        return panel3d({ width: 260 }, 
        // one of the three drags, and mirror on or off beside them
        iconGrid3d({
            items: [
                { icon: 'rigMove', label: 'reach' },
                { icon: 'cornerDownRight', label: 'bend' },
                { icon: 'rigTurn', label: 'turn' },
                {
                    icon: 'rigMirror',
                    label: 'mirror',
                    title: 'Mirror: a drag on one side moves the other side too',
                },
            ],
            mode: 'checkbox',
            selected: [DRAGS.indexOf(drag), ...(mirror ? [3] : [])],
            columns: 4,
            handleChange: ({ index, previous }) => {
                const kind = previous.find((i) => i < 3) ?? 0;
                const on = previous.includes(3);
                if (index === 3)
                    return on ? [kind] : [kind, 3];
                return on ? [index, 3] : [index];
            },
            handleSelect: (picked) => {
                drag = DRAGS[picked.find((i) => i < 3) ?? 0];
                mirror = picked.includes(3);
                if (editor) {
                    editor.drag = drag;
                    editor.mirror = mirror;
                }
            },
        }), slider3d({
            label: 'reach bones',
            value: chain,
            min: 2,
            max: CHAIN_ALL,
            step: 1,
            snap: 1,
            showValue: 'always',
            format: (v) => (v >= CHAIN_ALL ? 'all' : `${v}`),
            handleChange: (v) => {
                chain = v;
                if (editor)
                    editor.chain = chainBones();
            },
        }), textBlock3d({ lines }), 
        // one row of actions: undo, copy a branch across, put the frame back, and go to
        // a frame that was corrected (playing on leaves it, and it is one frame of many)
        iconGrid3d({
            mode: 'buttons',
            columns: 4,
            items: [
                {
                    icon: 'cornerUpLeft',
                    label: 'undo',
                    title: 'Undo the last change',
                    disabled: () => !editor?.canUndo,
                },
                {
                    icon: 'copy',
                    label: 'across',
                    title: 'Put the other side’s joint where this one is, bending as many bones as reach bones says',
                },
                {
                    icon: 'rotateCcw',
                    label: 'put back',
                    title: 'Put this frame back as the clip has it',
                },
                {
                    icon: 'star',
                    label: 'corrected',
                    title: 'Show the next frame you corrected',
                    disabled: () => fileNotes().size === 0,
                },
            ],
            handleActivate: (i) => {
                if (!editor)
                    return;
                if (i === 0)
                    editor.undo();
                else if (i === 3) {
                    stash();
                    const next = nextCorrected();
                    if (next)
                        showFrame(next.clip, next.time);
                }
                else if (i === 1) {
                    const copied = editor.copyAcross();
                    poseHint = !copied
                        ? editor.selected
                            ? `${editor.selected} has no other side`
                            : 'Press a joint on one side first'
                        : copied.miss > (framing?.r ?? 1) * 0.01 && drag === 'reach'
                            ? `Can't get there with ${copied.bones.join(', ')}: raise reach bones`
                            : copied.changed
                                ? `Copied to ${copied.bones.join(', ')}`
                                : 'The other side is already the same';
                    refreshPose();
                }
                else {
                    editor.clear();
                    stash();
                    poseHint = '';
                    refreshPose();
                }
            },
        }), inputField({
            value: poseComment,
            placeholder: 'What should change?',
            lines: 2,
            handleChange: (v) => {
                poseComment = v;
                sent = '';
            },
        }), 
        // the debug sink is the dev server's: on the published site there is only Copy
        debugSink.url
            ? row3d({ weights: [3, 2] }, button3d({
                label: 'Send to Claude',
                disabled: () => fileNotes().size === 0,
                handleClick: send,
            }), button3d({
                label: 'Copy',
                title: 'Copy as JSON',
                handleClick: copy,
            }))
            : button3d({ label: 'Copy as JSON', handleClick: copy }));
    }
    ;
    posePanel.svg = posePanelContent(poseLines());
    function enterPose() {
        if (editor || !loaded || !scene || !camera)
            return;
        const skeleton = loaded.skeletons[0];
        const model = loaded.rootNodes.find((n) => n instanceof BABYLON.TransformNode);
        if (!skeleton || !model)
            return;
        // back on a subject corrected before: the frame it was corrected on, not
        // wherever the clip has got to, which looked as if the correction were lost
        const last = unposed && !paused ? nextCorrected() : undefined;
        unposed = false;
        if (last)
            showFrame(last.clip, last.time);
        else
            setPlaying(false);
        const joints = skeleton.bones
            .map((b) => b.getTransformNode())
            .filter((n) => n != null);
        // each bone's rest turn, for copying a branch to the other side
        const rest = new Map();
        for (const b of skeleton.bones) {
            const n = b.getTransformNode();
            if (!n)
                continue;
            const q = new BABYLON.Quaternion();
            b.getRestMatrix().decompose(undefined, q);
            rest.set(n, q);
        }
        editor = poseEditor({
            scene,
            camera,
            joints,
            model,
            size: framing?.r ?? 1,
            drag,
            chain: chainBones(),
            mirror,
            rest,
            clips: loaded.animationGroups,
            handleChange: () => {
                stash();
                sent = '';
                poseHint = '';
                refreshPose();
            },
        });
        editingKey = '';
        editingFile = shownMesh?.path ?? '';
        // after the clip writes a frame: a new frame starts from the clip (or what was
        // kept for it), and this frame's corrections go back on
        afterAnimations = scene.onAfterAnimationsObservable.add(() => {
            if (!editor)
                return;
            const k = frameKey();
            if (k !== editingKey) {
                stash();
                editor.clear(false);
                editingKey = k;
                const kept = fileNotes().get(k);
                if (kept)
                    editor.load(kept.bones, kept.moves);
                refreshPose();
            }
            editor.apply();
        });
        refreshPose(true);
    }
    function leavePose() {
        if (!editor)
            return;
        stash();
        if (afterAnimations)
            scene?.onAfterAnimationsObservable.remove(afterAnimations);
        afterAnimations = null;
        editor.dispose();
        editor = null;
        editingKey = '';
        editingFile = '';
    }
    posePanel.addEventListener('paneltoggle', (e) => {
        if (e.detail?.open)
            enterPose();
        else
            leavePose();
    });
    // a lowish sun from one side of the view, so the shadow falls where it is seen
    const sun = b3dSun({
        x: 0.64,
        y: -0.9,
        z: -0.86,
        intensity: 0.9,
        shadowTextureSize: 2048,
    });
    // who made it and its licence, over the view: a system panel, open at the start, so
    // the bar's button puts it away and brings it back. On a phone it covered half the model,
    // so there it starts closed and the credit is a line under the view
    const narrow = matchMedia('(max-width: 720px)').matches;
    const creditPanel = b3dPanel({
        icon: 'bookOpen',
        title: 'Credit',
        exclusive: 'off',
        open: !narrow,
    });
    creditPanel.screenAnchor = { left: '2vmin', bottom: '2vmin' };
    function showCredit(e) {
        const by = (e.section && catalogues[e.section]?.credit) || 'Tonio Loewald';
        creditPanel.svg = panel3d({ width: 300 }, textBlock3d({
            lines: [
                e.name,
                `By ${by}`,
                e.license.startsWith('CC BY')
                    ? `${e.license}: free to use, share and adapt, with credit`
                    : `${e.license}: public domain, no conditions`,
                ...(e.made_for ? [`Made for ${e.made_for}`] : []),
            ],
        }));
    }
    const viewer = b3d({
        clearColor: '#3a3d42',
        // the bar's headset button offers VR and passthrough, where the device has both
        xrPassthrough: 'offer',
        sceneCreated(owner) {
            scene = owner.scene;
            studioEnvironment(scene, { intensity: 0.8 });
            // the meshes face +Z: start in front of them, a little to one side
            camera = new BABYLON.ArcRotateCamera('library-cam', Math.PI / 2 - 0.55, Math.PI / 2.4, 3, BABYLON.Vector3.Zero(), scene);
            camera.minZ = 0.01;
            camera.wheelDeltaPercentage = 0.02;
            // attached the scene's way, once: attaching it here as well (with preventDefault)
            // and adding touchOrbit twice made presses on the system bar miss
            owner.setActiveCamera(camera);
            // _nocast: the ground takes the subject's shadow and casts none
            ground = BABYLON.MeshBuilder.CreateDisc('library-ground_nocast', { radius: 1, tessellation: 64 }, scene);
            ground.rotation.x = Math.PI / 2;
            const mat = new BABYLON.StandardMaterial('library-ground', scene);
            mat.diffuseColor = new BABYLON.Color3(0.36, 0.37, 0.39);
            mat.specularColor = BABYLON.Color3.Black();
            ground.material = mat;
            // a backdrop: left out in passthrough, where your own floor is the ground
            ground.metadata = { b3dBackdrop: true };
            owner.register({ meshes: [ground] });
            void show(wanted.mesh, wanted.clip);
        },
    }, b3dLight({ intensity: 0.55 }), sun, creditPanel);
    // what is on show, for a headset: life size, a step ahead, standing on your floor
    let framing = null;
    function frameLifeSize() {
        const v = viewer;
        if (!framing || !v.xrActive)
            return;
        const { centre, r } = framing;
        v.xrFrame(centre, r, {
            across: r,
            distance: Math.max(1.5, r * 1.3),
            height: centre.y,
        });
    }
    viewer.addEventListener('xrenter', frameLifeSize);
    async function show(mesh, clip) {
        wanted = { mesh, clip };
        if (!scene)
            return;
        const mine = ++token;
        for (const s of springs)
            s.dispose();
        springs = [];
        loaded?.dispose();
        loaded = null;
        current = null;
        clipNames = [];
        leavePose();
        clipBar.remove();
        levelBar.remove();
        playbackPanel.hide();
        playbackPanel.remove();
        posing ||= posePanel.isOpen;
        posePanel.hide();
        posePanel.remove();
        framing = null;
        // a new subject starts afresh: playing, at normal speed
        paused = false;
        speed = 1;
        if (!mesh)
            return;
        let gltf = null;
        const container = await BABYLON.LoadAssetContainerAsync(meshUrl(mesh, base), scene, {
            pluginOptions: {
                gltf: { onParsed: (data) => (gltf = data.json) },
            },
        });
        if (mine !== token) {
            container.dispose();
            return;
        }
        container.addAllToScene();
        loaded = container;
        viewer.register({
            meshes: container.meshes.filter((m) => m.getTotalVertices() > 0),
        });
        // frame it, standing on the ground
        let lo = new BABYLON.Vector3(Infinity, Infinity, Infinity);
        let hi = new BABYLON.Vector3(-Infinity, -Infinity, -Infinity);
        for (const m of container.meshes) {
            if (!m.getTotalVertices())
                continue;
            m.computeWorldMatrix(true);
            const b = m.getBoundingInfo().boundingBox;
            lo = BABYLON.Vector3.Minimize(lo, b.minimumWorld);
            hi = BABYLON.Vector3.Maximize(hi, b.maximumWorld);
        }
        if (isFinite(lo.x)) {
            const size = hi.subtract(lo);
            const r = Math.max(size.x, size.y, size.z);
            // stand it on the ground at the origin: a mesh made centred on its middle
            // would otherwise sink through the floor in a headset
            const shift = new BABYLON.Vector3(-(lo.x + hi.x) / 2, -lo.y, -(lo.z + hi.z) / 2);
            for (const node of container.rootNodes)
                if (node instanceof BABYLON.TransformNode)
                    node.position.addInPlace(shift);
            const centre = new BABYLON.Vector3(0, size.y * 0.45, 0);
            framing = { centre, r };
            camera.setTarget(centre.clone());
            camera.radius = r * 1.7;
            camera.lowerRadiusLimit = r * 0.3;
            camera.upperRadiusLimit = r * 6;
            ground.position.set(0, -r * 0.002, 0);
            ground.scaling.setAll(r * 0.9);
            // the shadow reaches as far as the camera can back off, and its normal bias
            // (which pulls a silhouette in) is a small fraction of the subject: the
            // default 4 cm all but erased a cat's shadow
            const sunAttrs = sun;
            sunAttrs.activeDistance = Math.max(2, r * 8);
            sunAttrs.shadowMaxZ = Math.max(2, r * 8);
            sunAttrs.shadowNormalBias = Math.min(0.04, Math.max(0.002, r * 0.012));
            frameLifeSize(); // a subject loaded during a session
        }
        // springs the file carries swing its tail and ears on top of the clip
        // (follow: they aim at the clip's pose, and lag, overshoot and settle)
        springs = springChainsOn(scene, container.transformNodes, readSpringChains(gltf), { follow: true });
        if (levels.length > 1)
            viewer.append(levelBar);
        const groups = container.animationGroups;
        for (const g of groups)
            g.stop();
        if (groups.length) {
            const pick = groups.find((g) => g.name === clip) ??
                groups.find((g) => g.name === 'idle') ??
                groups[0];
            clipNames = groups.map((g) => g.name);
            play(pick.name);
            viewer.append(clipBar, playbackPanel);
            unposed = true;
            if (container.skeletons.length) {
                viewer.append(posePanel);
                if (posing)
                    posePanel.show();
                posing = false;
            }
        }
    }
    const view = div({ class: 'lib-view' }, viewer);
    // ---- the list
    // "all" rather than "": a select can read an empty value as nothing chosen
    const sectionMenu = makeSelect({
        title: 'section',
        value: section || 'all',
        options: [
            { caption: 'All', value: 'all' },
            ...LIBRARY_SECTIONS.map((s) => ({ caption: s.title, value: s.id })),
        ],
    });
    const levelMenu = makeSelect({
        title: 'how far along',
        value: level,
        options: LIBRARY_LEVELS.map((l) => ({ caption: l.title, value: l.id })),
    });
    sectionMenu.addEventListener('change', () => {
        const v = sectionMenu.value;
        section = v === 'all' ? '' : v;
        filterList();
    });
    levelMenu.addEventListener('change', () => {
        level = (levelMenu.value ||
            'reference');
        filterList();
    });
    const search = input({
        class: 'lib-search',
        type: 'search',
        placeholder: 'Search the library: bird, female manga, destruction…',
        'aria-label': 'search the library',
    });
    const count = div({ class: 'lib-count' });
    // what could not be read: its own line, so the count never writes over it
    const notice = div({ class: 'lib-notice', role: 'status', hidden: true });
    const list = div({ class: 'lib-list', role: 'listbox' });
    const detail = div({ class: 'lib-detail' });
    search.addEventListener('input', filterList);
    // Which column a narrow screen shows; a wide one shows both and ignores it. Never
    // scrollIntoView here: it scrolls ancestors that hide their overflow, which a
    // person then cannot scroll back.
    function showing(which) {
        detail.parentElement?.setAttribute('data-showing', which);
        if (which === 'detail')
            detail.scrollTop = 0;
    }
    const back = button({
        class: 'lib-back',
        title: 'Back to the list',
        onClick: () => showing('list'),
    }, '‹ Library');
    // One row an entry, made once: searching shows and hides them, so the row with the
    // focus keeps it (the filter keeps the entries' order, so the rows never move).
    const rows = new Map();
    function filterList() {
        if (!entries)
            return;
        const shown = new Set(filterEntries(entries, search.value, level, section || undefined));
        count.textContent = `${shown.size} of ${entries.length}`;
        for (const [e, row] of rows)
            row.hidden = !shown.has(e);
    }
    function markCurrent() {
        for (const [e, row] of rows)
            row.setAttribute('aria-current', String(e === selected));
    }
    function makeRows(all) {
        rows.clear();
        for (const e of all)
            rows.set(e, button({
                class: 'lib-row',
                role: 'option',
                'aria-current': 'false',
                onClick: () => {
                    choose(e);
                    // on a narrow screen the subject takes the list's place (see the styles)
                    showing('detail');
                },
            }, img({
                src: e.thumb
                    ? fileUrl(e, e.thumb, base)
                    : e.reference
                        ? fileUrl(e, e.reference, base)
                        : '',
                alt: '',
                loading: 'lazy',
            }), span(span({ class: 'lib-name' }, e.name), span({ class: 'lib-badge' }, STATUS_BADGE[entryStatus(e)]), span({ class: 'lib-meta' }, e.plan ?? e.kind ?? ''))));
        list.replaceChildren(...rows.values());
    }
    function choose(e) {
        leavePose(); // the last subject's corrections kept under its own file
        selected = e;
        markCurrent();
        const mesh = previewMesh(e);
        const rigged = e.rigged?.meshes ?? [];
        levels = [...(rigged.length ? rigged : e.meshes)].sort((a, b) => b.triangles - a.triangles);
        shownMesh = mesh;
        // no mesh to show: no view, the status line says so and the sheet takes the space
        view.hidden = !mesh;
        showCredit(e);
        const items = downloads(e);
        detail.replaceChildren(back, h3(e.name), p({ class: 'lib-meta' }, [
            e.plan ?? e.kind,
            ...e.tags.filter((t) => t !== (e.kind ?? '').split(' ').pop() &&
                t !== e.made_for?.toLowerCase().replace(/ 3d$/, '')),
        ]
            .filter(Boolean)
            .join(' · '), e.made_for ? ` · made for ${e.made_for}` : ''), p(statusText(e)), view, 
        // with a view, the credit panel over it says this (not on a phone: see creditPanel)
        mesh && !narrow
            ? ''
            : p({ class: 'lib-license' }, `By ${(e.section && catalogues[e.section]?.credit) || 'Tonio Loewald'}, `, a({ href: webUrl(e.licenseUrl), target: '_blank', rel: 'noopener' }, e.license), e.license.startsWith('CC BY')
                ? ': free to use, share and adapt, with credit.'
                : ': public domain, no conditions.'), 
        // the sheet straight after the view: it is what you look at; the downloads are reference
        ...(e.reference
            ? [
                h3('Reference'),
                a({
                    href: fileUrl(e, e.reference, base),
                    target: '_blank',
                    rel: 'noopener',
                }, img({
                    class: 'lib-sheet',
                    src: fileUrl(e, e.reference, base),
                    alt: `${e.name}: reference sheet`,
                })),
                e.references.length > 1
                    ? div({ class: 'lib-sheets' }, ...e.references
                        .filter((r) => r !== e.reference && !r.endsWith('-thumb.jpg'))
                        .map((r) => a({
                        href: fileUrl(e, r, base),
                        target: '_blank',
                        rel: 'noopener',
                    }, img({
                        src: fileUrl(e, r, base),
                        alt: r.split('/').pop(),
                        loading: 'lazy',
                    }))))
                    : '',
            ]
            : []), ...(items.length
            ? [
                h3('Download'),
                elements.ul({ class: 'lib-downloads' }, ...items.map((d) => elements.li(a({ href: meshUrl(d.mesh, base), download: '' }, d.mesh.path.split('/').pop()), ` · ${d.label}, ${formatBytes(d.mesh.bytes)}`))),
            ]
            : []), e.original
            ? p({ class: 'lib-meta' }, `The full-detail original (${(e.original.triangles / 1e6).toFixed(e.original.triangles >= 1e6 ? 1 : 2)}M triangles, ${formatBytes(e.original.bytes)}) is kept, not served: too big for the CDN.`)
            : '', e.note ? p({ class: 'lib-meta' }, e.note) : '');
        void show(mesh);
    }
    async function start() {
        count.textContent = 'Loading…';
        const lib = await loadLibrary(base);
        catalogues = lib.catalogues;
        entries = lib.entries;
        makeRows(entries);
        filterList();
        notice.hidden = !lib.failed.length;
        notice.textContent = `Could not load: ${lib.failed.join(', ')}`;
        // open on something that moves, else something with a mesh
        const first = filterEntries(entries, '', 'animations', section || undefined)[0] ??
            filterEntries(entries, '', 'model', section || undefined)[0] ??
            entries[0];
        if (first)
            choose(first);
    }
    const el = div({ class: 'tosi-library', 'data-showing': 'list' }, div({ class: 'lib-side' }, search, div({ class: 'lib-filters' }, sectionMenu, levelMenu), count, notice, list), detail);
    // for an agent or a test: what the Pose panel would send now
    Object.defineProperty(el, 'pose', {
        get: () => ({
            editing: editingKey,
            note: poseNote(),
            get drag() {
                return drag;
            },
            set drag(d) {
                drag = d;
                if (editor)
                    editor.drag = d;
                refreshPose(true);
            },
            /** The move handle on the joint last pressed, while the Pose panel is open. */
            get handle() {
                return editor?.handle ?? null;
            },
            /** The editor itself while the Pose panel is open (`select`, `copyAcross`). */
            get editor() {
                return editor;
            },
            /** How many bones a reach bends (Infinity: up to where the limb meets the body). */
            get chain() {
                return chainBones();
            },
            set chain(n) {
                chain = Number.isFinite(n)
                    ? Math.max(2, Math.min(n, CHAIN_ALL))
                    : CHAIN_ALL;
                if (editor)
                    editor.chain = chainBones();
                refreshPose(true);
            },
            get mirror() {
                return mirror;
            },
            set mirror(on) {
                mirror = on;
                if (editor)
                    editor.mirror = on;
                refreshPose(true);
            },
            /**
             * Take a note's corrections back (they show on their frames while the Pose
             * panel is open) and look through its camera: how the agent sees what was
             * sent. The note's file must be the one shown.
             */
            load(note) {
                if (note.mesh !== shownMesh?.path)
                    return `showing ${shownMesh?.path}, not ${note.mesh}`;
                for (const f of note.frames)
                    fileNotes().set(`${f.clip}@${f.time.toFixed(3)}`, { ...f });
                const model = loaded?.rootNodes.find((n) => n instanceof BABYLON.TransformNode);
                if (model && camera) {
                    const W = model.computeWorldMatrix(true);
                    const at = (p) => BABYLON.Vector3.TransformCoordinates(BABYLON.Vector3.FromArray(p), W);
                    camera.setTarget(at(note.camera.target));
                    camera.setPosition(at(note.camera.position));
                }
                refreshPose(true);
                return 'ok';
            },
            /** Play a clip and pause it `at` seconds in (a pose to look at). */
            show(clip, at) {
                if (at != null)
                    showFrame(clip, at);
                else
                    play(clip);
            },
        }),
    });
    void start();
    return el;
}
//# sourceMappingURL=library-browser.js.map