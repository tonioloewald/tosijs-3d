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
