/*#
# allowed-url

**Where a URL goes, decided the way the browser decides it.** `allowedUrl`
resolves a URL against the page with the same parser fetch, XHR and an image
use, then compares the result by origin. It returns the address to fetch, or
null when that address is on a site you did not list.

```javascript
import { allowedUrl } from 'tosijs-3d/allowed-url'

allowedUrl('/bodies/hero.glb', ['https://cdn.tosijs.net']) // this page's site
allowedUrl('https://cdn.tosijs.net/a.glb', ['https://cdn.tosijs.net']) // listed
allowedUrl('/\\evil.example/a.glb', ['https://cdn.tosijs.net']) // null
```

NEVER BY LOOKING AT THE STRING. "No scheme, so a path on this site" is wrong
for spellings the parser reads differently from the eye: `\\host/x` and
`/\host/x` (a backslash is a slash in an http URL), a leading space or tab
(stripped), a newline inside `https` (removed). Each of those fetches from
another host.

AND WHAT IS FETCHED IS WHAT WAS CHECKED: forward the address `allowedUrl`
returns, never the string you were given, so no later step can read the
string another way.

`data:` URLs are allowed unless `data: false`. Off a page (no base to resolve
against) a path stays a path from the site's root. A character file's body
and picture URLs go through it ([character-file](/character-file/)), and so
does the test checklist's open link. Pure: it reads the page's base address
and nothing else.
*/
/*{ "parent": "utilities", "order": 30 }*/

// A base a path can be resolved against (`about:blank` and `data:` cannot).
const usable = (base: string | null | undefined): string | null => {
  if (typeof base !== 'string' || base === '') return null
  try {
    new URL('.', base)
    return base
  } catch {
    return null
  }
}

/** Where relative URLs resolve on this page, or null off a page (or on one, like `about:blank`, that has nowhere to resolve them). */
export function pageBase(): string | null {
  const g = globalThis as any
  return usable(g.document?.baseURI ?? g.location?.href)
}

// Off a page there is nothing to resolve a path against: a stand-in origin
// stands for "this site", so a path can still be told from an address
// elsewhere. `.invalid` is reserved: it never names a real host.
const OFF_PAGE = 'https://off-page.invalid'

/*
A URL's SITE: its origin, or, for a scheme whose origin is opaque (an app's own
`tauri://localhost` or `app://`, a `file:` page), its scheme and host, so a
page there can fetch its own paths and a list can name it. Schemes that name
no place (`data:`, `blob:` with no origin, `javascript:`, `about:`) have none.
*/
const NO_PLACE = new Set(['data:', 'blob:', 'javascript:', 'about:'])
const siteOfUrl = (u: URL): string | null =>
  u.origin !== 'null'
    ? u.origin
    : NO_PLACE.has(u.protocol)
    ? null
    : `${u.protocol}//${u.host}`
const siteOf = (url: string): string | null => {
  try {
    return siteOfUrl(new URL(url))
  } catch {
    return null
  }
}

/**
 * The address `url` fetches from, when it is a `data:` URL (unless `data` is
 * false), on the page's own origin or on one of `origins`; otherwise null.
 * Resolved against `base` (default: the page). Off a page, a path stays a
 * path from the site's root.
 */
export function allowedUrl(
  url: string,
  origins: readonly string[] = [],
  options: { base?: string | null; data?: boolean } = {}
): string | null {
  const base = options.base === undefined ? pageBase() : usable(options.base)
  let u: URL
  try {
    u = new URL(url, base ?? `${OFF_PAGE}/`)
  } catch {
    return null
  }
  if (u.protocol === 'data:') return options.data === false ? null : u.href
  const trusted = origins.map(siteOf).filter((o) => o != null)
  const site = siteOfUrl(u)
  if (base == null) {
    // `//` would name a host when forwarded on its own.
    if (u.origin === OFF_PAGE)
      return u.pathname.startsWith('//') ? null : u.pathname + u.search + u.hash
    return site != null && trusted.includes(site) ? u.href : null
  }
  const here = siteOf(base)
  return site != null && (site === here || trusted.includes(site))
    ? u.href
    : null
}
