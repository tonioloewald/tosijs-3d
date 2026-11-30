export interface RadialItem {
    label: string;
    /** An icon name (`svgIcons`), or an SVG element (cloned: a button's own icon). */
    icon?: string | SVGElement;
    /** Shown, never picked. */
    disabled?: boolean;
    /** Marked as the current one. */
    checked?: boolean;
    /** Its share of the ring (default 1). */
    weight?: number;
    /** Set apart: narrower, dead space either side, pointing down (drop, delete). */
    apart?: boolean;
    /** Gated: pull straight out into it, then sideways to confirm (see `gatedPick`). */
    gated?: boolean;
    /** Its slice's colour (any CSS colour): toned down at rest, full when lit. */
    color?: string;
    /** A SUB-RING: picking this item opens these in its place (read when it opens). */
    items?: RadialItem[] | (() => RadialItem[]);
    /** Empty space, never drawn or picked (with `toward`: a ring fanned to one side). */
    spacer?: boolean;
    /** Turn the ring so this item points here (radians clockwise from up). */
    toward?: number;
    /** Called when this item is picked (beside the ring's own `handleSelect`). */
    handleSelect?: () => void;
    [key: string]: unknown;
}
/** The hub under the pointer (a click there dismisses), or not. */
/** What the pointer over the hub would do: close the ring, or pick the middle (a keyboard ring's key). */
export type RadialHubZone = 'close' | 'pick' | null;
/** The hub's radius (drawing units): a click inside it is the hub's, not a slice's. */
export declare const RADIAL_HUB = 64;
export interface RadialMenuSvg extends SVGSVGElement {
    /**
     * Light item `i` (-1: none), in place. `armed` is a gated item pulled into
     * and waiting for its sideways move: drawn half lit, its edge solid.
     */
    highlight(i: number, armed?: number): void;
    /** The lit item, -1 for none. */
    readonly lit: number;
    /** Light the hub (the pointer is over it: a click dismisses, or picks the middle), or not. */
    hubLit(zone: RadialHubZone): void;
    readonly items: readonly RadialItem[];
}
/** The drawing's size, in its own units (a square). */
export declare const RADIAL_SIZE = 400;
/**
 * A radial menu as an SVG: a ring of slices with each item's icon (or the
 * start of its label), the lit one's label and the title in the middle.
 */
/**
 * How a ring looks, beyond its items: what a control's menu can ask for (the
 * keyboard's key ring: its character large in the middle, at the keys' weight).
 */
export interface RadialLook {
    centre?: string;
    fontScale?: number;
    fontWeight?: string;
}
export declare function radialMenuSvg(items: readonly RadialItem[], options?: {
    title?: string;
    /**
     * How big the slices' names are (default 1). A ring of single characters
     * drawn small (the keyboard's) reads better larger.
     */
    fontScale?: number;
    /**
     * The weight of the slices' names and of `centre` (default the theme's
     * heading weight). The keyboard's ring uses its keys' (the text weight).
     */
    fontWeight?: string;
    /**
     * The middle is itself a choice, drawn as a key would be (the keyboard's
     * ring: a tap in the middle types the plain character): this, large, on
     * a button's colour, in place of the title.
     */
    centre?: string;
}): RadialMenuSvg;
//# sourceMappingURL=radial-menu.d.ts.map