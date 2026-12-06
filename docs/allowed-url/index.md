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
