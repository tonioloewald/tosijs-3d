import { type LibrarySection } from './library-catalogue.js';
export interface LibraryBrowserOptions {
    /** Where the library is: the CDN root. Default: `assetUrl`'s base. */
    base?: string;
    /** The section to open on (default: all of them). */
    section?: LibrarySection;
    /**
     * The menus' element creator, e.g. tosijs-ui's `tosiSelect`: called with
     * `{ options: [{ caption, value }], value, title }`, it returns an element with a
     * `value` that fires `change`. Default: a plain `<select>`.
     */
    select?: (props: {
        options: {
            caption: string;
            value: string;
        }[];
        value: string;
        title: string;
    }) => HTMLElement;
}
/** Browse Tonio's content library: search, a live view of each mesh, its sheets and downloads. */
export declare function libraryBrowser(options?: LibraryBrowserOptions): HTMLElement;
//# sourceMappingURL=library-browser.d.ts.map