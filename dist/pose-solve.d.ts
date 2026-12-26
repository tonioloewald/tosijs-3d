import { type Quat, type Vec3 } from './spatial-transform.js';
import { type TwoBoneTurn } from './two-bone-ik.js';
export type PoseDrag = 'reach' | 'bend' | 'turn';
/**
 * REACH: `end` goes to `goal` (or as near as the two bones reach), the middle
 * joint bending the way it bends now. When the limb is straight there is no
 * bend to keep, and `straightBend` (any direction off the limb) chooses one.
 * `first` is the upper bone's world turn about `root`, `second` the lower
 * bone's (the first included), `mid`/`end` where those joints go. Null when
 * there is nothing to do.
 */
export declare function reachTurn(root: Vec3, mid: Vec3, end: Vec3, goal: Vec3, straightBend?: Vec3): TwoBoneTurn | null;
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
export declare function reachChain(points: Vec3[], goal: Vec3, straightBend?: Vec3): Vec3[] | null;
/**
 * BEND: the world turn about the line from `root` to `end` that swings `mid`
 * toward `toward`. Both ends stay where they are. Null when the line has no
 * length or either point lies on it.
 */
export declare function bendTurn(root: Vec3, mid: Vec3, end: Vec3, toward: Vec3): Quat | null;
/**
 * TURN: the shortest world turn about `pivot` taking `from` toward `toward`.
 * Null when either is at the pivot.
 */
export declare function turnToward(pivot: Vec3, from: Vec3, toward: Vec3): Quat | null;
/**
 * The name of the bone on the other side: a side letter standing alone, last
 * (`forearm.L` → `forearm.R`, `upperarm_l`), first (`L_hand`) or in the middle
 * (`leg.1.L.tibia`, `fin.L.1`), or a word (`LeftArm`, `mixamorig:RightHand`,
 * `hand_left`); null for a bone on the middle line.
 */
export declare function mirrorName(name: string): string | null;
/**
 * How far a joint has gone from one pose to another, 0 to 1: the share of the
 * turn from `from` to `to` that `now` has made (a turn off to the side of it,
 * a wing's flap against its fold, counts for little).
 */
export declare function followAmount(from: Quat, to: Quat, now: Quat): number;
/**
 * FOLLOW: a bone that goes with the one it hangs from, as a wing's feathers do
 * with its arm. `driver` and `own` are the two bones' local rotations at the two
 * ends of a movement (a fold clip's first and last frame); the driver has just
 * turned from `was` to `now`, and the follower, at `mine`, makes the same share
 * of its own movement. It moves from where it is, so nothing jumps.
 */
export declare function followTurn(driver: {
    from: Quat;
    to: Quat;
}, own: {
    from: Quat;
    to: Quat;
}, was: Quat, now: Quat, mine: Quat): Quat;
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
export declare function rollWith(ends: {
    from: Quat;
    to: Quat;
}, was: Quat, toward: Vec3, axis?: Vec3): Quat;
/** The angle between two rotations, in degrees. */
export declare function quatAngleDeg(a: Quat, b: Quat): number;
export type Quad = [number, number, number, number];
export type Triple = [number, number, number];
/** A bone's local rotation (the file's node rotation) before and after. */
export interface PoseBoneChange {
    was: Quad;
    now: Quad;
}
/**
 * One drag: which joint, how, from where to where (the model's own space, metres).
 * `mirror` as the drag is a dot copied to the other side: `joint` is the one
 * copied; `from` and `to` are where the other side's was and went.
 */
export interface PoseMove {
    drag: PoseDrag | 'mirror';
    joint: string;
    from: Triple;
    to: Triple;
    /** Made in mirror mode: the bones on the other side took the same turn, mirrored. */
    mirror?: boolean;
}
/** The corrections on one frame of one clip. */
export interface PoseFrameNote {
    clip: string;
    /** Seconds from the clip's start. */
    time: number;
    bones: Record<string, PoseBoneChange>;
    moves: PoseMove[];
}
/** What a person sends: their corrections to a subject's clips, and how they saw them. */
export interface PoseNote {
    kind: 'pose-note';
    /** The subject's name, and the file the corrections are against. */
    subject: string;
    mesh: string;
    /** The model's size (its largest extent), for reading the moves in body lengths. */
    size: number;
    /** The camera they looked through, in the model's space. */
    camera: {
        position: Triple;
        target: Triple;
    };
    frames: PoseFrameNote[];
    comment: string;
}
export declare const quad: (q: Quat) => Quad;
export declare const triple: (v: Vec3) => Triple;
/** The bones that changed by more than `minDeg`, dropping the rest. */
export declare function changedBones(bones: Record<string, PoseBoneChange>, minDeg?: number): Record<string, PoseBoneChange>;
/** One line for a frame's corrections: `crawl at 0.40 s: forearm.L 20°, upper_arm.L 12°`. */
export declare function frameSummary(frame: PoseFrameNote, most?: number): string;
/**
 * A note as posts of at most `maxBytes` of JSON each (the dev server's debug
 * sink takes 64 KB a post): the frames shared out, every part carrying the
 * rest of the note and `part`/`parts` to put them back together.
 */
export declare function splitNote(note: PoseNote, maxBytes?: number): (PoseNote & {
    part: number;
    parts: number;
})[];
//# sourceMappingURL=pose-solve.d.ts.map