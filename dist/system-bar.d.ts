/** Does the bar show `b` (not hidden by its attribute or a style)? */
export declare function barShows(b: HTMLElement): boolean;
export declare const BAR_BUTTON = 40;
export declare const BAR_GAP = 3;
export declare const BAR_PAD: number;
/** The bar's height in its own units (a CSS pixel each, flat). */
export declare const BAR_HEIGHT: number;
/** How long a press is held before it is a `systemhold` instead of a click (ms). */
export declare const HOLD_MS = 600;
/**
 * A button asking to be looked at: its `data-attention` attribute (the scene
 * blinks it for `panel.attention()`), drawn in this fill on both bars.
 */
export declare const ATTENTION_FILL = "rgba(255,190,60,0.8)";
export interface SystemBar {
    /** The toolbar's SVG, with `handlePointer` for a frame panel to route to. */
    svg: SVGSVGElement;
    /** How many buttons it is showing (0: nothing to show). */
    readonly count: number;
    /** The button a gamepad has focus on (-1: none). */
    readonly padFocus: number;
    /** Give the gamepad's focus to button `i` (-1 clears it). */
    setPadFocus: (i: number) => void;
    /** Step the gamepad's focus along the bar; false off either end. */
    padMove: (dx: number) => boolean;
    /** Press the focused button, as a click. */
    padActivate: () => void;
    /**
     * Where `button` is drawn along the bar: the middle of its circle, in the
     * bar's own units from its left (its viewBox, one unit a CSS pixel flat);
     * null when the bar is not showing it. A bar menu opens under it.
     */
    buttonCentre: (button: HTMLButtonElement) => number | null;
    dispose: () => void;
}
/** Mirror `buttons` as an SVG toolbar: what shows, what is enabled, and a press is their click. */
export declare function systemBar(buttons: HTMLButtonElement[]): SystemBar;
//# sourceMappingURL=system-bar.d.ts.map