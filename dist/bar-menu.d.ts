import type { RadialItem } from './radial-menu.js';
import { type B3dPanel } from './b3d-panel.js';
import { type InspectFace, type InspectView } from './inspect-view.js';
export interface BarMenuOption {
    /** What picking it chooses (a select's option); defaults to `label`. */
    value?: string;
    label?: string;
    /**
     * Its icon (an `svgIcons` name). When every option has one and the layout
     * is not `list`, the menu is a TOOLBAR: one row of icons, each named by its
     * tooltip. In a list, the icon sits beside the caption.
     */
    icon?: string;
    /** An ACTION: called when picked (it is not a choice, so no tick). */
    handleSelect?: () => void;
    /** A SUBMENU, opened beside the list by a press on this row. */
    items?: Array<string | BarMenuOption> | (() => Array<string | BarMenuOption>);
    /** A rule between groups. */
    separator?: boolean;
    /** Shown, but not pickable. */
    disabled?: boolean;
    /** An action with a tick (the character on screen in a list of saves). */
    checked?: boolean;
}
export interface BarMenuConfig {
    /** The button's icon (an `svgIcons` name). */
    icon: string;
    /** Its name: the tooltip, and what a screen reader says. */
    title: string;
    /** Its options, or a function read each time the menu opens. */
    options: Array<string | BarMenuOption> | (() => Array<string | BarMenuOption>);
    value?: string;
    handleChange?: (value: string) => void;
    /**
     * `list`: one row per option, icon and caption. `toolbar`: a row of icons.
     * Default: a toolbar when every option has an icon, else a list.
     */
    layout?: 'list' | 'toolbar';
    /**
     * The system panel this menu fronts (one with `barButton: 'off'` whose
     * toggle is in the menu): holding the menu's button brings THAT panel home
     * and opens it, as holding a panel's own button does.
     */
    panel?: Element;
}
export type BarMenu = B3dPanel & {
    value: string;
    /** Its options as a ring's items (sub-rings for submenus). */
    radialItems: () => RadialItem[];
    /**
     * Point the notch at `x` (its own units from the list's left edge), where
     * its button is; null is the middle of the list. The scene calls it when
     * the list is not centred under its button (pushed in from an edge).
     */
    pointFrom: (x: number | null) => void;
};
export declare function barMenu(config: BarMenuConfig): BarMenu;
export interface ViewMenuOptions {
    /** The views it offers, in order (default: all six faces, then `free`). */
    faces?: Array<InspectFace | 'free'>;
    /** What each is called (default: `front`, `left side`, … `perspective`). */
    labels?: Partial<Record<InspectFace | 'free', string>>;
    /**
     * Shown in the perspective view too, so the faces can be reached from it.
     * Off (the default), it appears only while a face is held.
     */
    always?: boolean;
    icon?: string;
    title?: string;
    /**
     * Views of the page's own beside the faces (the character builder's hand
     * view): `select` enters one, `leave` is called when another view is
     * picked, `active` says whether it is the view shown now.
     */
    extras?: ViewMenuExtra[];
    /**
     * More rows after the views (what is shown beside the model, as checked
     * actions), read on each opening; an empty list adds nothing.
     */
    items?: () => BarMenuOption[];
}
/** A view of the page's own in a `viewMenu`. */
export interface ViewMenuExtra {
    value: string;
    label: string;
    icon: string;
    select(): void;
    leave(): void;
    active(): boolean;
}
/**
 * A camera on the system bar that picks an `inspectView`'s face, or
 * `perspective` to leave it: give it the `<tosi-b3d>` to live in. Call
 * `update()` when the face is changed some other way.
 */
export declare function viewMenu(inspect: InspectView, host: Element, options?: ViewMenuOptions): {
    update(): void;
    dispose(): void;
};
export interface BarTool {
    /** What choosing it chooses. */
    value: string;
    /** Its button's icon (an `svgIcons` name). */
    icon: string;
    /** Its name: the tooltip, the ring's label, what a screen reader says. */
    title: string;
}
export interface BarToolsConfig {
    tools: BarTool[];
    /** The tool in use at the start; default the first. */
    value?: string;
    /** A press chose a tool (not called when `value` is set from code). */
    handleChange?: (value: string) => void;
}
export interface BarTools {
    /** One `<tosi-b3d-panel>` per tool, in order: append them to the scene. */
    buttons: B3dPanel[];
    /** The tool in use; setting it lights that one. */
    value: string;
}
/**
 * Modal tools on the system bar: a button each, one press makes it the tool,
 * and it stays lit while it is. See "Tools that stay lit".
 */
export declare function barTools(config: BarToolsConfig): BarTools;
/** A system-bar button that does something and stays unlit (undo, redo). */
export declare function barAction(config: {
    icon: string;
    title: string;
    handleClick: () => void;
}): B3dPanel;
//# sourceMappingURL=bar-menu.d.ts.map