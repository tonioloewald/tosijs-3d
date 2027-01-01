// Site configuration for the tosijs-3d documentation site.
// Consumed by bin/site.ts (build + dev). See tosijs-ui/site for the full
// option set.

import { defineSiteConfig } from 'tosijs-ui/site'
import { $ } from 'bun'

const PROJECT = 'tosijs-3d'

export default defineSiteConfig({
  name: PROJECT,
  description:
    'Declarative 3D/XR framework built on Babylon.js and the tosijs web component framework.',
  baseUrl: 'https://3d.tosijs.net',

  // Brand mark (teal cube) — the canonical /favicon.svg in static/.
  favicon: '/favicon.svg',
  // Doc-browser header mark (tosijs-ui >=1.7.4 `logo` option): the tosiXr icon,
  // which reads better against the header background than the cube. `logo` also
  // accepts an image URL — the cube stays as the favicon (browser tab) above.
  logo: 'tosiXr',

  projectLinks: {
    tosijs: 'https://tosijs.net',
    github: `https://github.com/tonioloewald/${PROJECT}`,
  },
  navbarLinks: [
    { href: 'https://tosijs.net', label: 'tosijs', icon: 'tosi' },
    {
      href: `https://github.com/tonioloewald/${PROJECT}`,
      label: 'github',
      icon: 'github',
    },
    {
      href: `https://www.npmjs.com/package/${PROJECT}`,
      label: 'npmjs',
      icon: 'npm',
    },
  ],

  theme: {
    accent: '#EE257B',
    background: '#fafafa',
    text: '#222222',
  },

  bundleEntry: './demo/site.ts',
  // jolt-physics is loaded at runtime via the importmap (headExtra below). Why
  // not bundle it? Two reasons. Statically, jolt-physics has a Node-only
  // branch (`await import('module')`) Bun's browser target refuses to parse;
  // dynamically, the wasm-compat loader uses `import.meta.url`, which is
  // illegal in a classic `<script>` (the only form tosijs-ui's site emits).
  // External + dynamic `import()` in b3d-physics.ts side-steps both: the
  // `import('jolt-physics')` expression survives the bundle and the browser
  // resolves it via the page's importmap, fetching the standalone ESM module.
  bundleExternals: ['jolt-physics'],

  // Migration.md and CHANGELOG.md are part of the CONSUMER surface, not just
  // repo files: README's "Upgrading?" call-to-action links to both, and without
  // them here those links 404 on the published site (the pre-render leaves
  // `./Migration.md` un-rewritten). Shipped inside the package too, so they
  // work from node_modules as well.
  // The changelog is an index (CHANGELOG.md) plus one page per version in
  // `changelog/`, so no single page carries every release.
  docPaths: ['src', 'README.md', 'Migration.md', 'CHANGELOG.md', 'changelog'],
  // The bundle entry's folder is documented as watched, but an edit to
  // demo/site.ts rebuilt nothing (twice, 2026-09-28): watch it explicitly.
  // The FILES, not the folder: the build writes demo/docs.json, so watching
  // 'demo' rebuilt forever (the dev server's loop guard stopped it).
  watchPaths: [
    'demo/site.ts',
    'demo/demo-utils.ts',
    'demo/home-scene.ts',
    'demo/home-talk.ts',
    'demo/scene-posters.ts',
  ],
  staticDirs: ['static'],
  port: 8030,

  // Give a coding agent eyes + hands on the running dev page via haltija: the dev
  // server injects a localhost-gated loader (runtime import of the shared local
  // channel's dev.js — never bundled, self-disables off-localhost) and reuses (or
  // spins up) the channel on 8701. The channel is SHARED across local projects —
  // each dev web server has its own port (8030 here), but they all connect to the
  // one haltija channel; `hj tabs` lists every connected page. Needs mkcert (done).
  haltijaDev: true,

  // tosijs-ui >=1.6.19's build-time example checker only knows the default
  // `tosijs` / `tosijs-ui` import context — but nearly every demo here imports
  // from `tosijs-3d` (the library being documented), which we seed into the LIVE
  // example context in demo/site.ts. The build-time check can't see that custom
  // context and there's no config knob to pass extra contextKeys, so per the
  // tosijs-ui docs we disable it. (The in-browser test tab still runs examples.)
  checkExamples: false,

  // Let the live-example editor's "save local" write an in-browser `/*# */` edit back to its source
  // file. Dev-only + localhost-gated in tosijs-ui's dev server (never on the deployed site). Off by
  // default — which is why an edit-and-save earlier silently didn't reach `src/`: the write endpoint
  // is disabled and the client didn't surface the "not enabled" error. On, it persists to the .ts.
  editableSources: true,

  // A headset has no console: pages post their readings to `/__debug-sink` and
  // the server appends them to a file outside the project (path printed at
  // startup). `demo/site.ts` points the library at it, off the live site.
  debugSink: true,

  // Hosted on GitHub Pages at the 3d.tosijs.net apex subdomain (CNAME).
  host: 'github-pages',

  // Library build: tsc -p tsconfig.build.json (per-file unminified `.js` +
  // `.d.ts` with `removeComments: false`, so the published npm package ships
  // browseable source + types with the /*# */ blocks still embedded for AI
  // readers). buildSite runs this after the doc-site build; no separate tsc
  // step needed in bin/site.ts.
  emitLibrary: true,
  // The doc browser's menu offers "Download ePub" whether or not one was
  // built, and without this the link 404s on the live site.
  epub: { author: 'Tonio Loewald' },
  libraryTsconfig: 'tsconfig.build.json',

  // Importmap so the bundle's runtime `import('jolt-physics')` resolves to
  // the ESM loader copied into static/ by prebuild. (Pages load hydrate.js
  // as a module; nothing of ours loads iife.js any more.)
  // Two head injections: the jolt importmap, and a project-wide override that drops the
  // live-example preview inset. tosijs-ui's `tosi-example` is a LIGHT-DOM component whose
  // `.preview` container carries `padding: var(--spacing)` (~10px breathing room) — sensible
  // for a widget demo, but here nearly every example is a full-bleed `<tosi-b3d>` scene where
  // the inset just fences the canvas off from its own rounded border. The extra `tosi-doc-system`
  // ancestor lifts specificity above the component's own `tosi-example .preview` rule, so this
  // wins regardless of stylesheet injection order (no `!important` needed).
  headExtra: `<script type="importmap">{"imports":{"jolt-physics":"/jolt-physics.wasm-compat.js"}}</script><style>tosi-doc-system tosi-example .preview{padding:0}</style>`,

  // Remote access — `bun run tunnel` (tosijs-ui's `tosijs-tunnel` bin) publishes THIS
  // dev server, not a static copy, at an authenticated URL: the live site, live
  // examples and "save local" editing all work from a phone, a hotel, or a headset.
  //
  // STILL only one hostname — this project's public site is GitHub Pages at
  // 3d.tosijs.net, so there is no static preview to serve, only the live workspace
  // (hence no `preview.url`). But it now carries the `.edit.` label, because 1.9.0-rc.1
  // made that label MEAN something rather than being decoration:
  //
  //     <project>.dev.tosijs.net       read-only static preview, shareable
  //     <project>.edit.dev.tosijs.net  live workspace, session always required
  //
  // A bare `3d.dev.tosijs.net` would now advertise "shareable read-only snapshot" for
  // something that is neither — it is a writable mirror of an uncommitted tree. The
  // prefix is signage for humans, not routing.
  //
  // `requireToken` is left at its rc.1 default of TRUE: no session, nothing at all.
  // Deliberate — the hostname is not a secret (Let's Encrypt publishes every cert to
  // public CT logs), so obscurity isn't doing any work here.
  //
  // `remotePort` MUST be unique per project on the box: sshd's `GatewayPorts no` binds
  // it to the box's loopback, and a second project reusing a port means whichever ssh
  // connected first wins while the other silently forwards nothing. tosijs-ui holds
  // 9787. (`localPort` is left unset: since rc.2 it defaults to `PORT + 1` — 8031 for
  // us — rather than a fixed 8788, so two dev servers can coexist instead of the second
  // dying on EADDRINUSE. It's the dev server's separate loopback-only tunnel listener,
  // and arriving on THAT socket is what marks a request as remote, so writes always
  // demand a session — unforgeable in a way an X-Forwarded-* header is not.)
  // `localPort` is deliberately NOT set: since 1.9.0 both halves resolve it through one
  // shared `resolveTunnelLocalPort` (tosijs-ui#39), so the dev server's listener and the
  // tunnel's probe cannot disagree. It had to be pinned on rc.2, where the server used
  // `PORT + 1` and the bin a hard-coded 8788 — values that coincide only when PORT is
  // 8787, i.e. on tosijs-ui itself, which is exactly why it shipped.
  // The deploy/tunnel HOST comes from the environment, not the repo: this is a
  // public repository, and a committed `user@ip` means any fork running
  // `bun run tunnel` opens outbound SSH to a stranger's box (0.6.0 review
  // finding). The tunnel/deploy bins already resolve
  // `--host ?? PREVIEW_HOST ?? preview.host`, so we commit everything EXCEPT
  // the host and set `PREVIEW_HOST=user@box` in the shell. (The v0.6.0 gate
  // caught the first version of this fix inventing its own variable — use the
  // one upstream already reads.)
  // `host` is deliberately absent (see above) but upstream types it as
  // REQUIRED, so the root typecheck goes red on an otherwise clean tree —
  // which is how a genuinely red `tsc -p tsconfig.json` got normalised and
  // stopped being read. Take it from the env, empty when unset: same runtime
  // behaviour (the bins fall back to PREVIEW_HOST), honest types.
  preview: {
    host: process.env.PREVIEW_HOST ?? '',
    tunnel: { remotePort: 9788, url: 'https://3d.edit.dev.tosijs.net' },
  },

  prebuild: async () => {
    /*
    REGENERATE THE ATTRIBUTE INDEX, idempotently.

    Same rule as the wasm copy below, and for the same reason: `static/` is
    WATCHED, so an unconditional write triggers the next build, which writes
    again. Compare bytes first and the steady state writes nothing.
    */
    const { buildIndex, asText } = await import('./bin/attribute-index.js')
    const index = buildIndex()
    /*
    THE PAGES THAT HAVE A SCENE, for the map on every scene's system bar
    (scene-nav; demo/site.ts fetches this and sets the site's places). Read
    off the same doc comments the pages are made from, so it cannot name a
    page that is not there.
    */
    const { readScenePage, scenePageIndex } = await import(
      './src/scene-pages.js'
    )
    const { readdirSync, readFileSync } = await import('node:fs')
    const sources = [
      ...readdirSync('src')
        .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
        .map((f) => `src/${f}`),
      ...readdirSync('src/docs')
        .filter((f) => f.endsWith('.md'))
        .map((f) => `src/docs/${f}`),
    ].sort()
    const scenePages = scenePageIndex(
      sources
        .map((f) => readScenePage(f, readFileSync(f, 'utf8')))
        .filter((p) => p != null)
    )
    for (const [path, body] of [
      ['static/attributes.json', JSON.stringify(index, null, 2)],
      ['static/attributes.txt', asText(index)],
      ['static/scene-pages.json', JSON.stringify(scenePages)],
    ] as const) {
      const prev = await Bun.file(path)
        .text()
        .catch(() => null)
      if (prev !== body) await Bun.write(path, body)
    }

    /*
    COPY ONLY IF IT CHANGED — an unconditional `cp` is a rebuild loop.

    Since tosijs-ui 1.12.5 the dev server WATCHES `staticDirs` (the fix for
    tosijs-ui#110, which we asked for). This prebuild writes into `static/`, so
    an unconditional copy touched a watched file on every build, which triggered
    the next build, which copied again — 30 rebuilds back to back before the
    server's loop detector stopped it. A build that writes a file it also
    watches never stops on its own.

    Comparing bytes first makes the copy idempotent, so the steady state writes
    nothing and the watcher stays quiet. That is better than adding the file to
    an ignore list: an ignore would hide this instance and leave the next one to
    be discovered the same way.
    */
    const from = 'node_modules/jolt-physics/dist/jolt-physics.wasm-compat.js'
    const to = 'static/jolt-physics.wasm-compat.js'
    const src = await Bun.file(from).arrayBuffer()
    const dst = await Bun.file(to)
      .arrayBuffer()
      .catch(() => null)
    const same =
      dst != null &&
      dst.byteLength === src.byteLength &&
      Buffer.from(dst).equals(Buffer.from(src))
    if (!same) await Bun.write(to, src)
  },
})
