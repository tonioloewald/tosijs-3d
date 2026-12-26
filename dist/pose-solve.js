/*#
# pose solve

**The three ways to pose a skeleton by its joints**, as pure functions on joint
positions, and the note a correction becomes. [[pose-editor]] drags joints with
them; the library browser's Pose panel uses that to show how a clip should look
instead of describing it.

- **reach** moves a joint, and the two bones above it bend to follow (two-bone
  IK, the middle joint bending the way it already bends). `reachChain` does
  the same for a longer chain (a tail, a neck, an eye stalk).
- **bend** swings a middle joint (an elbow, a knee) round the line through the
  joints either side of it, which stay put: what a pole does.
- **turn** turns one bone about its own head toward the pointer; what hangs
  from it comes along.

```javascript
import { reachTurn, bendTurn, turnToward, mirrorName } from 'tosijs-3d/pose-solve'

const r = reachTurn(shoulder, elbow, wrist, goal) // { first, second, mid, end }
const joints = reachChain([base, j1, j2, j3, tip], goal) // where each joint goes
const pole = bendTurn(shoulder, elbow, wrist, pointer) // a world turn about the shoulder
const aim = turnToward(elbow, wrist, pointer) // a world turn about the elbow
mirrorName('forearm.L') // 'forearm.R': the bone a mirrored drag also turns
```

Every turn is in world space; the caller puts it on its bones. A `PoseNote` is
what a person sends: per frame of a clip, each bone's local rotation before and
after, the joints they moved and where to, and the camera they looked through,
so the pose can be rebuilt exactly.

Pure: no Babylon.
*/
/*{ "parent": "aim" }*/
import { add, quatFromAxisAngle, rotateVector, sub, } from './spatial-transform.js';
import { rotationBetween, twoBoneIk } from './two-bone-ik.js';
const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z;
const cross = (p, q) => ({
    x: p.y * q.z - p.z * q.y,
    y: p.z * q.x - p.x * q.z,
    z: p.x * q.y - p.y * q.x,
});
const length = (v) => Math.hypot(v.x, v.y, v.z);
const scale = (v, k) => ({
    x: v.x * k,
    y: v.y * k,
    z: v.z * k,
});
const normalize = (v) => {
    const l = length(v);
    return l > 1e-12 ? scale(v, 1 / l) : { x: 0, y: 0, z: 0 };
};
/**
 * REACH: `end` goes to `goal` (or as near as the two bones reach), the middle
 * joint bending the way it bends now. When the limb is straight there is no
 * bend to keep, and `straightBend` (any direction off the limb) chooses one.
 * `first` is the upper bone's world turn about `root`, `second` the lower
 * bone's (the first included), `mid`/`end` where those joints go. Null when
 * there is nothing to do.
 */
export function reachTurn(root, mid, end, goal, straightBend) {
    const limb = normalize(sub(end, root));
    const off = sub(mid, root);
    const bend = sub(off, scale(limb, dot(off, limb)));
    const lim = length(sub(mid, root)) + length(sub(end, mid));
    if (length(bend) > 1e-4 * lim)
        return twoBoneIk(root, mid, end, goal, bend);
    // straight: any direction off the line to the goal will do
    const toGoal = normalize(sub(goal, root));
    const pick = straightBend ??
        (Math.abs(toGoal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 });
    return twoBoneIk(root, mid, end, goal, pick);
}
/**
 * REACH WITH A LONGER CHAIN: where the joints of a chain go (`points[0]` its
 * root, which stays put; the last its end) so the end is at `goal`, or as near
 * as the chain reaches, every bone keeping its length. Damped least squares, as
 * Blender's IK: each step turns every joint a little (the least turning that
 * moves the end toward the goal), so the bend is shared along the chain rather
 * than piled into its last bones, and it starts from the chain as it is, so the
 * chain bends the way it already bends. A straight chain is first bent a little
 * toward `straightBend`. Null when there is nothing to do.
 */
export function reachChain(points, goal, straightBend) {
    const n = points.length - 1;
    if (n < 1)
        return null;
    const lens = points.slice(1).map((p, i) => length(sub(p, points[i])));
    const total = lens.reduce((a, b) => a + b, 0);
    const root = points[0];
    const tol = 1e-7 * total;
    if (total === 0 || length(sub(points[n], goal)) < tol)
        return null;
    const p = points.map((q) => ({ ...q }));
    // out of reach: the chain points straight at the goal
    if (length(sub(goal, root)) >= total) {
        const dir = normalize(sub(goal, root));
        for (let i = 0; i < n; i++)
            p[i + 1] = add(p[i], scale(dir, lens[i]));
        return p;
    }
    // a straight chain has no bend to keep (and no way to shorten): give it a slight one
    const limb = normalize(sub(p[n], root));
    const offLine = (q) => {
        const o = sub(q, root);
        return sub(o, scale(limb, dot(o, limb)));
    };
    if (n > 1 && p.slice(1, n).every((q) => length(offLine(q)) < 1e-4 * total)) {
        const pick = straightBend ??
            (Math.abs(limb.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 });
        const side = normalize(sub(pick, scale(limb, dot(pick, limb))));
        const bent = p.map((q) => ({ ...q }));
        for (let i = 1; i < n; i++)
            bent[i] = add(p[i], scale(side, 0.05 * total * Math.sin((Math.PI * i) / n)));
        // back to the bones' lengths, from the root out
        for (let i = 0; i < n; i++)
            p[i + 1] = add(p[i], scale(normalize(sub(bent[i + 1], p[i])), lens[i]));
    }
    // turning v about axis k (unit) by angle a
    const turn = (v, k, a) => add(add(scale(v, Math.cos(a)), scale(cross(k, v), Math.sin(a))), scale(k, dot(k, v) * (1 - Math.cos(a))));
    const damping = (0.1 * total) ** 2;
    for (let pass = 0; pass < 200; pass++) {
        let e = sub(goal, p[n]);
        if (length(e) < tol)
            break;
        // small steps keep the linear guess good
        if (length(e) > 0.2 * total)
            e = scale(normalize(e), 0.2 * total);
        // the end moves by ω_i × r_i for a turn ω_i at joint i: the least turning that
        // moves it by e is ω_i = r_i × y, where (Σ |r|²I - r rᵀ + λ²I) y = e
        const r = p.slice(0, n).map((q) => sub(p[n], q));
        const M = [
            [damping, 0, 0],
            [0, damping, 0],
            [0, 0, damping],
        ];
        for (const q of r) {
            const c = [q.x, q.y, q.z];
            const rr = dot(q, q);
            for (let a = 0; a < 3; a++)
                for (let b = 0; b < 3; b++)
                    M[a][b] += (a === b ? rr : 0) - c[a] * c[b];
        }
        const y = solve3(M, e);
        if (!y)
            break;
        for (let i = 0; i < n; i++) {
            const w = cross(r[i], y);
            const a = length(w);
            if (a < 1e-12)
                continue;
            const k = scale(w, 1 / a);
            for (let j = i + 1; j <= n; j++)
                p[j] = add(p[i], turn(sub(p[j], p[i]), k, a));
        }
    }
    return p;
}
/** x in M x = e for a 3×3 M (Cramer's rule); null when M is singular. */
function solve3(M, e) {
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
        m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
        m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const d = det(M);
    if (Math.abs(d) < 1e-300)
        return null;
    const col = (i) => M.map((row, a) => row.map((x, b) => (b === i ? [e.x, e.y, e.z][a] : x)));
    return { x: det(col(0)) / d, y: det(col(1)) / d, z: det(col(2)) / d };
}
/**
 * BEND: the world turn about the line from `root` to `end` that swings `mid`
 * toward `toward`. Both ends stay where they are. Null when the line has no
 * length or either point lies on it.
 */
export function bendTurn(root, mid, end, toward) {
    const axis = normalize(sub(end, root));
    if (length(axis) === 0)
        return null;
    const off = (p) => {
        const v = sub(p, root);
        return sub(v, scale(axis, dot(v, axis)));
    };
    const a = off(mid);
    const b = off(toward);
    const lim = length(sub(end, root));
    if (length(a) < 1e-5 * lim || length(b) < 1e-5 * lim)
        return null;
    const angle = Math.atan2(dot(axis, cross(a, b)), dot(a, b));
    return quatFromAxisAngle(axis, angle);
}
/**
 * TURN: the shortest world turn about `pivot` taking `from` toward `toward`.
 * Null when either is at the pivot.
 */
export function turnToward(pivot, from, toward) {
    const a = sub(from, pivot);
    const b = sub(toward, pivot);
    const l = Math.max(length(a), length(b));
    if (length(a) < 1e-6 * l || length(b) < 1e-6 * l || l === 0)
        return null;
    return rotationBetween(normalize(a), normalize(b));
}
const SIDE = {
    L: 'R',
    R: 'L',
    l: 'r',
    r: 'l',
    Left: 'Right',
    Right: 'Left',
    left: 'right',
    right: 'left',
    LEFT: 'RIGHT',
    RIGHT: 'LEFT',
};
/**
 * The name of the bone on the other side: a side letter standing alone, last
 * (`forearm.L` → `forearm.R`, `upperarm_l`), first (`L_hand`) or in the middle
 * (`leg.1.L.tibia`, `fin.L.1`), or a word (`LeftArm`, `mixamorig:RightHand`,
 * `hand_left`); null for a bone on the middle line.
 */
export function mirrorName(name) {
    let m = name.match(/(?<=[._\- ])([LRlr])$/) ??
        name.match(/^([LRlr])(?=[._\- ])/) ??
        name.match(/(?<=[._\- ])([LRlr])(?=[._\- ])/);
    if (m)
        return name.slice(0, m.index) + SIDE[m[1]] + name.slice(m.index + 1);
    // a capitalised word anywhere (camel case); a lower-case one only on its own
    m =
        name.match(/(Left|Right|LEFT|RIGHT)/) ??
            name.match(/(?<![A-Za-z])(left|right)(?![a-z])/);
    if (m)
        return (name.slice(0, m.index) + SIDE[m[1]] + name.slice(m.index + m[1].length));
    return null;
}
const qmul = (a, b) => ({
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});
const qinv = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
/** A rotation as its axis times its angle (the short way round). */
const rotationVector = (q) => {
    const s = q.w < 0 ? -1 : 1;
    const v = { x: s * q.x, y: s * q.y, z: s * q.z };
    const l = length(v);
    return l < 1e-9 ? scale(v, 2) : scale(v, (2 * Math.atan2(l, s * q.w)) / l);
};
/** `share` of the turn from `a` to `b`, on top of `a`. */
const partWay = (a, b, share) => {
    const v = rotationVector(qmul(b, qinv(a)));
    const l = length(v);
    return l < 1e-9 ? a : qmul(quatFromAxisAngle(scale(v, 1 / l), l * share), a);
};
/**
 * How far a joint has gone from one pose to another, 0 to 1: the share of the
 * turn from `from` to `to` that `now` has made (a turn off to the side of it,
 * a wing's flap against its fold, counts for little).
 */
export function followAmount(from, to, now) {
    const way = rotationVector(qmul(to, qinv(from)));
    const l2 = dot(way, way);
    if (l2 < 1e-9)
        return 0;
    const t = dot(rotationVector(qmul(now, qinv(from))), way) / l2;
    return Math.min(1, Math.max(0, t));
}
/**
 * FOLLOW: a bone that goes with the one it hangs from, as a wing's feathers do
 * with its arm. `driver` and `own` are the two bones' local rotations at the two
 * ends of a movement (a fold clip's first and last frame); the driver has just
 * turned from `was` to `now`, and the follower, at `mine`, makes the same share
 * of its own movement. It moves from where it is, so nothing jumps.
 */
export function followTurn(driver, own, was, now, mine) {
    const at = (q) => partWay(own.from, own.to, followAmount(driver.from, driver.to, q));
    return qmul(qmul(at(now), qinv(at(was))), mine);
}
/**
 * ROLL: a bone pointed by hand takes its roll from a movement that shows it.
 * Dragging a joint says where a bone points, not how it turns about itself, and
 * for a wing that is half of the fold (pointed back but not rolled, it stands on
 * edge). `ends` are the bone's local rotations at the movement's two ends;
 * where along it the bone points nearest `toward` gives the roll there. `was` is
 * its rotation before the drag and `axis` the bone's own direction (+Y); the
 * roll it had apart from the movement is kept, so nothing jumps. The result
 * points exactly along `toward` (in the parent's frame, unit length).
 */
export function rollWith(ends, was, toward, axis = { x: 0, y: 1, z: 0 }) {
    // the movement's own rotation where it points nearest `d`, swung the rest of the way
    const at = (d) => {
        const miss = (t) => -dot(rotateVector(partWay(ends.from, ends.to, t), axis), d);
        let best = 0;
        for (let k = 1; k <= 24; k++)
            if (miss(k / 24) < miss(best))
                best = k / 24;
        for (let step = 1 / 48; step > 1e-4; step /= 2)
            for (const t of [best - step, best + step])
                if (t >= 0 && t <= 1 && miss(t) < miss(best))
                    best = t;
        const q = partWay(ends.from, ends.to, best);
        return qmul(rotationBetween(normalize(rotateVector(q, axis)), d), q);
    };
    const kept = qmul(qinv(at(normalize(rotateVector(was, axis)))), was);
    return qmul(at(normalize(toward)), kept);
}
/** The angle between two rotations, in degrees. */
export function quatAngleDeg(a, b) {
    const d = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w);
    return (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI;
}
const round = (n, places = 5) => {
    const k = 10 ** places;
    return Math.round(n * k) / k;
};
export const quad = (q) => [
    round(q.x),
    round(q.y),
    round(q.z),
    round(q.w),
];
export const triple = (v) => [round(v.x), round(v.y), round(v.z)];
/** The bones that changed by more than `minDeg`, dropping the rest. */
export function changedBones(bones, minDeg = 0.05) {
    const out = {};
    for (const [name, c] of Object.entries(bones)) {
        const [ax, ay, az, aw] = c.was;
        const [bx, by, bz, bw] = c.now;
        if (quatAngleDeg({ x: ax, y: ay, z: az, w: aw }, { x: bx, y: by, z: bz, w: bw }) >= minDeg)
            out[name] = c;
    }
    return out;
}
/** One line for a frame's corrections: `crawl at 0.40 s: forearm.L 20°, upper_arm.L 12°`. */
export function frameSummary(frame, most = 4) {
    const turns = Object.entries(frame.bones)
        .map(([name, c]) => {
        const [ax, ay, az, aw] = c.was;
        const [bx, by, bz, bw] = c.now;
        return {
            name,
            deg: quatAngleDeg({ x: ax, y: ay, z: az, w: aw }, { x: bx, y: by, z: bz, w: bw }),
        };
    })
        .filter((t) => t.deg >= 0.05)
        .sort((p, q) => q.deg - p.deg);
    const at = `${frame.clip} at ${frame.time.toFixed(2)} s`;
    if (!turns.length)
        return `${at}: no change`;
    const shown = turns
        .slice(0, most)
        .map((t) => `${t.name} ${Math.round(t.deg)}°`);
    const more = turns.length > most ? `, ${turns.length - most} more` : '';
    return `${at}: ${shown.join(', ')}${more}`;
}
/**
 * A note as posts of at most `maxBytes` of JSON each (the dev server's debug
 * sink takes 64 KB a post): the frames shared out, every part carrying the
 * rest of the note and `part`/`parts` to put them back together.
 */
export function splitNote(note, maxBytes = 60000) {
    const size = (n) => new TextEncoder().encode(JSON.stringify(n)).length;
    const groups = [[]];
    const empty = size({ ...note, frames: [], part: 0, parts: 0 });
    let used = empty;
    for (const f of note.frames) {
        const s = size(f) + 1;
        if (groups[groups.length - 1].length && used + s > maxBytes) {
            groups.push([]);
            used = empty;
        }
        groups[groups.length - 1].push(f);
        used += s;
    }
    return groups.map((frames, i) => ({
        ...note,
        frames,
        part: i + 1,
        parts: groups.length,
    }));
}
//# sourceMappingURL=pose-solve.js.map