/** A rectangle in viewBox units. */
export interface ChromeRect {
    x: number;
    y: number;
    size: number;
}
export interface ChromeLayout {
    /** Title-bar height in viewBox units. `0` when there is no bar. */
    barHeight: number;
    /** Where the move glyph goes (left of the bar), or null if not draggable. */
    move: ChromeRect | null;
    /** Where the close glyph goes (right of the bar). */
    close: ChromeRect;
    /**
     * Left edge of the close TARGET — everything right of this closes.
     *
     * Separate from `close.x` because the glyph is drawn small and the target must
     * not follow it down: a shrunken × on a controller ray is a miss waiting to
     * happen. At least as wide as the bar is tall.
     */
    closeHitX: number;
}
/**
 * Lay out the title bar's glyphs.
 *
 * Both insets are derived from the BAR HEIGHT and applied on both axes, so a
 * glyph is square and sits the same distance from the top as from its edge —
 * which is what makes the hit regions below expressible as plain rectangles.
 */
export declare function chromeLayout(vbWidth: number, vbHeight: number, gripHeight: number, draggable?: boolean): ChromeLayout;
/** What a press at these viewBox coordinates means. */
export type ChromeHit = 'close' | 'drag' | 'content';
/**
 * Classify a press, in the SAME units the layout is expressed in.
 *
 * The close region is the glyph's rectangle GROWN to the full bar height and
 * out to the panel edge — a target you can hit, rather than one that demands
 * you land on the glyph itself. Everything else in the bar drags; everything
 * below the bar is the panel's own content and must reach it untouched, or a
 * popup could never contain a button.
 */
export declare function chromeHit(x: number, y: number, layout: ChromeLayout): ChromeHit;
/**
 * Convert a texture coordinate to viewBox coordinates.
 *
 * UV `v` runs from the BOTTOM, SVG `y` from the top — the flip that makes a
 * title bar land at the bottom of the panel if you forget it.
 */
export declare function uvToViewBox(u: number, v: number, vbWidth: number, vbHeight: number): {
    x: number;
    y: number;
};
/**
 * How much wider than tall everything ABOVE a node stretches it: what its own
 * height scale must be multiplied by to keep its shape. The whole chain, not
 * the parent alone: a tip in a popup in a stretched panel cancelled only the
 * popup's (itself cancelling the panel's), which put the panel's back, and the
 * tip was drawn three times too tall.
 */
export declare function stretchAbove(parent: {
    scaling?: {
        x: number;
        y: number;
    };
    parent?: unknown;
} | null): number;
//# sourceMappingURL=popup-chrome.d.ts.map