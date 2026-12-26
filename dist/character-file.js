/*#
# character-file

**A character as one JSON document**: everything the
[character builder](/character-builder/) sets (where the body comes from, its
shape, skin, eyes, face, hair, clothes and their materials, the clip, the
tailor's work in progress) and the garments of your own it wears, so a file
opened on another machine dresses the same figure. The builder keeps the
figure you are working on in this browser (IndexedDB) and saves named ones
there too; **export** and **import** move them as files.

```javascript
import { writeCharacter, readCharacter } from 'tosijs-3d'

const doc = writeCharacter({ name: 'Ada', settings, cloth, tailor, garments })
const json = JSON.stringify(doc)
// …later, anywhere…
const { character, warnings } = readCharacter(json, defaults)
```

THE DOCUMENT IS VERSIONED. `format` is `tosijs-character` and `version` the
layout it was written in; `readCharacter` migrates an older one forward and
refuses one newer than it knows, rather than guess.

IT IS READ AGAINST THE PAGE'S DEFAULTS, so a document can never put the page
in a state it cannot draw: a setting the page does not have is dropped, one
of the wrong type is dropped, one that is missing keeps its default, and each
is listed in `warnings` (a document from a newer page, or a hand edit, then
loads as far as it can and says what it skipped).

GARMENTS TRAVEL INSIDE IT. A garment saved from the tailor lives in the
browser that saved it; the document carries each one the character wears as
its GLB (base64), so the figure is whole wherever it is opened.

SO DO ITS PICTURES: a print or texture chosen from disk for a material is
named in its recipe by a key ([material-pictures](/material-pictures/)), and
`pictures` carries each one the character's materials use (key → base64).

SO DOES ITS BODY, when it is a mesh. `bodies` says where the body on show
comes from: a URL (and the object picked in it) when it has one, or the file
itself (base64, with its name) when it was opened from disk. A page that
does not have that body makes it from there.

ONLY FROM SITES THE PAGE TRUSTS. A file can name any address, and fetching one
tells its host who opened the file. So a URL in it is fetched only from this
page's site, the asset base or the CDN (`characterOrigins()`): a body's URL
(`bodyUrlAllowed`), a picture in a material recipe (an `image` that is not a
kept picture's key), and an address inside a body's own glTF. A URL is
resolved as the browser resolves it and compared by origin, and the resolved
address is what is fetched ([allowed-url](/allowed-url/)). One from anywhere
else is skipped with a warning. To trust more sites as well:

```javascript
readCharacter(json, { settings, slots, origins: ['https://assets.example'] })
```

AND THE CLIP IT PLAYS, when that is one of your own: `clips` carries the file
it came from (a BVH capture or a GLB's animations, by file name, with its
kind), so a page that has never seen the file reads it as the builder did
([clip-store](/clip-store/)).

IN AN EXPORT TOO: the builder's GLB carries the whole document in
`asset.extras.tosijsCharacter`, so the file that plays in another engine is
also a save. `readGlbCharacter(bytes)` takes it out (null when it has none),
and the builder's import opens such a GLB.
*/
/*{ "parent": "character-builder", "order": 20 }*/
import { allowedUrl } from './allowed-url.js';
import { getAssetBase } from './asset-url.js';
import { readGlb } from './glb-chunks.js';
export const CHARACTER_FORMAT = 'tosijs-character';
/** The layout this module writes. */
export const CHARACTER_VERSION = 1;
/** A character as a document, ready for `JSON.stringify`. */
export function writeCharacter(c, options = {}) {
    return {
        format: CHARACTER_FORMAT,
        version: CHARACTER_VERSION,
        name: c.name,
        ...(options.saved != null ? { saved: options.saved } : {}),
        settings: { ...c.settings },
        cloth: Object.fromEntries(Object.entries(c.cloth).map(([k, v]) => [
            k,
            { look: v.look, material: v.material },
        ])),
        tailor: c.tailor.map((shape) => shape.map((p) => [p[0], p[1]])),
        garments: Object.fromEntries(Object.entries(c.garments).map(([k, v]) => [k, toBase64(v)])),
        ...(c.bodies && Object.keys(c.bodies).length
            ? {
                bodies: Object.fromEntries(Object.entries(c.bodies).map(([k, b]) => [
                    k,
                    {
                        ...(b.url != null ? { url: b.url } : {}),
                        ...(b.pick != null ? { pick: b.pick } : {}),
                        ...(b.file
                            ? { file: b.file.name, data: toBase64(b.file.bytes) }
                            : {}),
                    },
                ])),
            }
            : {}),
        ...(c.pictures && Object.keys(c.pictures).length
            ? { pictures: { ...c.pictures } }
            : {}),
        ...(c.clips && Object.keys(c.clips).length
            ? {
                clips: Object.fromEntries(Object.entries(c.clips).map(([k, v]) => [
                    k,
                    { kind: v.kind, data: toBase64(v.bytes) },
                ])),
            }
            : {}),
    };
}
/** Sites a character file may fetch from besides this page's own and the asset base's. */
export const CHARACTER_ORIGINS = ['https://cdn.tosijs.net'];
/** The sites a character file may fetch from: this page's, the asset base's and `CHARACTER_ORIGINS`. */
export function characterOrigins() {
    const origins = [...CHARACTER_ORIGINS];
    const here = globalThis.location?.origin;
    if (typeof here === 'string' && here !== 'null')
        origins.push(here);
    try {
        origins.push(new URL(getAssetBase()).origin);
    }
    catch {
        /* no base, or a path on this site */
    }
    return origins;
}
/**
 * Whether a body URL a character file names may be fetched: on this page's
 * site, a `data:` URL, or on one of `origins`. Resolved as the browser
 * resolves it, then compared by origin (`allowedUrl`, which also gives the
 * address to fetch).
 */
export function bodyUrlAllowed(url, origins = characterOrigins()) {
    return allowedUrl(url, origins) != null;
}
/*
A recipe's pictures: every `{ image }` input whose image is an address, not a
kept picture's key, is resolved and kept only when it is on a trusted site;
one that is not is dropped (the input falls back to its default) and said. A
copy: the document itself is left as it was. Nothing a page keeps nests
deeper than a few levels, so past MAX_DEPTH a value is dropped and said
(a hostile file nested a hundred thousand deep would exhaust the stack).
*/
const MAX_DEPTH = 32;
function trustedPictures(value, origins, where, warnings, depth = 0) {
    if ((Array.isArray(value) || isObject(value)) && depth > MAX_DEPTH) {
        warnings.push(`${where}: nested too deep; dropped`);
        return undefined;
    }
    if (Array.isArray(value))
        return value.map((v, i) => trustedPictures(v, origins, `${where}[${i}]`, warnings, depth + 1));
    if (!isObject(value))
        return value;
    const out = {};
    for (const [key, v] of Object.entries(value)) {
        // the picture this object names, wherever the object is
        if (key === 'image' &&
            typeof v === 'string' &&
            v !== '' &&
            !v.startsWith('picture:')) {
            const url = allowedUrl(v, origins);
            if (url == null) {
                warnings.push(`${where}: picture ${v} is on another site, so it is not fetched; dropped`);
                return undefined;
            }
            out.image = url;
            continue;
        }
        // and every other key too: an `image` beside them vouches for nothing
        const kept = trustedPictures(v, origins, `${where}.${key}`, warnings, depth + 1);
        if (kept !== undefined)
            out[key] = kept;
    }
    return out;
}
/**
 * Read a document (parsed, or its JSON text) against the page's defaults:
 * `settings` (every key the page has, with its default value) and `slots`
 * (the clothing slots, with their default look). Throws when it is not a
 * character document, or is newer than this module. A body URL or a recipe's
 * picture on a site other than `characterOrigins()` (this page, the asset base
 * and the CDN) and `origins` is skipped with a warning.
 */
export function readCharacter(input, defaults) {
    const origins = [...characterOrigins(), ...(defaults.origins ?? [])];
    const raw = typeof input === 'string' ? JSON.parse(input) : input;
    if (raw == null ||
        typeof raw !== 'object' ||
        raw.format !== CHARACTER_FORMAT)
        throw new Error('character-file: not a character document');
    const doc = migrate(raw);
    const warnings = [];
    const settings = {};
    const given = isObject(doc.settings) ? doc.settings : {};
    for (const [key, fallback] of Object.entries(defaults.settings)) {
        if (!(key in given)) {
            settings[key] = fallback;
            continue;
        }
        const v = given[key];
        if (sameKind(v, fallback)) {
            const kept = trustedPictures(v, origins, key, warnings);
            settings[key] = kept === undefined ? fallback : kept;
        }
        else {
            settings[key] = fallback;
            warnings.push(`${key}: expected ${kind(fallback)}, got ${kind(v)}; kept the default`);
        }
    }
    for (const key of Object.keys(given))
        if (!(key in defaults.settings))
            warnings.push(`${key}: not a setting here; skipped`);
    const cloth = {};
    const looks = isObject(doc.cloth) ? doc.cloth : {};
    const wellFormed = (v) => isObject(v) && typeof v.look === 'string' && isObject(v.material);
    const lookOf = (slot, v) => ({
        look: v.look,
        material: trustedPictures(v.material, origins, `cloth.${slot}.material`, warnings) ?? {},
    });
    if (defaults.slots) {
        for (const [slot, fallback] of Object.entries(defaults.slots)) {
            const v = looks[slot];
            cloth[slot] = wellFormed(v) ? lookOf(slot, v) : fallback;
        }
    }
    else {
        // No slots given (a page that only wears the character): every look the
        // file has. Reading none left a biped's tailored clothes white.
        for (const [slot, v] of Object.entries(looks))
            if (wellFormed(v))
                cloth[slot] = lookOf(slot, v);
    }
    const tailor = Array.isArray(doc.tailor)
        ? doc.tailor
            .filter(Array.isArray)
            .map((shape) => shape
            .filter((p) => Array.isArray(p) &&
            Number.isFinite(p[0]) &&
            Number.isFinite(p[1]))
            .map((p) => [p[0], p[1]]))
        : [];
    const garments = {};
    for (const [name, b64] of Object.entries(isObject(doc.garments) ? doc.garments : {})) {
        try {
            if (typeof b64 !== 'string')
                throw new Error('not base64');
            garments[name] = fromBase64(b64);
        }
        catch {
            warnings.push(`garment ${name}: unreadable; skipped`);
        }
    }
    const bodies = {};
    for (const [name, b] of Object.entries(isObject(doc.bodies) ? doc.bodies : {})) {
        try {
            if (!isObject(b))
                throw new Error('not a body');
            const pick = typeof b.pick === 'string' ? { pick: b.pick } : {};
            if (typeof b.data === 'string')
                bodies[name] = {
                    ...pick,
                    file: {
                        name: typeof b.file === 'string' ? b.file : name,
                        bytes: fromBase64(b.data),
                    },
                };
            else if (typeof b.url === 'string') {
                // The resolved address is what is kept and fetched, never the string.
                const url = allowedUrl(b.url, origins);
                if (url == null) {
                    warnings.push(`body ${name}: ${b.url} is on another site, so it is not fetched (readCharacter's origins trusts more); skipped`);
                    continue;
                }
                bodies[name] = { ...pick, url };
            }
            else
                throw new Error('no url or data');
        }
        catch {
            warnings.push(`body ${name}: unreadable; skipped`);
        }
    }
    const pictures = {};
    for (const [key, b64] of Object.entries(isObject(doc.pictures) ? doc.pictures : {})) {
        if (key.startsWith('picture:') && typeof b64 === 'string' && b64 !== '')
            pictures[key] = b64;
        else
            warnings.push(`picture ${key}: unreadable; skipped`);
    }
    const clips = {};
    for (const [name, c] of Object.entries(isObject(doc.clips) ? doc.clips : {})) {
        try {
            if (!isObject(c) ||
                (c.kind !== 'bvh' && c.kind !== 'glb') ||
                typeof c.data !== 'string')
                throw new Error('not a clip');
            clips[name] = { kind: c.kind, bytes: fromBase64(c.data) };
        }
        catch {
            warnings.push(`clip ${name}: unreadable; skipped`);
        }
    }
    return {
        character: {
            name: typeof doc.name === 'string' ? doc.name : '',
            settings,
            cloth,
            tailor,
            garments,
            ...(Object.keys(bodies).length ? { bodies } : {}),
            ...(Object.keys(pictures).length ? { pictures } : {}),
            ...(Object.keys(clips).length ? { clips } : {}),
        },
        warnings,
    };
}
/** An older layout brought forward, one version at a time. */
function migrate(doc) {
    const version = Number(doc.version);
    if (!Number.isInteger(version) || version < 1)
        throw new Error(`character-file: no version (${doc.version})`);
    if (version > CHARACTER_VERSION)
        throw new Error(`character-file: version ${version} is newer than this page reads (${CHARACTER_VERSION})`);
    // Version 1 is the first: nothing to bring forward yet. A layout change
    // adds a step here (if (doc.version === 1) doc = { ...doc, …, version: 2 }).
    return doc;
}
const isObject = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const kind = (v) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
/** A value can stand in for the default when it is the same kind of thing. */
const sameKind = (v, fallback) => fallback == null
    ? true
    : kind(v) === kind(fallback) &&
        (typeof v !== 'number' || Number.isFinite(v));
// The builder writes the working figure after every change, and a body is
// megabytes: each byte array is encoded once.
const encoded = new WeakMap();
function toBase64(bytes) {
    const known = encoded.get(bytes);
    if (known != null)
        return known;
    const out = encode(bytes);
    encoded.set(bytes, out);
    return out;
}
function encode(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
}
function fromBase64(b64) {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++)
        out[i] = s.charCodeAt(i);
    return out;
}
/** Where an export keeps its character: a key of `asset.extras`. */
export const CHARACTER_EXTRA = 'tosijsCharacter';
/**
 * The character document a GLB was exported with (the builder puts it in
 * `asset.extras.tosijsCharacter`), or null. Throws when the bytes are not a GLB.
 */
export function readGlbCharacter(bytes) {
    const doc = readGlb(bytes).json?.asset?.extras?.[CHARACTER_EXTRA];
    return doc != null && typeof doc === 'object' ? doc : null;
}
//# sourceMappingURL=character-file.js.map