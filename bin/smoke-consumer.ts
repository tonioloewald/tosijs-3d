#!/usr/bin/env bun
/*
Consume tosijs-3d the way an adopter does, from the TARBALL, and check what only
that reveals. Run by the publish workflow (practices/publishing-via-oidc.md) on
the tarball about to be staged and again on the registry's copy; `bun run
test-consumer` runs it on a fresh pack of this tree.

WHY OUR OWN rather than the practices' generic smoke: the generic one compiles
with `skipLibCheck` off and nothing else, and Babylon's own .d.ts files name
WebGPU types (`GPUBuffer`, `GPUDevice`, …) that exist only with
`@webgpu/types`. So every Babylon-based package failed it on its PEER's
declarations, never reaching ours (first dry run, 2026-09-26). A real Babylon
consumer has `@webgpu/types` (Babylon's docs say so) or skips lib checks; this
does the former, so OUR .d.ts are still checked strictly.

What it adds that the generic one does not:
  - the PURE subpaths import under plain Node with no DOM — the check that
    found tosijs-3d#69 (394 extensionless specifiers) and the reason those
    subpaths exist (headless validation of documents)
  - the superseded modules stay unreachable
  - no stray files, and a size ceiling that notices the next accidental ship

CONTRACT with publish-smoke: print the tarball's path, and test THAT file.
*/

import { $ } from 'bun'
import { copyFileSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import * as path from 'path'

const failures: string[] = []
const passes: string[] = []
function check(name: string, ok: boolean, detail = '') {
  if (ok) passes.push(`  ✅ ${name}`)
  else failures.push(`  ❌ ${name}${detail ? `\n       ${detail}` : ''}`)
}

const repo = process.cwd()
const pkg = await Bun.file(`${repo}/package.json`).json()
const work = mkdtempSync(path.join(tmpdir(), 'tosijs-3d-consumer-'))

// Modules documented as importable with no DOM (see src/no-dom.test.ts, which
// pins the same property from source; this pins it from the PUBLISHED files).
const PURE = [
  'scene-schemas',
  'light-settings',
  'color',
  'world-store',
  'world-topology',
  'wind',
  'voxel-galaxy',
  'mersenne-twister',
  'perlin-noise',
  'fly-by-wire',
  // The engine-free character core (pure-core.test.ts keeps Babylon out).
  'human-pack',
  'human-morph',
  'human-rig',
  'rig-fit',
  'rig-recipe',
  'retarget',
  'bone-heat',
  'spatial-transform',
  'proxy-fit',
  'proxy-rigid',
  'hair-fit',
  'garment-cut',
  'garment-file',
  'uv-unwrap',
  'skin-tone',
  'character-file',
  'rigged-body',
  'character-settings',
  'proxy-cover',
  'asset-url',
  'skinned-glb',
  'glb-chunks',
  'eye-art',
  'png',
  'hair-place',
  'mesh-sdf',
  'fit-extremes',
  'skin-paint',
  'cloth-bake',
  'character-sources',
  'glb-rig',
  'rigged-body-glb',
  'ual-rest',
  'spring-vrm',
  'library-catalogue',
  'pose-solve',
  'hand-socket',
  'garment-proxy',
  'garment-bind',
  'material-recipe',
  'glb-clips',
]

try {
  let tarball: string
  const given = process.env.SMOKE_TARBALL
  if (given) {
    tarball = path.join(work, path.basename(given))
    copyFileSync(path.resolve(repo, given), tarball)
  } else {
    const out = await $`npm pack --pack-destination ${work}`.cwd(repo).quiet()
    tarball = path.join(work, out.stdout.toString().trim().split('\n').pop()!)
  }
  console.log(`📦 testing ${tarball}`)

  // ── the artifact ─────────────────────────────────────────────────────────
  const listing = (await $`tar -tzf ${tarball}`.quiet().text())
    .split('\n')
    .filter(Boolean)
  const strays = listing.filter((f) =>
    /(^|\/)(\.DS_Store|\.metadata_never_index|\.env(\..*)?|npm-debug\.log.*|tsconfig\.tsbuildinfo)$/.test(
      f
    )
  )
  check('no local cruft in the tarball', strays.length === 0, strays.join(', '))
  check(
    'no src/ in the tarball (dist is the product)',
    !listing.some((f) => f.startsWith('package/src/'))
  )
  // ~2.1 MB packed at 0.8.4 (791 files). The ceiling is there to notice the
  // next site bundle or asset that slips into `files`, not to police growth.
  /*
  A TRIPWIRE FOR STRAYS, not a size goal: an asset, a tarball or a scratch
  file packed by accident adds megabytes, where a release's own growth adds
  kilobytes. Raised from 4 MB at 0.13.2 (4.01 MB: conversations, NPCs, doors,
  chests, pickups and trade). `bun run sizes` is where size is watched.
  */
  const bytes = Bun.file(tarball).size
  check(
    `tarball under 5 MB (is ${(bytes / 1e6).toFixed(2)} MB, ${
      listing.length
    } files)`,
    bytes < 5_000_000
  )

  // ── a consumer project ───────────────────────────────────────────────────
  const proj = path.join(work, 'consumer')
  await $`mkdir -p ${proj}`.quiet()
  await Bun.write(
    `${proj}/package.json`,
    JSON.stringify({ name: 'consumer-smoke', private: true, type: 'module' })
  )
  // npm, not bun: npm REFUSES a peer range bun would quietly resolve. The
  // Babylon peers are optional (an engine-free consumer takes none of them),
  // but this is the Babylon consumer, so it installs them as one would.
  const peers = Object.entries(pkg.peerDependencies ?? {})
    .filter(
      ([n]) =>
        !pkg.peerDependenciesMeta?.[n]?.optional || n.startsWith('@babylonjs/')
    )
    .map(([n, r]) => `${n}@${r}`)
  const inst =
    await $`npm install --no-audit --no-fund ${tarball} ${peers} @webgpu/types typescript@5`
      .cwd(proj)
      .nothrow()
      .quiet()
  check(
    'npm installs the tarball with its peers',
    inst.exitCode === 0,
    inst.stderr.toString().trim().split('\n').slice(-6).join('\n       ')
  )

  if (inst.exitCode === 0) {
    // Superseded modules must not resolve (the wildcard export would otherwise
    // make them public API).
    for (const dead of ['reflections', 'dynamic-shadows', 'rippling-water']) {
      const r =
        await $`node -e ${`import('tosijs-3d/${dead}').then(()=>process.exit(1),e=>process.exit(e.code==='ERR_PACKAGE_PATH_NOT_EXPORTED'?0:2))`}`
          .cwd(proj)
          .nothrow()
          .quiet()
      check(`tosijs-3d/${dead} is blocked`, r.exitCode === 0)
    }

    // Pure subpaths EVALUATE under plain Node: resolution AND evaluation.
    for (const name of PURE) {
      const r =
        await $`node --input-type=module -e ${`await import('tosijs-3d/${name}')`}`
          .cwd(proj)
          .nothrow()
          .quiet()
      check(
        `node imports tosijs-3d/${name} with no DOM`,
        r.exitCode === 0,
        r.stderr.toString().trim().split('\n').slice(0, 3).join('\n       ')
      )
    }

    // Types: every entry, strictly, skipLibCheck OFF — with @webgpu/types in
    // scope, as a Babylon consumer has, so failures are OURS.
    const specs = [
      'tosijs-3d',
      'tosijs-3d/demo-utils',
      ...PURE.map((n) => `tosijs-3d/${n}`),
    ]
    await Bun.write(
      `${proj}/smoke.ts`,
      specs
        .map(
          (s, i) =>
            `import type * as m${i} from '${s}'\nexport type T${i} = typeof m${i}\n`
        )
        .join('')
    )
    const tsc =
      await $`npx tsc --noEmit --strict --skipLibCheck false --module esnext --moduleResolution bundler --target es2022 --lib es2022,dom,dom.iterable --types @webgpu/types smoke.ts`
        .cwd(proj)
        .nothrow()
        .quiet()
    /*
    ATTRIBUTE, then judge. Only errors in OUR declarations (or the import
    file itself: a subpath that does not resolve) fail this. Peers fight each
    other on their own schedule — the first CI run installed a newer
    @webgpu/types than Babylon 9's own augmentations agree with, and 16
    errors landed in node_modules/@babylonjs and @webgpu, none of them
    reachable from anything we ship. Those are printed, not failed, so a peer
    regression stays visible without blocking our release on it.
    */
    const errors = tsc.stdout
      .toString()
      .trim()
      .split('\n')
      .filter((l) => /\(\d+,\d+\): error TS/.test(l))
    const ours = errors.filter(
      (l) => l.includes('node_modules/tosijs-3d/') || l.startsWith('smoke.ts')
    )
    check(
      `our .d.ts compile for a strict consumer (skipLibCheck off; ${specs.length} entries)`,
      ours.length === 0,
      ours.slice(0, 12).join('\n       ')
    )
    if (errors.length > ours.length) {
      const peer = errors.length - ours.length
      console.log(
        `⚠️ ${peer} error(s) in PEER declarations (not ours, not failing):\n  ` +
          errors
            .filter((l) => !ours.includes(l))
            .slice(0, 4)
            .join('\n  ')
      )
    }
  }

  // ── a package built on us, checking its OWN types ────────────────────────
  // It has Babylon's core and not gui, materials or loaders, which npm does not
  // install for it (they are optional). Our main entry's types must still
  // compile there, or its publish check fails on our declarations (#6004).
  // Side-effect imports are checked too, as TypeScript 6 does by default.
  const lean = path.join(work, 'core-only')
  await $`mkdir -p ${lean}`.quiet()
  await Bun.write(
    `${lean}/package.json`,
    JSON.stringify({ name: 'core-only-smoke', private: true, type: 'module' })
  )
  const core = `@babylonjs/core@${pkg.peerDependencies['@babylonjs/core']}`
  const leanInst =
    await $`npm install --no-audit --no-fund ${tarball} ${core} @webgpu/types typescript@5`
      .cwd(lean)
      .nothrow()
      .quiet()
  check(
    'npm installs the tarball beside @babylonjs/core alone',
    leanInst.exitCode === 0,
    leanInst.stderr.toString().trim().split('\n').slice(-6).join('\n       ')
  )
  if (leanInst.exitCode === 0) {
    await Bun.write(
      `${lean}/smoke.ts`,
      `import type * as m from 'tosijs-3d'\nexport type T = typeof m\n`
    )
    const tsc =
      await $`npx tsc --noEmit --strict --skipLibCheck false --noUncheckedSideEffectImports --module esnext --moduleResolution bundler --target es2022 --lib es2022,dom,dom.iterable --types @webgpu/types smoke.ts`
        .cwd(lean)
        .nothrow()
        .quiet()
    const ours = tsc.stdout
      .toString()
      .split('\n')
      .filter(
        (l) => l.includes('node_modules/tosijs-3d/') || l.startsWith('smoke.ts')
      )
    check(
      'the main entry’s types compile without the optional Babylon packages',
      ours.length === 0,
      ours.slice(0, 12).join('\n       ')
    )
  }

  // ── an engine-free consumer (a three.js app taking the character core) ───
  // A plain install must not bring Babylon, and the pure subpaths must still
  // import: that is what makes the Babylon peers optional.
  const bare = path.join(work, 'engine-free')
  await $`mkdir -p ${bare}`.quiet()
  await Bun.write(
    `${bare}/package.json`,
    JSON.stringify({ name: 'engine-free-smoke', private: true, type: 'module' })
  )
  const bareInst = await $`npm install --no-audit --no-fund ${tarball}`
    .cwd(bare)
    .nothrow()
    .quiet()
  check(
    'npm installs the tarball alone (an engine-free consumer)',
    bareInst.exitCode === 0,
    bareInst.stderr.toString().trim().split('\n').slice(-6).join('\n       ')
  )
  if (bareInst.exitCode === 0) {
    const babylon = await Bun.file(
      `${bare}/node_modules/@babylonjs/core/package.json`
    ).exists()
    check('an engine-free install brings no Babylon', !babylon)
    const imports = PURE.map((n) => `await import('tosijs-3d/${n}')`).join(';')
    const r = await $`node --input-type=module -e ${imports}`
      .cwd(bare)
      .nothrow()
      .quiet()
    check(
      `node imports the ${PURE.length} pure subpaths with no Babylon installed`,
      r.exitCode === 0,
      r.stderr.toString().trim().split('\n').slice(0, 3).join('\n       ')
    )
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}

console.log(passes.join('\n'))
if (failures.length) {
  console.log(failures.join('\n'))
  console.log(`\n❌ ${failures.length} consumer check(s) failed`)
  process.exit(1)
}
console.log(`\n✅ ${passes.length} consumer checks passed`)
