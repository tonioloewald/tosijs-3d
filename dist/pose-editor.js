/*#
# pose editor

**Drag a skinned model's joints on a paused frame**, three ways
([[pose-solve]]): **reach** moves a joint and the bones above it bend to
follow (two, or `chain` of them), **bend** swings a middle joint (an elbow, a knee) round the line
through the joints either side of it, **turn** turns the bone above a joint
toward the pointer, what hangs from it coming along. The skeleton is drawn
over the body: a dot at every joint and at the tip of every last bone, the
same size on screen however far away the model is.

```javascript
import { poseEditor } from 'tosijs-3d/pose-editor'

const editor = poseEditor({ scene, camera, joints, model, size })
editor.drag = 'bend'
scene.onAfterAnimationsObservable.add(() => editor.apply())
```

`joints` are the skin's bone nodes (`skeleton.bones.map(b => b.getTransformNode())`),
`model` the node whose space is the file's (a glTF's `__root__`), `size` the
model's largest extent.

Every change is a local rotation on a bone's node, kept as an OVERRIDE:
`apply()` puts them back after a clip has written its frame, so call it from
`onAfterAnimationsObservable`. `changes()` and `moves()` say what was done in
the file's own terms (node rotations; points in the model's space), which is
what a `PoseNote` carries. `clear()` puts the frame back (`clear(false)`
only forgets: the clip has written another frame), `load()` restores
changes kept earlier, `undo()` takes back the last drag.

**Chain** (`editor.chain`, default 2) is how many bones a reach bends. Two
always works as it always has; a longer chain is shared along the bones
(`reachChain`) and stops where the limb meets the body: at the root bone, or at
a bone with two or more branches hanging from it (a chest with a neck and two
arms, a hand with fingers, a beholder's body with its stalks). `Infinity`
bends everything up to there.

**Mirror** (`editor.mirror = true`) makes every drag on one side the other
side's too: each bone the drag turned whose name has a side (`forearm.L`,
`upperarm_r`, `LeftHand`: `mirrorName`) passes its turn, reflected across the
model's middle (the file's x = 0 plane), to the bone named for the other side.
**`copyAcross()`** copies what is there instead: it does on the other side what a
drag on the selected dot (or the one moved last) does on this one. In reach the
dot is the target: the other side's joint goes to the same place, mirrored, by
bending `chain` bones, which take this side's shape (an elbow points the same
way). In bend it copies the two bones either side of the joint, in turn the one
bone above it. What hangs further out rides along with its own pose, and what is
further in stays. For a whole limb: reach, its last dot, and a chain that takes
it all in. It needs `rest` (each bone's rest rotation).

The dots say what a drag will do. Point at one (or press it) and it turns
yellow, the bones the drag will bend are drawn solid green from joint to joint
(what `copyAcross` copies, too), and what hangs from it keeps its colour; branches that only ride along fade a little and the rest fade to 60%.
The joint last pressed stays selected and carries a move handle, three arrows
along the scene's axes: dragging an arrow moves the joint along that axis only
(dragging the dot moves it in the plane facing you). A click on empty space (or
Escape) lets go of it.

**Minor bones** are the ones a pose seldom needs: a wing's feathers, helper
bones that follow a limb. A file marks them with `"pose": "minor"` in the bone
node's glTF `extras` (`isMinorBone`), and their dots and lines are small and
faint until pointed at, pressed or turned by a drag. Where two dots overlap,
a press takes the major one.

**Followers** go with the bone they hang from, as a wing's feathers sweep back
while its arm folds. A file marks one with `"follow": "fold"` in the same
`extras`: the clip that shows the movement, whose first and last frames say how
far the follower turns for how far its parent does (`followTurn`). Give the
editor the file's `clips`. A follower can still be dragged on its own.

**Rolls**: dragging a joint says where a bone points, not how it turns about
itself. A bone marked `"roll": "fold"` (a wing's arm) takes that from the clip
too (`rollWith`), in reach and turn: point the arm back and the wing lies down
against the body, where it would otherwise stand on edge.

A press on a dot is the editor's and the camera never sees it; a press
anywhere else orbits as before. Mouse and touch; a headset's controllers do
not drag yet.
*/
/*{ "parent": "aim" }*/
import * as BABYLON from '@babylonjs/core';
import { pickPanelLayers, pointerClaimedByPanel } from './frame-panel.js';
import { bendTurn, followTurn, mirrorName, reachChain, reachTurn, rollWith, turnToward, quad, triple, } from './pose-solve.js';
/**
 * A bone marked as one a pose seldom needs: `"pose": "minor"` in its glTF node's
 * `extras`, which Babylon's loader keeps at `metadata.gltf.extras`.
 */
export function isMinorBone(node) {
    return node.metadata?.gltf?.extras?.pose === 'minor';
}
const V = (p) => ({ x: p.x, y: p.y, z: p.z });
const B = (p) => new BABYLON.Vector3(p.x, p.y, p.z);
const Q = (q) => new BABYLON.Quaternion(q.x, q.y, q.z, q.w);
/** Turning a world matrix about a point: W × T(-p) × R(q) × T(to ?? p). */
function turned(W, p, q, to = p) {
    const R = new BABYLON.Matrix();
    if (q)
        BABYLON.Matrix.FromQuaternionToRef(Q(q), R);
    else
        R.copyFrom(BABYLON.Matrix.Identity());
    return W.multiply(BABYLON.Matrix.Translation(-p.x, -p.y, -p.z))
        .multiply(R)
        .multiply(BABYLON.Matrix.Translation(to.x, to.y, to.z));
}
export function poseEditor(options) {
    const { scene, camera, model, size } = options;
    const joints = options.joints.filter((n) => n != null);
    const set = new Set(joints);
    const parentOf = (n) => set.has(n.parent)
        ? n.parent
        : null;
    const childrenOf = new Map();
    for (const n of joints) {
        const p = parentOf(n);
        if (p)
            childrenOf.set(p, [...(childrenOf.get(p) ?? []), n]);
    }
    const depth = (n) => {
        let d = 0;
        for (let p = parentOf(n); p; p = parentOf(p))
            d++;
        return d;
    };
    const ordered = [...joints].sort((a, b) => depth(a) - depth(b));
    const descendants = (n) => (childrenOf.get(n) ?? []).reduce((s, c) => s + 1 + descendants(c), 0);
    // each sided bone's twin on the other side, by name
    const byName = new Map(joints.map((n) => [n.name, n]));
    const twin = new Map();
    for (const n of joints) {
        const other = byName.get(mirrorName(n.name) ?? '');
        if (other && other !== n)
            twin.set(n, other);
    }
    function refresh() {
        model.computeWorldMatrix(true);
        for (const n of ordered)
            n.computeWorldMatrix(true);
    }
    const head = (n) => n.getAbsolutePosition().clone();
    // A LAST BONE'S TIP: along its own +Y (the axis a Blender bone lies on, which
    // glTF keeps), a little over half as long as the bone above it.
    function tipOf(n) {
        const h = head(n);
        const p = parentOf(n);
        const len = p ? 0.6 * BABYLON.Vector3.Distance(h, head(p)) : size * 0.05;
        const dir = BABYLON.Vector3.TransformNormal(BABYLON.Axis.Y, n.getWorldMatrix()).normalize();
        return h.add(dir.scale(Math.max(len, size * 0.01)));
    }
    // where a bone ends: its main child's head (the one most hangs from), or its tip
    function tailOf(n) {
        const kids = childrenOf.get(n) ?? [];
        if (!kids.length)
            return tipOf(n);
        const main = kids.reduce((a, b) => descendants(b) > descendants(a) ? b : a);
        return head(main);
    }
    /** Where a dot is: its bone's head, or a last bone's tip. */
    const endOf = (d) => (d.tip ? tipOf(d.node) : head(d.node));
    const label = (d) => (d.tip ? `${d.node.name} tip` : d.node.name);
    const turnsNow = () => new Map(joints.map((n) => [
        n,
        (n.rotationQuaternion ?? BABYLON.Quaternion.Identity()).clone(),
    ]));
    /** Set a node's rotation so its world matrix's turn is `W`'s (its position stays). */
    function setWorld(n, W) {
        const parent = n.parent;
        const PW = parent.computeWorldMatrix(true).clone().invert();
        const L = W.multiply(PW);
        const s = new BABYLON.Vector3();
        const r = new BABYLON.Quaternion();
        const t = new BABYLON.Vector3();
        L.decompose(s, r, t);
        if (n.rotationQuaternion)
            n.rotationQuaternion.copyFrom(r);
        else
            n.rotationQuaternion = r;
        n.computeWorldMatrix(true);
        touched.add(n);
    }
    const worldOf = (n) => n.computeWorldMatrix(true).clone();
    // the bones the drag in progress has turned, and their turns: a paused clip still
    // writes its frame every frame, so these go back on after it, as overrides do
    const touched = new Set();
    let dragRot = new Map();
    // ---- the handles: dots and lines, over the body (group 1, depth cleared)
    scene.setRenderingAutoClearDepthStencil(1, true, true, false);
    const material = (name, hex, alpha = 1) => {
        const m = new BABYLON.StandardMaterial(name, scene);
        m.disableLighting = true;
        m.emissiveColor = BABYLON.Color3.FromHexString(hex);
        m.alpha = alpha;
        return m;
    };
    // what a drag leaves alone FADES rather than going grey: grey dots were lost
    // against the body, and a faded one can still be found and pressed
    const RIDE = 0.8;
    const STILL = 0.6;
    // a minor bone, until it is the one in use
    const MINOR = 0.3;
    const MINOR_SIZE = 0.6;
    // the bones a drag bends: bigger dots, and bars this wide (in dots) between them
    const CHAIN_SIZE = 1.25;
    const BAR = 0.4;
    const BAR_ALPHA = 0.75;
    const minor = new Set(joints.filter(options.minor ?? isMinorBone));
    const jointMat = material('pose-joint', '#64d2ff');
    const tipMat = material('pose-tip', '#ff9f0a');
    const lastMat = material('pose-last', '#ffd60a');
    const chainMat = material('pose-chain', '#30d158');
    const barMat = material('pose-bar', '#30d158', BAR_ALPHA);
    const rideMat = material('pose-ride', '#64d2ff', RIDE);
    const rideTipMat = material('pose-ride-tip', '#ff9f0a', RIDE);
    const stillMat = material('pose-still', '#64d2ff', STILL);
    const stillTipMat = material('pose-still-tip', '#ff9f0a', STILL);
    const minorMat = material('pose-minor', '#64d2ff', MINOR);
    const minorTipMat = material('pose-minor-tip', '#ff9f0a', MINOR);
    const mats = [
        jointMat,
        tipMat,
        lastMat,
        chainMat,
        barMat,
        rideMat,
        rideTipMat,
        stillMat,
        stillTipMat,
        minorMat,
        minorTipMat,
    ];
    const dots = [];
    const byMesh = new Map();
    const addDot = (node, tip) => {
        const mesh = BABYLON.MeshBuilder.CreateSphere(`pose-${node.name}${tip ? '-tip' : ''}`, { diameter: 1, segments: 8 }, scene);
        mesh.material = tip ? tipMat : jointMat;
        mesh.renderingGroupId = 1;
        mesh.isPickable = true;
        mesh.metadata = { poseHandle: true };
        const d = { mesh, node, tip };
        dots.push(d);
        byMesh.set(mesh, d);
    };
    for (const n of joints) {
        addDot(n, false);
        if (!childrenOf.get(n)?.length)
            addDot(n, true);
    }
    const linePoints = () => {
        const out = [];
        for (const n of joints) {
            const p = parentOf(n);
            if (p)
                out.push([head(p), head(n)]);
            if (!childrenOf.get(n)?.length)
                out.push([head(n), tipOf(n)]);
        }
        return out;
    };
    // a line per bone segment: [head(p), head(n)] is p's, a last bone's tip line its own;
    // a line out to a minor bone is as faint as the bone
    const lineBones = () => {
        const out = [];
        for (const n of joints) {
            const p = parentOf(n);
            if (p)
                out.push({ bone: p, minor: minor.has(n) });
            if (!childrenOf.get(n)?.length)
                out.push({ bone: n, minor: minor.has(n) });
        }
        return out;
    };
    const segmentBones = lineBones();
    const LINE = {
        none: new BABYLON.Color4(0.85, 0.9, 1, 1),
        sel: new BABYLON.Color4(0.85, 0.9, 1, 1),
        desc: new BABYLON.Color4(0.85, 0.9, 1, 1),
        chain: new BABYLON.Color4(0.19, 0.82, 0.35, 1),
        ride: new BABYLON.Color4(0.85, 0.9, 1, RIDE),
        still: new BABYLON.Color4(0.85, 0.9, 1, STILL),
    };
    const minorLine = new BABYLON.Color4(0.85, 0.9, 1, MINOR);
    const lineColors = (roles) => segmentBones.map(({ bone, minor: faint }) => {
        const role = roles?.get(bone) ?? 'none';
        const used = role === 'chain' && minor.has(bone);
        const c = faint && !used ? minorLine : LINE[role];
        return [c, c];
    });
    refresh();
    let lines = BABYLON.MeshBuilder.CreateLineSystem('pose-bones', {
        lines: linePoints(),
        colors: lineColors(null),
        updatable: true,
        // without it a line's alpha is ignored and the faded bones draw solid
        useVertexAlpha: true,
    }, scene);
    lines.color = new BABYLON.Color3(1, 1, 1);
    lines.alpha = 0.8;
    lines.renderingGroupId = 1;
    lines.isPickable = false;
    // the same size on screen at any distance; bigger under a finger
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    const dotScale = coarse ? 0.035 : 0.02;
    let last = null;
    let hover = null;
    let dragging = null;
    // WHAT A DRAG ON `d` MOVES: the bones its solve turns (green at their joints), the
    // selection and what hangs from it (moves with it), the rest of what hangs from a
    // turned bone (rides along), and in mirror mode the same on the other side
    function chainOf(d) {
        const b = d.node;
        const p = parentOf(b);
        if (drag === 'reach') {
            const bones = reachBones(d);
            if (bones.length || !d.tip)
                return bones;
        }
        if (d.tip)
            return drag === 'turn' || drag === 'reach' ? [b] : [];
        return p ? [p] : [];
    }
    // THE BONES A REACH BENDS, top first: `chain` of them above the dragged joint (a
    // tip's own bone counts). Two as ever; past two, the chain stops where the limb
    // meets the body: the root bone, or a bone two or more branches hang from
    const branches = (n) => (childrenOf.get(n) ?? []).filter((c) => childrenOf.get(c)?.length).length;
    function reachBones(d) {
        const out = [];
        let x = d.tip ? d.node : parentOf(d.node);
        while (x && out.length < Math.max(2, chain)) {
            if (out.length >= 2 && (branches(x) > 1 || !parentOf(x)))
                break;
            out.unshift(x);
            x = parentOf(x);
        }
        return out.length >= 2 ? out : [];
    }
    const subtree = (n) => [
        n,
        ...(childrenOf.get(n) ?? []).flatMap(subtree),
    ];
    function sidesOf(d) {
        const sides = [[d.node, chainOf(d)]];
        const t = twin.get(d.node);
        if (mirror && t)
            sides.push([t, chainOf(d).map((c) => twin.get(c) ?? c)]);
        return sides;
    }
    function rolesFor(d) {
        const roles = new Map();
        for (const [node, chain] of sidesOf(d)) {
            for (const c of chain)
                for (const x of subtree(c))
                    if (!roles.has(x))
                        roles.set(x, 'ride');
            for (const x of subtree(node))
                roles.set(x, 'desc');
            for (const c of chain)
                roles.set(c, 'chain');
            if (!d.tip)
                roles.set(node, 'sel');
        }
        for (const n of joints)
            if (!roles.has(n))
                roles.set(n, 'still');
        return roles;
    }
    // THE CHAIN AS SOLID BARS, joint to joint: a tint on small dots did not say what a
    // drag would bend, nor (the same bones) what `copyAcross` would copy
    const bars = [];
    function drawChain(focus, eye) {
        let used = 0;
        for (const [node, chain] of focus ? sidesOf(focus) : []) {
            const end = endOf({ ...focus, node });
            const points = [...chain.map(head), end];
            for (let i = 0; i + 1 < points.length; i++) {
                const along = points[i + 1].subtract(points[i]);
                const length = along.length();
                if (length < 1e-6)
                    continue;
                let bar = bars[used];
                if (!bar) {
                    bar = BABYLON.MeshBuilder.CreateCylinder(`pose-bar-${used}`, { height: 1, diameter: 1, tessellation: 10 }, scene);
                    bar.material = barMat;
                    bar.renderingGroupId = 1;
                    bar.isPickable = false;
                    bar.rotationQuaternion = new BABYLON.Quaternion();
                    bars.push(bar);
                }
                used++;
                bar.setEnabled(true);
                bar.position.copyFrom(points[i]).addInPlace(along.scale(0.5));
                const width = BABYLON.Vector3.Distance(eye, bar.position) * dotScale * BAR;
                bar.scaling.set(width, length, width);
                BABYLON.Quaternion.FromUnitVectorsToRef(BABYLON.Axis.Y, along.scale(1 / length), bar.rotationQuaternion);
            }
        }
        for (const bar of bars.slice(used))
            bar.setEnabled(false);
    }
    function drawHandles() {
        refresh();
        const eye = camera.globalPosition;
        const focus = dragging ?? hover ?? last;
        const roles = focus ? rolesFor(focus) : null;
        const twinOf = (d) => d.tip === focus?.tip && d.node === twin.get(focus.node);
        for (const d of dots) {
            const at = d.tip ? tipOf(d.node) : head(d.node);
            d.mesh.position.copyFrom(at);
            const role = roles?.get(d.node);
            const lit = !!focus && (d === focus || (mirror && twinOf(d)));
            const faint = minor.has(d.node) && !lit && role !== 'chain';
            d.mesh.scaling.setAll(BABYLON.Vector3.Distance(eye, at) *
                dotScale *
                (faint ? MINOR_SIZE : role === 'chain' || lit ? CHAIN_SIZE : 1));
            d.mesh.material = lit
                ? lastMat
                : faint
                    ? d.tip
                        ? minorTipMat
                        : minorMat
                    : d.tip
                        ? role === 'ride'
                            ? rideTipMat
                            : role === 'still'
                                ? stillTipMat
                                : tipMat
                        : role === 'chain'
                            ? chainMat
                            : role === 'ride'
                                ? rideMat
                                : role === 'still'
                                    ? stillMat
                                    : jointMat;
        }
        drawChain(focus, eye);
        lines = BABYLON.MeshBuilder.CreateLineSystem('pose-bones', {
            lines: linePoints(),
            colors: lineColors(roles),
            instance: lines,
        });
        // the move handle rides on the joint last pressed, unless it is being dragged
        if (last && !gizmoSession) {
            proxy.position.copyFrom(last.tip ? tipOf(last.node) : head(last.node));
            if (gizmo.attachedNode !== proxy)
                gizmo.attachedNode = proxy;
        }
        else if (!last && gizmo.attachedNode)
            gizmo.attachedNode = null;
    }
    const drawObserver = scene.onBeforeRenderObservable.add(drawHandles);
    // ---- overrides, moves and undo
    let overrides = new Map();
    let moveList = [];
    const history = [];
    const cloneOverrides = (m) => new Map([...m].map(([n, o]) => [n, { was: o.was.clone(), now: o.now.clone() }]));
    function apply() {
        const put = (n, q) => {
            if (n.rotationQuaternion)
                n.rotationQuaternion.copyFrom(q);
            else
                n.rotationQuaternion = q.clone();
        };
        for (const [n, o] of overrides)
            put(n, o.now);
        for (const [n, q] of dragRot)
            put(n, q);
    }
    function putBack(m) {
        for (const [n, o] of m)
            n.rotationQuaternion?.copyFrom(o.was);
    }
    // ---- copying to the other side: a bone's turn from its rest, in the world,
    // reflected across the file's x = 0 plane and put on its twin's rest
    const restLocal = options.rest;
    const rotation = (q) => {
        const m = new BABYLON.Matrix();
        BABYLON.Matrix.FromQuaternionToRef(q, m);
        return m;
    };
    const inverse = (m) => m.clone().invert();
    const restWorld = new Map();
    function restWorldOf(n) {
        const kept = restWorld.get(n);
        if (kept)
            return kept;
        const p = parentOf(n);
        // above the top bone, the nodes the clips do not move (an armature, the file's root)
        let above;
        if (p)
            above = restWorldOf(p);
        else {
            above = n.parent
                ? n.parent.computeWorldMatrix(true).clone()
                : BABYLON.Matrix.Identity();
            above.setTranslationFromFloats(0, 0, 0);
        }
        const W = rotation(restLocal?.get(n) ?? BABYLON.Quaternion.Identity()).multiply(above);
        restWorld.set(n, W);
        return W;
    }
    /** The dot moved last: what `copyAcross` copies when none is selected. */
    let moved = null;
    // A DOT COPIED ACROSS IS A TARGET: the other side's joint goes to the mirrored place
    // by the bones a drag on this one bends, as many as `chain` says. They take this
    // side's shape first (so an elbow points the same way), then reach for the place:
    // the two differ when what they hang from does
    function copyAcross() {
        const from = last ?? moved;
        const other = from && twin.get(from.node);
        if (!from || !other || !restLocal)
            return null;
        const to = { mesh: from.mesh, node: other, tip: from.tip };
        refresh();
        const H = mirrorPlane();
        const [x, y, z] = modelPoint(endOf(from));
        const goal = BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(-x, y, z), model.computeWorldMatrix(true));
        const start = modelPoint(endOf(to));
        // the bones the drag turns, from the last one the two sides share (a chest) down
        const all = chainOf(from);
        const chainBones = all.slice(all.reduce((top, n, i) => (twin.has(n) ? top : i + 1), 0));
        // and the dot's own: a reach holds its turn, a bend shapes the joint between the two
        const bones = [...chainBones];
        if (!bones.length || (!from.tip && drag !== 'turn'))
            bones.push(from.node);
        const startRot = turnsNow();
        // a bone's turn since rest, in the world
        const turnOf = (n) => {
            const W = worldOf(n);
            W.setTranslationFromFloats(0, 0, 0);
            return inverse(restWorldOf(n)).multiply(W);
        };
        const reflected = (turn) => H.multiply(turn).multiply(H);
        touched.clear();
        for (const n of bones) {
            const t = twin.get(n);
            setWorld(t, restWorldOf(t).multiply(reflected(turnOf(n))));
        }
        refresh();
        if (drag === 'reach')
            reachWith(chainBones.map((n) => twin.get(n)), to, goal);
        // a wing's feathers hang from those bones as they do on this side
        for (const { node, parent } of followers) {
            const t = twin.get(node);
            const tp = twin.get(parent);
            if (!t || !tp || !bones.includes(parent) || bones.includes(node))
                continue;
            const rel = turnOf(node).multiply(inverse(turnOf(parent)));
            setWorld(t, restWorldOf(t).multiply(reflected(rel)).multiply(turnOf(tp)));
        }
        refresh();
        const turnedTo = new Map([...touched].map((n) => [n, n.rotationQuaternion.clone()]));
        touched.clear();
        const at = modelPoint(endOf(to));
        const changed = keep(startRot, turnedTo, {
            drag: 'mirror',
            joint: label(from),
            from: start,
            to: at,
        });
        return {
            bones: bones.map((n) => twin.get(n).name),
            changed,
            miss: Math.hypot(at[0] + x, at[1] - y, at[2] - z),
        };
    }
    // ---- the solve, for a dot dragged to `goal`
    let drag = options.drag ?? 'reach';
    let chain = options.chain ?? 2;
    let mirror = options.mirror ?? false;
    // the file's x = 0 plane, in the world's turns
    function mirrorPlane() {
        const across = BABYLON.Vector3.TransformNormal(BABYLON.Axis.X, model.computeWorldMatrix(true)).normalize();
        return BABYLON.Matrix.Reflection(BABYLON.Plane.FromPositionAndNormal(BABYLON.Vector3.Zero(), across));
    }
    // MIRROR: each bone the solve turned passes its change (in world space, since the
    // drag began) to its twin, reflected across the file's x = 0 plane; parents first,
    // so a twin's parent has its new turn when the twin's local turn is worked out
    function mirrorTurns(start) {
        const solved = new Set(touched);
        const H = mirrorPlane();
        let any = false;
        for (const n of ordered) {
            const t = twin.get(n);
            if (!solved.has(n) || !t || solved.has(t))
                continue;
            // world now = world at the start × D; the twin takes H × D × H (only the turn
            // matters: setWorld keeps where the twin's parent puts it)
            const D = start.get(n).clone().invert().multiply(worldOf(n));
            setWorld(t, start.get(t).multiply(H.multiply(D).multiply(H)));
            any = true;
        }
        return any;
    }
    const clipEnds = new Map();
    const endsIn = (clip, n) => {
        let ends = clipEnds.get(clip);
        if (!ends) {
            ends = new Map();
            for (const { target, animation } of clip.targetedAnimations) {
                if (animation.targetProperty !== 'rotationQuaternion')
                    continue;
                const keys = animation.getKeys();
                if (!keys.length)
                    continue;
                const at = (k) => {
                    const { x, y, z, w } = k.value;
                    return { x, y, z, w };
                };
                ends.set(target, { from: at(keys[0]), to: at(keys[keys.length - 1]) });
            }
            clipEnds.set(clip, ends);
        }
        return ends.get(n);
    };
    const rollers = new Map();
    for (const n of joints) {
        const name = n.metadata?.gltf?.extras?.roll;
        const clip = name && options.clips?.find((g) => g.name === name);
        const ends = clip && endsIn(clip, n);
        if (ends)
            rollers.set(n, ends);
    }
    const followers = [];
    for (const node of ordered) {
        const name = node.metadata?.gltf?.extras?.follow;
        const parent = parentOf(node);
        const clip = name && options.clips?.find((g) => g.name === name);
        if (!clip || !parent)
            continue;
        const own = endsIn(clip, node);
        const driver = endsIn(clip, parent);
        if (own && driver)
            followers.push({ node, parent, driver, own });
    }
    // after a solve: each bone it turned that has a roll to take takes it, pointing where
    // the solve pointed it. Parents first: a parent's roll carries what hangs from it, so the
    // rest of what the solve turned is put back to its own turn in the world
    function roll(start) {
        // a bend swings the middle joint with both ends held: rolling would move an end
        if (drag === 'bend' || ![...touched].some((n) => rollers.has(n)))
            return;
        refresh();
        const turnedBones = ordered.filter((n) => touched.has(n));
        const worlds = new Map(turnedBones.map((n) => [n, worldOf(n)]));
        for (const n of turnedBones) {
            const W = worlds.get(n);
            const ends = rollers.get(n);
            if (!ends) {
                setWorld(n, W);
                continue;
            }
            const PW = n.parent
                .computeWorldMatrix(true)
                .clone()
                .invert();
            const toward = BABYLON.Vector3.TransformNormal(BABYLON.Vector3.TransformNormal(BABYLON.Axis.Y, W), PW).normalize();
            const { x, y, z, w } = start.get(n);
            const q = Q(rollWith(ends, { x, y, z, w }, V(toward)));
            if (n.rotationQuaternion)
                n.rotationQuaternion.copyFrom(q);
            else
                n.rotationQuaternion = q;
            n.computeWorldMatrix(true);
        }
        refresh();
    }
    // after a solve: each follower the solve did not turn itself, whose parent it did
    function follow(start) {
        const solved = new Set(touched);
        const local = (q) => ({
            x: q.x,
            y: q.y,
            z: q.z,
            w: q.w,
        });
        for (const { node, parent, driver, own } of followers) {
            if (!solved.has(parent) || solved.has(node))
                continue;
            const q = followTurn(driver, own, local(start.get(parent)), local(parent.rotationQuaternion), local(start.get(node)));
            if (node.rotationQuaternion)
                node.rotationQuaternion.copyFrom(Q(q));
            else
                node.rotationQuaternion = Q(q);
            node.computeWorldMatrix(true);
            touched.add(node);
        }
    }
    const turnAbout = (n, q) => {
        if (q)
            setWorld(n, turned(worldOf(n), head(n), q));
    };
    // `bones`, each hanging from the one before, bend to put a dot at the goal. The
    // dot's own bone, when it is not one of them, keeps its world turn
    function reachWith(bones, d, goal) {
        const b = d.node;
        const end = () => endOf(d);
        if (bones.length === 1)
            turnAbout(bones[0], turnToward(V(head(bones[0])), V(end()), V(goal)));
        if (bones.length < 2)
            return;
        const held = d.tip ? null : worldOf(b);
        if (bones.length === 2) {
            const [upper, lower] = bones;
            const root = head(upper);
            const mid = head(lower);
            const at = end();
            const r = reachTurn(V(root), V(mid), V(at), V(goal));
            if (!r)
                return;
            const WU = worldOf(upper);
            const WL = worldOf(lower);
            setWorld(upper, turned(WU, root, r.first));
            setWorld(lower, turned(WL, mid, r.second, B(r.mid)));
            if (held)
                setWorld(b, turned(held, at, null, B(r.end)));
            return;
        }
        // a longer chain: each bone, top first, turned to point at where reachChain
        // puts the next joint
        const at = reachChain([...bones.map((n) => V(head(n))), V(end())], V(goal));
        if (!at)
            return;
        bones.forEach((n, i) => {
            const next = i + 1 < bones.length ? head(bones[i + 1]) : end();
            turnAbout(n, turnToward(V(head(n)), V(next), at[i + 1]));
            // what hangs from it has moved: the next bone's head is read from here
            refresh();
        });
        if (held)
            setWorld(b, held);
    }
    function solve(d, goal) {
        const b = d.node;
        const p = parentOf(b);
        // nothing to turn above the root bone's head (where the model stands is not a
        // pose), nor to bend at a tip (an end, not a middle)
        if (drag !== 'bend')
            reachWith(chainOf(d), d, goal);
        else if (p && !d.tip)
            turnAbout(p, bendTurn(V(head(p)), V(head(b)), V(tailOf(b)), V(goal)));
    }
    // A CHANGE KEPT: the bones that turned become overrides, one step of undo and one move
    function keep(was, now, move) {
        const before = cloneOverrides(overrides);
        let changed = false;
        for (const [n, q] of now) {
            const w = was.get(n);
            // under a hundredth of a degree is rounding
            const cos = Math.abs(BABYLON.Quaternion.Dot(w, q)) / w.length() / q.length();
            if (cos > 1 - 1e-8)
                continue;
            changed = true;
            const o = overrides.get(n);
            overrides.set(n, { was: o ? o.was : w.clone(), now: q.clone() });
        }
        if (!changed)
            return false;
        history.push({ overrides: before, moves: moveList.length });
        refresh();
        moveList.push(move);
        options.handleChange?.();
        return true;
    }
    // ---- dragging, on the canvas's own pointer events, ahead of the camera's
    const canvas = scene.getEngine().getRenderingCanvas();
    const toRender = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const modelPoint = (p) => {
        const inv = model.computeWorldMatrix(true).clone().invert();
        return triple(V(BABYLON.Vector3.TransformCoordinates(p, inv)));
    };
    // A DRAG, from a dot or from the move handle: the bones go back to where they were
    // at its start before each solve, so a drag is one move however far it wanders
    function beginDrag(d) {
        last = d;
        dragging = d;
        refresh();
        const start = endOf(d);
        const startRot = turnsNow();
        const startWorld = new Map(joints.map((n) => [n, worldOf(n)]));
        let mirrored = false;
        return {
            start,
            move(goal) {
                for (const n of touched)
                    n.rotationQuaternion?.copyFrom(startRot.get(n));
                touched.clear();
                refresh();
                solve(d, goal);
                roll(startRot);
                follow(startRot);
                mirrored = mirror && mirrorTurns(startWorld);
                dragRot = new Map([...touched].map((n) => [n, n.rotationQuaternion.clone()]));
                refresh();
            },
            end() {
                dragging = null;
                // only the bones the solve turned: the rest are the clip's
                const now = dragRot;
                dragRot = new Map();
                touched.clear();
                const changed = keep(startRot, now, {
                    drag,
                    joint: label(d),
                    from: modelPoint(start),
                    to: modelPoint(endOf(d)),
                    ...(mirrored ? { mirror: true } : {}),
                });
                if (changed)
                    moved = d;
            },
        };
    }
    // A PANEL IN FRONT HAS THE POINTER, whatever dot is behind it. Asked by picking: the
    // editor hears a press before the panels do (so that the camera does not), when none
    // has claimed it yet
    const rayAt = (e) => {
        const at = toRender(e);
        return scene.createPickingRay(at.x, at.y, BABYLON.Matrix.Identity(), camera);
    };
    const underPanel = (e) => pickPanelLayers(scene, rayAt(e)) != null;
    // an arrow is drawn over the dots, so it is what a press there takes; not over the
    // dot it belongs to, which all three start from
    const onArrow = (e) => last != null &&
        gizmoLayer.utilityLayerScene.pickWithRay(rayAt(e))?.hit === true;
    const pickDot = (e) => {
        const at = toRender(e);
        const hits = (scene.multiPick(at.x, at.y, (m) => byMesh.has(m), camera) ?? [])
            .filter((h) => h.pickedMesh)
            .sort((a, b) => a.distance - b.distance)
            .map((h) => byMesh.get(h.pickedMesh));
        // the nearest, a major bone's before a minor one's it overlaps
        return hits.find((d) => !minor.has(d.node)) ?? hits[0];
    };
    // A CLICK ON EMPTY SPACE lets go of the selection: a press that is not on a dot,
    // a panel or the move handle, released where it began (a drag there orbits)
    function deselect() {
        last = null;
        hover = null;
    }
    function watchForClick(e) {
        if (!last || gizmo.isHovered)
            return;
        const x = e.clientX;
        const y = e.clientY;
        const up = (ev) => {
            window.removeEventListener('pointerup', up, true);
            window.removeEventListener('pointercancel', up, true);
            if (ev.type === 'pointerup' &&
                // taken since by something else in the scene (a popup, a panel in the world)
                !pointerClaimedByPanel(e) &&
                Math.hypot(ev.clientX - x, ev.clientY - y) < 6)
                deselect();
        };
        window.addEventListener('pointerup', up, true);
        window.addEventListener('pointercancel', up, true);
    }
    function onKey(e) {
        if (e.key !== 'Escape' || !last || dragging || gizmoSession)
            return;
        const t = e.target;
        if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
            return;
        deselect();
    }
    function onPointerDown(e) {
        if (e.pointerType === 'mouse' && e.button !== 0)
            return;
        const covered = underPanel(e);
        gizmoLayer.pickingEnabled = !covered;
        if (covered)
            return;
        const d = pickDot(e);
        if (d && d !== last && onArrow(e))
            return;
        if (!d) {
            watchForClick(e);
            return;
        }
        // the press is the editor's: the camera does not orbit
        e.stopImmediatePropagation();
        e.preventDefault();
        const session = beginDrag(d);
        const forward = camera.getForwardRay().direction;
        const plane = BABYLON.Plane.FromPositionAndNormal(session.start, forward);
        const move = (ev) => {
            ev.stopImmediatePropagation();
            const p = toRender(ev);
            const ray = scene.createPickingRay(p.x, p.y, BABYLON.Matrix.Identity(), camera);
            const t = ray.intersectsPlane(plane);
            if (t == null)
                return;
            session.move(ray.origin.add(ray.direction.scale(t)));
        };
        const up = (ev) => {
            ev.stopImmediatePropagation();
            window.removeEventListener('pointermove', move, true);
            window.removeEventListener('pointerup', up, true);
            window.removeEventListener('pointercancel', up, true);
            session.end();
        };
        window.addEventListener('pointermove', move, true);
        window.addEventListener('pointerup', up, true);
        window.addEventListener('pointercancel', up, true);
    }
    // pointing at a dot shows what dragging it would move
    function onHover(e) {
        if (dragging || gizmoSession || e.buttons)
            return;
        const covered = underPanel(e);
        gizmoLayer.pickingEnabled = !covered;
        const d = covered ? null : pickDot(e);
        hover = d && (d === last || !onArrow(e)) ? d : null;
    }
    const onLeave = () => {
        hover = null;
    };
    // before Babylon's own listener, so the arrows hear of this move, or do not
    canvas.addEventListener('pointermove', onHover, true);
    canvas.addEventListener('pointerleave', onLeave);
    // THE MOVE HANDLE: Babylon's position gizmo on a node kept at the joint last pressed,
    // arrows along the scene's axes (no planes: the dot itself drags in the view's plane);
    // dragging an arrow moves the goal along that axis, through the same solve
    // Drawn before the panels' layers, so a panel in front covers the arrows; which take
    // no press there either (`pickingEnabled`, set as the pointer moves and presses)
    const gizmoLayer = new BABYLON.UtilityLayerRenderer(scene, true, true);
    const gizmoRender = scene.onAfterRenderCameraObservable.add((c) => {
        if (c === gizmoLayer.getRenderCamera())
            gizmoLayer.render();
    }, undefined, true);
    const gizmo = new BABYLON.PositionGizmo(gizmoLayer);
    gizmo.planarGizmoEnabled = false;
    gizmo.updateGizmoRotationToMatchAttachedMesh = false;
    gizmo.scaleRatio = coarse ? 1.4 : 1;
    const proxy = new BABYLON.TransformNode('pose-handle', scene);
    let gizmoSession = null;
    gizmo.onDragStartObservable.add(() => {
        if (last)
            gizmoSession = beginDrag(last);
    });
    gizmo.onDragObservable.add(() => {
        gizmoSession?.move(proxy.position.clone());
    });
    gizmo.onDragEndObservable.add(() => {
        gizmoSession?.end();
        gizmoSession = null;
    });
    canvas.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey);
    return {
        get drag() {
            return drag;
        },
        set drag(value) {
            drag = value;
        },
        get chain() {
            return chain;
        },
        set chain(value) {
            chain = Math.max(2, value);
        },
        get mirror() {
            return mirror;
        },
        set mirror(value) {
            mirror = value;
        },
        changes() {
            const out = {};
            for (const [n, o] of overrides)
                out[n.name] = { was: quad(o.was), now: quad(o.now) };
            return out;
        },
        moves: () => moveList.map((m) => ({ ...m })),
        apply,
        clear(restore = true) {
            if (restore)
                putBack(overrides);
            overrides = new Map();
            moveList = [];
            history.length = 0;
            last = null;
            hover = null;
        },
        load(changes, moves) {
            putBack(overrides);
            overrides = new Map();
            for (const [name, c] of Object.entries(changes)) {
                const n = byName.get(name);
                if (!n)
                    continue;
                const [wx, wy, wz, ww] = c.was;
                const [nx, ny, nz, nw] = c.now;
                overrides.set(n, {
                    was: new BABYLON.Quaternion(wx, wy, wz, ww),
                    now: new BABYLON.Quaternion(nx, ny, nz, nw),
                });
            }
            moveList = moves.map((m) => ({ ...m }));
            history.length = 0;
            last = null;
            apply();
        },
        undo() {
            const h = history.pop();
            if (!h)
                return false;
            // bones the last drag touched first go back to the clip's turn
            for (const [n, o] of overrides)
                if (!h.overrides.has(n))
                    n.rotationQuaternion?.copyFrom(o.was);
            overrides = h.overrides;
            moveList = moveList.slice(0, h.moves);
            apply();
            options.handleChange?.();
            return true;
        },
        get canUndo() {
            return history.length > 0;
        },
        modelPoint,
        handle: gizmo,
        get selected() {
            return last ? label(last) : null;
        },
        deselect,
        select(joint) {
            const tip = joint.endsWith(' tip');
            const name = tip ? joint.slice(0, -4) : joint;
            const d = dots.find((x) => x.node.name === name && x.tip === tip);
            if (!d)
                return false;
            last = d;
            hover = null;
            return true;
        },
        copyAcross,
        dispose() {
            canvas.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKey);
            canvas.removeEventListener('pointermove', onHover, true);
            canvas.removeEventListener('pointerleave', onLeave);
            scene.onBeforeRenderObservable.remove(drawObserver);
            putBack(overrides);
            for (const d of dots)
                d.mesh.dispose();
            lines.dispose();
            for (const bar of bars)
                bar.dispose();
            for (const m of mats)
                m.dispose();
            gizmo.dispose();
            scene.onAfterRenderCameraObservable.remove(gizmoRender);
            gizmoLayer.dispose();
            proxy.dispose();
            scene.setRenderingAutoClearDepthStencil(1, true, true, true);
        },
    };
}
//# sourceMappingURL=pose-editor.js.map