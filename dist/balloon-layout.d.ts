/** The balloon's drawing area (viewBox units); the plane keeps this aspect. */
export declare const BALLOON_W = 480;
export declare const BALLOON_H = 340;
export declare const BALLOON_PAD = 18;
export declare const BALLOON_FONT = 22;
/** Words wrapped to lines of at most `chars` characters. */
export declare function wrapText(value: string, chars: number): string[];
export interface BalloonLayout {
    /** The balloon's box, viewBox units; its tail hangs below it to the bottom. */
    box: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    lines: {
        text: string;
        y: number;
    }[];
    rows: {
        id: string;
        label: string;
        y: number;
        h: number;
    }[];
}
/**
 * Where a balloon's caption and replies go: the balloon sits on the bottom of
 * the drawing (its tail on the speaker's head), as tall as it needs. Pure.
 */
export declare function balloonLayout(caption: string, replies: {
    id: string;
    label: string;
}[]): BalloonLayout;
/** The reply row under a point, if any. Pure. */
export declare function rowAt(layout: BalloonLayout, x: number, y: number): string | null;
/** How far the view's edges are from the speaker's head, in metres in the view's plane there. */
export interface BalloonRoom {
    left: number;
    right: number;
    up: number;
    down: number;
}
export interface BalloonFit {
    /** The balloon's bottom middle (its tail's tip) from the top of the head, along the view's right and up. */
    dx: number;
    dy: number;
    /** Which side it went to when it had to move aside: -1 left, 1 right. */
    side: -1 | 1;
    /** Where the tail points along the balloon's bottom: 0 its left end, 1 its right. */
    tail: number;
}
/**
 * Where a balloon goes in a flat view. Over the head when there is room;
 * when the top of the view is in the way it slides down, and as it comes
 * down to the head it moves aside (to the side with more room, staying
 * there while it fits there), all the way aside before
 * its bottom passes the top of the head, so it never sits on the head;
 * always inside the view's edges, the top first if it cannot all fit. Its
 * tail turns to the head. `width` and `height` are the drawn balloon's,
 * tail included; `head` is the head's height; all in metres. Pure.
 */
export declare function fitBalloon(room: BalloonRoom, width: number, height: number, options?: {
    gap?: number;
    margin?: number;
    head?: number;
    side?: -1 | 1;
}): BalloonFit;
/**
 * Where a balloon placed at `at` (`dx`, `dy` as `fitBalloon` gives them)
 * should go now, given the fit for this frame. It stays where it is while
 * it still fits inside the view's edges and is NEAR the fit: no more than
 * `tolerance` of its width to either side of it, and no more than that of
 * its height below it. So a camera that follows you does not carry it round
 * the head, and it is never left low beside the head, or on it, once the
 * fit has moved well away. When it must move it goes to `settle` (default
 * the fit): the caller passes a fit with a wider margin, so the balloon
 * lands with room to spare and the next step does not move it again. Pure.
 */
export declare function holdBalloon(at: {
    dx: number;
    dy: number;
}, fit: BalloonFit, room: BalloonRoom, width: number, height: number, options?: {
    margin?: number;
    tolerance?: number;
    settle?: {
        dx: number;
        dy: number;
    };
}): {
    dx: number;
    dy: number;
};
/**
 * One frame of a balloon's glide toward `to`, eased by `k` (0..1), that never
 * passes over the system bar. `underBar(dx)` says whether a balloon at `dx` is
 * under the bar, and `cap` is the highest `dy` there (its top at the bar's
 * line). A step that would put it under the bar too high first comes down
 * beside the bar (its `dx` waits), then slides in; one already under is held
 * to the bar's underside. Both axes eased at once cut the corner over the bar.
 */
export declare function glideBalloon(from: {
    dx: number;
    dy: number;
}, to: {
    dx: number;
    dy: number;
}, k: number, underBar: (dx: number) => boolean, cap: number): {
    dx: number;
    dy: number;
};
/** A point, for `followHead`. */
export interface BalloonPoint {
    x: number;
    y: number;
    z: number;
}
/**
 * Where a balloon hangs from, given where the head is now: it follows the
 * head slowly (`tau` seconds) and is dragged along when the head gets more
 * than `dead` metres away, so a speaker talking, nodding or breathing does
 * not carry the balloon about, while one who walks off takes it along.
 * Returns a new point.
 */
export declare function followHead(anchor: BalloonPoint, head: BalloonPoint, dt: number, { dead, tau }?: {
    dead?: number;
    tau?: number;
}): BalloonPoint;
//# sourceMappingURL=balloon-layout.d.ts.map