/** The library's sections, in the order a browser shows them. */
export declare const LIBRARY_SECTIONS: readonly [{
    readonly id: "creatures";
    readonly title: "Creatures";
    readonly blurb: "the bestiary: animals and monsters, by body plan";
}, {
    readonly id: "bipeds";
    readonly title: "Bipeds";
    readonly blurb: "everything that rigs on the humanoid skeleton";
}, {
    readonly id: "props";
    readonly title: "Props";
    readonly blurb: "vehicles, weapons and scenery";
}];
export type LibrarySection = (typeof LIBRARY_SECTIONS)[number]['id'];
/** How far along an entry is, each level including the ones after it. */
export declare const LIBRARY_LEVELS: readonly [{
    readonly id: "reference";
    readonly title: "Reference";
    readonly blurb: "a reference sheet (every entry)";
}, {
    readonly id: "model";
    readonly title: "Model";
    readonly blurb: "a mesh";
}, {
    readonly id: "rig";
    readonly title: "Rig";
    readonly blurb: "a skeleton";
}, {
    readonly id: "animations";
    readonly title: "Animations";
    readonly blurb: "clips";
}];
export type LibraryLevel = (typeof LIBRARY_LEVELS)[number]['id'];
export interface LibraryClip {
    name: string;
    seconds: number;
    /** m/s the clip moves the body at, for a gait. */
    speed?: number;
    /** A clip played once (a transition, an attack), not looped. */
    once?: boolean;
}
export interface LibraryMesh {
    path: string;
    /** The file's version (first 10 hex digits of its sha256), for its URL: see `meshUrl`. */
    v?: string;
    bytes: number;
    triangles: number;
    /** Set when the mesh carries its own skin. */
    joints?: number;
    clips?: LibraryClip[];
}
export interface LibraryEntry {
    slug: string;
    /** Which section it is in: set by `loadLibrary`/`mergeCatalogues`. */
    section?: LibrarySection;
    name: string;
    /** Creatures: the body plan it rigs on. */
    plan?: string;
    /** Bipeds and props: what it is. */
    kind?: string;
    tags: string[];
    /** The Gemini reference sheet's number, for the bestiary. */
    sheet?: number;
    made_for?: string;
    note?: string;
    license: string;
    licenseUrl: string;
    reference: string | null;
    references: string[];
    thumb: string | null;
    /** Each sheet's and the thumbnail's version (path to its `v`), for its URL: see `fileUrl`. */
    versions?: Record<string, string>;
    preview: string | null;
    meshes: LibraryMesh[];
    original: {
        triangles: number;
        bytes: number;
    } | null;
    rigged: {
        joints: number;
        clips: LibraryClip[];
        meshes: LibraryMesh[];
    } | null;
}
export interface LibraryCatalogue {
    title: string;
    credit: string;
    attribution: string;
    cdn: string;
    generated: string;
    entries: LibraryEntry[];
}
/** A catalogue path (relative to the CDN root) as a URL, against `base` or `assetUrl`'s. */
export declare function entryUrl(path: string, base?: string): string;
/** One of an entry's files (a reference sheet, its thumbnail) as a URL with its version when
 * the catalogue gives one: the CDN serves files as immutable for a year, so a sheet replaced
 * at the same name was shown from the browser's cache until the address changed. */
export declare function fileUrl(entry: Pick<LibraryEntry, 'versions'>, path: string, base?: string): string;
/** A mesh's URL with its version, so a mesh replaced at the same name is fetched again. */
export declare function meshUrl(mesh: LibraryMesh, base?: string): string;
/**
 * The library's base: `explicit`, else a `?library=` in the page's address, else
 * undefined (`assetUrl`'s base). A page's address can come from anyone, so it may name
 * only this machine, or tosijs.net over https: a crafted link cannot make the doc site
 * show another site's files. What was checked is what is returned: the address as the
 * browser reads it, not the text given.
 */
export declare function libraryBase(explicit?: string, search?: string): string | undefined;
/** A link from a catalogue, if it is a web address; anything else (`javascript:`) is dropped. */
export declare function webUrl(url: string): string;
/** Read a section's catalogue (asking the server each time: the CDN says keep it a year). */
export declare function loadCatalogue(section: LibrarySection, base?: string, fetcher?: typeof fetch): Promise<LibraryCatalogue>;
/** The sections' entries as one list, sorted by name, each carrying its `section`. */
export declare function mergeCatalogues(catalogues: Partial<Record<LibrarySection, LibraryCatalogue>>): LibraryEntry[];
/**
 * Read every section's catalogue and merge them. A section that fails to load is left
 * out and named in `failed`, so one bad file does not empty the library.
 */
export declare function loadLibrary(base?: string, fetcher?: typeof fetch): Promise<{
    catalogues: Partial<Record<LibrarySection, LibraryCatalogue>>;
    entries: LibraryEntry[];
    failed: LibrarySection[];
}>;
/** Whether an entry has reached `level` (a sheet, a mesh, a skeleton, clips). */
export declare function entryHas(e: LibraryEntry, level: LibraryLevel): boolean;
/**
 * Where an entry stands: `animated` (a skinned mesh with clips), `rigged` (skinned, no
 * clips yet), `model` (a web-sized mesh, not rigged yet), `original` (only the
 * full-detail original, too big to serve: no web-sized mesh yet) or `reference` (only
 * the reference sheet: no mesh yet).
 */
export declare function entryStatus(e: LibraryEntry): 'animated' | 'rigged' | 'model' | 'original' | 'reference';
/** The status as a sentence for a page. */
export declare function statusText(e: LibraryEntry): string;
/** The mesh a viewer should show: a rigged one when there is one (it has clips), else the preview. */
export declare function previewMesh(e: LibraryEntry): LibraryMesh | null;
/** Every file an entry offers to download, labelled. */
export declare function downloads(e: LibraryEntry): {
    label: string;
    mesh: LibraryMesh;
}[];
/**
 * The entries matching `query`: every word must begin a word of the name, slug, plan
 * or kind, a tag, what it was made for or its section (case-insensitive: `rat` finds
 * the were-rats and the rattlesnake, not the pirates). `level` keeps the entries that
 * have reached it, `section` one section.
 */
export declare function filterEntries(entries: LibraryEntry[], query?: string, level?: LibraryLevel, section?: LibrarySection): LibraryEntry[];
export declare function plural(n: number, word: string): string;
export declare function formatBytes(n: number): string;
export declare function formatTriangles(n: number): string;
//# sourceMappingURL=library-catalogue.d.ts.map