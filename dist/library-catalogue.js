/*#
# library-catalogue

The data behind the [library browser](/library-browser/): Tonio's content library on
cdn.tosijs.net (`tonio/creatures/`, `tonio/bipeds/`, `tonio/props/`), each section
described by a `catalogue.json` (static-assets `bin/library.ts`). Every subject has an
entry, whether it has a mesh yet or only its reference sheet; an entry lists its
reference sheets, its meshes by triangle count with the one to preview (nearest 10k),
the full-detail original's size, any rig and its clips, its license and what it was
made for. No DOM, no engine: load, search and describe entries anywhere.

```javascript
import { loadCatalogue, filterEntries, entryStatus } from 'tosijs-3d/library-catalogue'

const base = 'https://cdn.tosijs.net' // from localhost; a published site reads its own copy
const bestiary = await loadCatalogue('creatures', base)
const birds = filterEntries(bestiary.entries, 'bird')
console.log(birds.map((e) => `${e.name}: ${entryStatus(e)}`))
```

`loadLibrary(base?)` reads all three sections at once and returns one list, sorted by
name, each entry carrying its `section`; `filterEntries(entries, query, level,
section)` narrows it. The levels build on each other: `reference` (a sheet: every
entry has one), `model` (a mesh), `rig` (a skeleton), `animations` (clips).

`loadCatalogue(section, base?)` reads `<base>/tonio/<section>/catalogue.json`;
without a base it uses `assetUrl`, so a page that has called `setAssetBase` (the doc
site points at the CDN) reads the published library. `entryUrl(path, base?)` turns an
entry's paths into URLs the same way, and `meshUrl(mesh, base?)` a mesh's, with its
version: the CDN lets browsers keep every file for a year, and a rig is replaced at the
same name when it improves, so a mesh is fetched as `<path>?v=<v>` (the first 10 hex
digits of its sha256) and the catalogue itself is read with `cache: 'no-cache'`.
*/
/*{ "parent": "library", "order": 20 }*/
import { assetUrl } from './asset-url.js';
/** The library's sections, in the order a browser shows them. */
export const LIBRARY_SECTIONS = [
    {
        id: 'creatures',
        title: 'Creatures',
        blurb: 'the bestiary: animals and monsters, by body plan',
    },
    {
        id: 'bipeds',
        title: 'Bipeds',
        blurb: 'everything that rigs on the humanoid skeleton',
    },
    { id: 'props', title: 'Props', blurb: 'vehicles, weapons and scenery' },
];
/** How far along an entry is, each level including the ones after it. */
export const LIBRARY_LEVELS = [
    {
        id: 'reference',
        title: 'Reference',
        blurb: 'a reference sheet (every entry)',
    },
    { id: 'model', title: 'Model', blurb: 'a mesh' },
    { id: 'rig', title: 'Rig', blurb: 'a skeleton' },
    { id: 'animations', title: 'Animations', blurb: 'clips' },
];
/** A catalogue path (relative to the CDN root) as a URL, against `base` or `assetUrl`'s. */
export function entryUrl(path, base) {
    return base != null ? `${base.replace(/\/+$/, '')}/${path}` : assetUrl(path);
}
/** One of an entry's files (a reference sheet, its thumbnail) as a URL with its version when
 * the catalogue gives one: the CDN serves files as immutable for a year, so a sheet replaced
 * at the same name was shown from the browser's cache until the address changed. */
export function fileUrl(entry, path, base) {
    const url = entryUrl(path, base);
    const v = entry.versions?.[path];
    return v ? `${url}?v=${encodeURIComponent(v)}` : url;
}
/** A mesh's URL with its version, so a mesh replaced at the same name is fetched again. */
export function meshUrl(mesh, base) {
    const url = entryUrl(mesh.path, base);
    return mesh.v ? `${url}?v=${encodeURIComponent(mesh.v)}` : url;
}
/**
 * The library's base: `explicit`, else a `?library=` in the page's address, else
 * undefined (`assetUrl`'s base). A page's address can come from anyone, so it may name
 * only this machine, or tosijs.net over https: a crafted link cannot make the doc site
 * show another site's files. What was checked is what is returned: the address as the
 * browser reads it, not the text given.
 */
export function libraryBase(explicit, search = typeof location === 'undefined' ? '' : location.search) {
    if (explicit != null)
        return explicit;
    const q = new URLSearchParams(search).get('library');
    if (!q)
        return undefined;
    let u;
    try {
        u = new URL(q);
    }
    catch {
        console.warn(`?library= is not an address: ${JSON.stringify(q)}`);
        return undefined;
    }
    const here = /^https?:$/.test(u.protocol) &&
        ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
    const ours = u.protocol === 'https:' &&
        u.port === '' &&
        (u.hostname === 'tosijs.net' || u.hostname.endsWith('.tosijs.net'));
    if (here || ours)
        return (u.origin + u.pathname).replace(/\/+$/, '');
    console.warn(`?library= may name only this machine or tosijs.net (https), not ${u.origin}`);
    return undefined;
}
/** A link from a catalogue, if it is a web address; anything else (`javascript:`) is dropped. */
export function webUrl(url) {
    return /^https?:\/\//i.test(url) ? url : '';
}
/** Read a section's catalogue (asking the server each time: the CDN says keep it a year). */
export async function loadCatalogue(section, base, fetcher = fetch) {
    const res = await fetcher(entryUrl(`tonio/${section}/catalogue.json`, base), {
        cache: 'no-cache',
    });
    if (!res.ok)
        throw new Error(`library: ${section} catalogue: ${res.status} ${res.statusText}`);
    return res.json();
}
/** The sections' entries as one list, sorted by name, each carrying its `section`. */
export function mergeCatalogues(catalogues) {
    return LIBRARY_SECTIONS.flatMap(({ id }) => (catalogues[id]?.entries ?? []).map((e) => ({ ...e, section: id }))).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}
/**
 * Read every section's catalogue and merge them. A section that fails to load is left
 * out and named in `failed`, so one bad file does not empty the library.
 */
export async function loadLibrary(base, fetcher = fetch) {
    const catalogues = {};
    const failed = [];
    await Promise.all(LIBRARY_SECTIONS.map(async ({ id }) => {
        try {
            catalogues[id] = await loadCatalogue(id, base, fetcher);
        }
        catch {
            failed.push(id);
        }
    }));
    return { catalogues, entries: mergeCatalogues(catalogues), failed };
}
function clipsOf(e) {
    return e.rigged?.clips ?? e.meshes.find((m) => m.joints)?.clips ?? [];
}
/** Whether an entry has reached `level` (a sheet, a mesh, a skeleton, clips). */
export function entryHas(e, level) {
    if (level === 'reference')
        return e.references.length > 0;
    if (level === 'model')
        return e.meshes.length > 0 || !!e.original || !!e.rigged;
    if (level === 'rig')
        return !!e.rigged || e.meshes.some((m) => m.joints);
    return clipsOf(e).length > 0;
}
/**
 * Where an entry stands: `animated` (a skinned mesh with clips), `rigged` (skinned, no
 * clips yet), `model` (a web-sized mesh, not rigged yet), `original` (only the
 * full-detail original, too big to serve: no web-sized mesh yet) or `reference` (only
 * the reference sheet: no mesh yet).
 */
export function entryStatus(e) {
    if (entryHas(e, 'animations'))
        return 'animated';
    if (entryHas(e, 'rig'))
        return 'rigged';
    if (e.meshes.length)
        return 'model';
    if (e.original)
        return 'original';
    return 'reference';
}
/** The status as a sentence for a page. */
export function statusText(e) {
    const s = entryStatus(e);
    if (s === 'animated')
        return `Rigged, with ${plural(clipsOf(e).length, 'clip')}.`;
    if (s === 'rigged')
        return 'Rigged, no clips yet.';
    if (s === 'model')
        return 'A mesh, not rigged or animated yet.';
    if (s === 'original')
        return `Only the full-detail original so far (${formatTriangles(e.original.triangles)} triangles): no web-sized mesh yet.`;
    return "Reference sheet only: we don't have the mesh yet.";
}
/** The mesh a viewer should show: a rigged one when there is one (it has clips), else the preview. */
export function previewMesh(e) {
    const rigged = e.rigged?.meshes ?? [];
    const nearest = (list) => list.length
        ? list.reduce((a, b) => Math.abs(b.triangles - 10000) < Math.abs(a.triangles - 10000) ? b : a)
        : null;
    return nearest(rigged) ?? nearest(e.meshes);
}
/** Every file an entry offers to download, labelled. */
export function downloads(e) {
    return [
        ...e.meshes.map((m) => ({
            label: `${formatTriangles(m.triangles)} triangles${m.joints ? ', rigged' : ''}`,
            mesh: m,
        })),
        ...(e.rigged?.meshes ?? []).map((m) => ({
            label: `${formatTriangles(m.triangles)} triangles, rigged with ${plural(e.rigged.clips.length, 'clip')}`,
            mesh: m,
        })),
    ];
}
/**
 * The entries matching `query`: every word must begin a word of the name, slug, plan
 * or kind, a tag, what it was made for or its section (case-insensitive: `rat` finds
 * the were-rats and the rattlesnake, not the pirates). `level` keeps the entries that
 * have reached it, `section` one section.
 */
export function filterEntries(entries, query = '', level, section) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter((e) => {
        if (level && !entryHas(e, level))
            return false;
        if (section && e.section !== section)
            return false;
        const hay = [
            e.name,
            e.slug,
            e.plan ?? '',
            e.kind ?? '',
            e.made_for ?? '',
            e.section ?? '',
            ...e.tags,
        ]
            .join(' ')
            .toLowerCase()
            .split(/[^\p{L}\p{N}]+/u);
        return words.every((w) => hay.some((h) => h.startsWith(w)));
    });
}
export function plural(n, word) {
    return `${n} ${word}${n === 1 ? '' : 's'}`;
}
export function formatBytes(n) {
    return n >= 1e6
        ? `${(n / 1e6).toFixed(1)} MB`
        : `${Math.max(1, Math.round(n / 1e3))} kB`;
}
export function formatTriangles(n) {
    // under 10k a level's count keeps a decimal: rounded, 1,500 read as "2k"
    return n >= 1e6
        ? `${(n / 1e6).toFixed(1)}M`
        : n >= 1e4
            ? `${Math.round(n / 1000)}k`
            : n >= 1000
                ? `${Number((n / 1000).toFixed(1))}k`
                : String(n);
}
//# sourceMappingURL=library-catalogue.js.map