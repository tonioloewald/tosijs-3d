export declare const CHARACTER_FORMAT = "tosijs-character";
/** The layout this module writes. */
export declare const CHARACTER_VERSION = 1;
/** What a slot wears it in: a named colourway, and a material recipe. */
export interface SlotLook {
    look: string;
    material: unknown;
}
export interface Character {
    /** What the figure is called (the key it is saved under). */
    name: string;
    /** The builder's settings, by key: numbers, strings, booleans, recipes. */
    settings: Record<string, unknown>;
    /** Each clothing slot's look and material. */
    cloth: Record<string, SlotLook>;
    /** The tailor's outlines in progress: half outlines, [x, y] in metres on the character's left. */
    tailor: Array<Array<[number, number]>>;
    /** Garments of the wearer's own that it wears, by name, as GLB bytes. */
    garments: Record<string, Uint8Array>;
    /** Where its mesh body (by source name) comes from: a URL, or the file's bytes. */
    bodies?: Record<string, CharacterBody>;
    /** Pictures its materials use, chosen from disk: key (`picture:…`) → base64. */
    pictures?: Record<string, string>;
    /** Clip files it plays, by file name: a BVH capture or a GLB's animations. */
    clips?: Record<string, CharacterClip>;
}
/** A clip file a character carries: its kind and bytes. */
export interface CharacterClip {
    kind: 'bvh' | 'glb';
    bytes: Uint8Array;
}
/** Where a mesh body comes from: `url` (and `pick`), or the file itself. */
export interface CharacterBody {
    url?: string;
    /** The object in the file that is the body. */
    pick?: string;
    /** The file's bytes and its name (the extension says how to read it). */
    file?: {
        name: string;
        bytes: Uint8Array;
    };
}
export interface CharacterDoc {
    format: typeof CHARACTER_FORMAT;
    version: number;
    name: string;
    /** When it was written (ISO 8601), if the writer says. */
    saved?: string;
    settings: Record<string, unknown>;
    cloth: Record<string, SlotLook>;
    tailor: Array<Array<[number, number]>>;
    /** name → GLB, base64. */
    garments: Record<string, string>;
    /** source → `{ url, pick }`, or `{ file, data (base64), pick }`. */
    bodies?: Record<string, {
        url?: string;
        pick?: string;
        file?: string;
        data?: string;
    }>;
    /** key (`picture:…`) → base64. */
    pictures?: Record<string, string>;
    /** file name → `{ kind, data (base64) }`. */
    clips?: Record<string, {
        kind: string;
        data: string;
    }>;
}
/** A character as a document, ready for `JSON.stringify`. */
export declare function writeCharacter(c: Character, options?: {
    saved?: string;
}): CharacterDoc;
/** Sites a character file may fetch from besides this page's own and the asset base's. */
export declare const CHARACTER_ORIGINS: string[];
/** The sites a character file may fetch from: this page's, the asset base's and `CHARACTER_ORIGINS`. */
export declare function characterOrigins(): string[];
/**
 * Whether a body URL a character file names may be fetched: on this page's
 * site, a `data:` URL, or on one of `origins`. Resolved as the browser
 * resolves it, then compared by origin (`allowedUrl`, which also gives the
 * address to fetch).
 */
export declare function bodyUrlAllowed(url: string, origins?: string[]): boolean;
export interface ReadCharacter {
    character: Character;
    /** What was skipped or filled in, one line each. */
    warnings: string[];
}
/**
 * Read a document (parsed, or its JSON text) against the page's defaults:
 * `settings` (every key the page has, with its default value) and `slots`
 * (the clothing slots, with their default look). Throws when it is not a
 * character document, or is newer than this module. A body URL or a recipe's
 * picture on a site other than `characterOrigins()` (this page, the asset base
 * and the CDN) and `origins` is skipped with a warning.
 */
export declare function readCharacter(input: string | unknown, defaults: {
    settings: Record<string, unknown>;
    slots?: Record<string, SlotLook>;
    /** More sites to trust, as well as `characterOrigins()`. */
    origins?: string[];
}): ReadCharacter;
/** Where an export keeps its character: a key of `asset.extras`. */
export declare const CHARACTER_EXTRA = "tosijsCharacter";
/**
 * The character document a GLB was exported with (the builder puts it in
 * `asset.extras.tosijsCharacter`), or null. Throws when the bytes are not a GLB.
 */
export declare function readGlbCharacter(bytes: Uint8Array): unknown | null;
//# sourceMappingURL=character-file.d.ts.map