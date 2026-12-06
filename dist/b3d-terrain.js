/*#
# b3d-terrain

Procedural terrain generator using 3D Perlin noise sampled on a cylinder surface.
Longitude (u) wraps seamlessly; latitude (v) reflects at the midpoint, creating
symmetric hemispheres with no singularities. Two noise layers (gross
contour and fine detail) each pass through gradient filters for shaping plateaus, mesas, etc.

## Demo

```js
import { b3d, b3dSun, b3dSkybox, b3dTerrain, b3dCloudDeck, b3dWater, b3dHud, b3dLight, b3dFog, b3dAircraft, b3dDeath, b3dLibrary, gameController, inputFocus, label3d, slider3d, toggle3d, blendProfiles, mesaProfile, cliffProfile, rollingProfile, profileField, volcano } from 'tosijs-3d'
import { tosi, elements } from 'tosijs'
const { div, span } = elements

const { demo } = tosi({
  demo: {
    seed: 111,
    volcano: false,
    // AMPLITUDES INTERACT WITH horizScale: the scales are DIVIDED by it, so at
    // h-size 8 a grossScale of 0.015 means ~530m features — and a few metres
    // of amplitude across 530m is a plain, not a landscape.
    // (⚠️ line comments ONLY in a doc demo: a block comment's closing
    // delimiter ends the enclosing doc comment and truncates the demo —
    // which is exactly how v-size ended up undefined and this went flat.
    // Writing the delimiter even inside a line comment does it too.)
    grossScale: 0.015,
    detailScale: 0.09,
    horizScale: 8,
    grossAmplitude: 350,
    detailAmplitude: 45,
    wireframe: false,
    debugColor: false,
  },
})

// The weather is ONE dial. Transmission, the gloom under the deck and (past 1)
// the height of the cloud all follow `coverage`, so there is no way to ask for
// a sky that contradicts itself. Past 1 the base stays put and the top towers.
//
// `cloud base` is separate because it is geography, not weather: drop it to
// ~250 and the peaks stand out of the overcast, and you have to get down into
// the valleys to see anything at all.
const { sky } = tosi({
  sky: { coverage: 0.3, altitude: 400, timeOfDay: 10, orographic: 0.8 },
})

// Priority-pool quadtree LOD: one shared pool of tiles, fine near / coarse far,
// filled by priority (biased toward where you're looking + going). horizScale 4
// makes level-0 tiles 320 across, so the fine region is broad; reach 5000 puts
// the coarse edge just past the fog. Larger radius so the cylinder doesn't repeat.
const terrain = b3dTerrain({
  seed: demo.seed,
  biome: 'on', // biome-shaded — see /biome-chart/ for the full showcase
  surfaceType: 'cylinder',
  radius: 1000,
  cylinderHeight: 1000,
  // Big tiles + few levels keep the pool small and the meshes cheap. tileSize /
  // lodLevels / reach are world-shape choices; hiResSubdivisions and poolSize are
  // left to adapt to the device tier (see b3d-quality) — a workstation gets more
  // detail, a Quest less, with no per-scene tuning.
  tileSize: 128,
  lodLevels: 3,
  splitFactor: 2,
  reach: 5000,
  grossScale: demo.grossScale,
  detailScale: demo.detailScale,
  horizScale: demo.horizScale,
  grossAmplitude: demo.grossAmplitude,
  detailAmplitude: demo.detailAmplitude,
  // Auto-centre the heightfield on 0 (peaks up, valleys down) so the water plane at 0 floods the
  // valleys into a sea — and it stays centred as you slide v-size, unlike a fixed baseHeight.
  center: true,
  wireframe: demo.wireframe,
  debugColor: demo.debugColor,
})
// LOCALIZED slope profiles give the terrain regional character: mesas in one
// province, rolling country in another, sea-cliff coasts in a third — with
// continuous transitions between (see /slope-profile/).
terrain.grossFilter = blendProfiles(
  blendProfiles(mesaProfile(5), cliffProfile(0.45, 0.12), profileField(demo.seed + 7, 0.003)),
  rollingProfile(0.4),
  profileField(demo.seed + 13, 0.0024)
)
terrain.regenerate()

const posDisplay = span({ class: 'pos-display' })

// Fly the terrain in the VTOL aircraft. It spawns under the cloud base (400) and
// above the peaks, already above the hover ceiling → in FLIGHT mode:
// right trigger = forward throttle, pull back to climb, turn stick banks.
const plane = () => b3dAircraft({
  library: 'vehicles', meshName: 'scout',
  // A ceiling ABOVE the cloud deck, because the whole point of a deck is that
  // you can be under it, in it, or over it. The stock 300 m is a low-level
  // strike ceiling and it sat below even the spawn altitude here.
  player: true, y: 320, ceiling: 1600, vtolSpeed: 6, maxSpeed: 50,
})
const focus = inputFocus(gameController(), plane())

const scene = b3d(
  {
    frameRate: 60,
    gamepad: true,
    // Controls live in the dual-presence scene panel: the owl opens them on flat
    // screens, and the SAME panel opens in VR — so you can retune
    // the terrain from inside the headset. All widgets bind the same `demo.*`
    // reactive values the regenerate observers below already watch.
    panelTitle: 'Terrain',
    scenePanel: () => [
      slider3d({ label: 'gross scale', value: demo.grossScale, min: 0.005, max: 0.3, scale: 'log' }),
      slider3d({ label: 'detail scale', value: demo.detailScale, min: 0.02, max: 1, scale: 'log' }),
      slider3d({ label: 'h size', value: demo.horizScale, min: 0.25, max: 10, scale: 'log2' }),
      slider3d({ label: 'v size', value: demo.grossAmplitude, min: 0, max: 400, step: 1 }),
      slider3d({ label: 'v detail', value: demo.detailAmplitude, min: 0, max: 50, step: 0.5 }),
      slider3d({ label: 'seed', value: demo.seed, min: 0, max: 999, step: 1 }),
      // A PROVINCE, on the live terrain: an authored volcano forced through the
      // noise plus the volcanism field that makes it glow. This is the half of
      // the province idea that works today — the carving half needs a
      // volumetric tile path (see TUNNEL-DESIGN). Worth having here because it
      // is the half that meets LOD, streaming and floating origin.
      toggle3d({
        label: 'volcano province',
        value: demo.volcano,
        handleChange: (on) => {
          const v = volcano({ x: 600, z: -400, radius: 420, height: 260, craterRadius: 90, craterDepth: 80 })
          terrain.landform = on ? v.landform : null
          terrain.provinceField = on ? v.province : null
          terrain.regenerate()
        },
      }),
      label3d({ text: 'Weather' }),
      slider3d({ label: 'cloud cover', value: sky.coverage, min: 0, max: 2, step: 0.02 }),
      slider3d({ label: 'cloud base', value: sky.altitude, min: 60, max: 1400, step: 10 }),
      slider3d({ label: 'time of day', value: sky.timeOfDay, min: 0, max: 24, step: 0.25 }),
      slider3d({ label: 'orographic', value: sky.orographic, min: 0, max: 1, step: 0.05 }),
      toggle3d({ label: 'wireframe', value: demo.wireframe }),
      toggle3d({ label: 'debug color', value: demo.debugColor }),
    ],
    update(el) {
      const cam = el.scene.activeCamera
      if (cam) {
        const p = cam.globalPosition // world pos (the chase cam is parented)
        posDisplay.textContent =
          `pos: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`
      }
    },
  },
  b3dSun({ activeDistance: 80 }),
  // THE PAIR: a 256 cube for the nebulae, a data cube the shader decodes into
  // points for the stars. Split because they are different KINDS of thing —
  // one is low-frequency and one is not — and the points stay points at any
  // zoom rather than being a smear baked at one resolution.
  b3dSkybox({
    timeOfDay: sky.timeOfDay,
    realtimeScale: 0,
    starfieldCube: '/sky/nebula',
    starfieldData: '/sky/stars',
    starfieldTilt: '12,25,58',
  }),
  b3dLight({ intensity: 0.5 }),
  b3dFog({ syncSkybox: true, start: 1000, end: 4000 }),
  b3dLibrary({ url: '/test-3.glb', type: 'vehicles' }),
  terrain,
  // A cloud DECK over the peaks. `follow` keeps it centred under you and it is
  // origin-shift aware, so it neither runs out nor lurches when the terrain rebases
  // the world — the sheet slides, the weather stays where it is. Fly up through it
  // and the world whites out; the shadows underfoot are the same field you flew into.
  //
  // This is the layer case. Blob clouds (b3d-clouds) are still the right tool for
  // cloud you fly BETWEEN, and for a stylised sky — see their own page.
  // `orographic` asks the TERRAIN for its own height sampler, so the towers build
  // over the mountains that are actually there — landforms, the volcano province,
  // slider changes and all — rather than over a second guess at the same ground.
  b3dCloudDeck({
    altitude: sky.altitude,
    coverage: sky.coverage,
    orographic: sky.orographic,
    wind: 10,
  }),
  // A sea at height 0. The terrain now straddles 0 (center above), so the valleys flood into
  // fjords and islands. Big AND `follow`: the plane snaps to a coarse grid under the camera (so it
  // never runs out from under you and never flickers), while the ripples stay anchored in world
  // space — an endless, stationary ocean. Dive below it and the underwater fog closes in.
  b3dWater({ y: 0, waterSize: 8000, follow: true, twoSided: true }),
  // Cockpit HUD (speed / altitude / horizon). Cockpit view only by default.
  b3dHud({}),
  // Death's exit: crash into a hillside and you get the wreck, spectate, and a
  // respawn panel instead of being welded to the wreck forever.
  b3dDeath({ title: 'DOWN', spectate: 'chase', respawn() { focus.appendChild(plane()) } }),
  focus,
)

// Only a readout stays as a flat overlay — the tweakable settings all live in the
// settings panel (which also works in VR). See the `scenePanel` hook above.
preview.append(
  scene,
  div(
    { class: 'debug-panel' },
    posDisplay,
  )
)

// Regenerate terrain when parameters change
for (const key of ['seed', 'grossScale', 'detailScale', 'horizScale', 'grossAmplitude', 'detailAmplitude', 'wireframe', 'debugColor']) {
  demo[key].observe(() => {
    terrain.regenerate()
  })
}
```
```css
.preview { display: flex; flex-direction: column; height: 100%; }
tosi-b3d { flex: 1; min-height: 0; width: 100%; }
.debug-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 16px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  border-radius: 6px;
  font-size: 13px;
}
.debug-panel label {
  display: flex;
  align-items: center;
  gap: 4px;
}
.debug-panel p {
  margin: 0;
  opacity: 0.7;
}
.pos-display {
  font-family: ui-monospace, monospace;
  font-size: 12px;
  opacity: 0.7;
}
```

Pull back on the stick to climb, the triggers go up and down (they are the throttle once you are fast), and turn to bank. The terrain's settings are in the scene panel (the owl), in VR too.

## How it works

The terrain streams from one shared **priority pool** of tiles over a **quadtree
LOD**: fine near the camera, coarse far, with exactly one LOD per patch of ground
(a coarse cell is exactly four finer cells — no overlap, no gaps). Each frame the
pool is diffed against the cells that *should* exist; blanks are filled by
priority (near, and biased toward where you're facing/travelling) — reusing free
tiles or stealing the weakest placed one — capped at `fillBudget` per frame so
movement never hitches. Per-tile skirts (with lied normals) hide any crack at a
LOD boundary. Includes floating-origin rebasing and a recenter mechanism — when
travel exceeds `maxTravelDistance`, a `recenter-needed` event fires so the game
layer can orchestrate a visual transition before calling `recenter()`.

## Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `seed` | `12345` | Noise seed |
| `surfaceType` | `'cylinder'` | `'cylinder'`, `'torus'`, or `'sphere'` |
| `majorRadius` | `100` | Torus major radius |
| `minorRadius` | `40` | Torus minor radius |
| `radius` | `200` | Sphere/cylinder radius |
| `cylinderHeight` | `200` | Cylinder height (v range before reflection) |
| `tileSize` | `10` | World-space size of a level-0 (finest) tile |
| `hiResSubdivisions` | `auto` | Vertices per tile edge (same at every level); `auto` = device tier |
| `lodLevels` | `5` | Number of LOD levels; level k tiles are `tileSize × 2^k` |
| `poolSize` | `auto` | Shared tile budget; the pool renders the top-priority cells (`auto` = device tier) |
| `fillBudget` | `auto` | Max tiles (re)built per frame — a churn backstop (`auto` = device tier) |
| `tileBuildMs` | `auto` | **Milliseconds of tile building allowed per frame** — the cap that actually bounds the worst frame. A tile COUNT bounds it only by accident (a tile's cost swings with subdivisions, octaves, device and JS engine); a time cap bounds it by construction everywhere, and self-corrects when you raise detail. Always builds ≥1 tile. (`auto` = device tier) |
| `splitFactor` | `2` | LOD falloff: subdivide a cell when nearer than `splitFactor × tileSize` |
| `reach` | `0` | Terrain radius (0 = auto from the coarsest tile). Clamped against `tileSize` — the product is the footgun. Import `budgetedReach` from `tosijs-3d/terrain-grid` to clamp a slider against the same limit |
| `grossScale` | `0.015` | Gross noise frequency — a RECIPROCAL wavelength, so SMALL numbers make BIG landforms (0.015 ≈ 65m features before `horizScale`) |
| `detailScale` | `0.09` | Detail noise frequency, same units |
| `horizScale` | `1` | Horizontal world scale — scales every tile's size AND the sampling together (>1 = bigger terrain that reaches further; a clean zoom, not just a frequency change) |
| `debugColor` | `false` | Debug: tint each tile a distinct hashed colour to expose the tile/LOD layout |
| `profile` | `false` | Debug: time tile building and report it on `debugState` (see below). Off = zero cost |
| `grossAmplitude` | `8` | Gross height multiplier. ⚠️ Meaningless on its own: it's spread over `grossScale`/`horizScale`, so the same number is a mountain range at one scale and a plain at another |
| `detailAmplitude` | `3` | Detail height multiplier. Landscape reads best when this does REAL work rather than 5% — big gross features, small gross amplitude, busy detail |
| `biome` | `'off'` | `'on'` shades the ground with the procedural biome shader ([biome-plugin](/biome-plugin/)): a flat-colour chart picked from temperature, moisture, height and slope. Tune it live through `.biomePlugin` |
| `biomeSeaLevel` | `0` | Sea level for the biome classifier (`biome="on"`) — keep it equal to your water plane's `y` |
| `biomeLapseRate` | `0` (auto: 0.004) | Height→temperature lapse, in the biome CHART's units per metre (not `biomeTemperature`'s; see biome-chart). ⚠️ Must be scaled to your vertical range: `≈ baseTemperature / relief`. The auto value, 0.004, is fixed (not scaled to your relief): it is a small-world number and renders a 340m world entirely as snow |
| `biomeTemperature` | `0.45` | Sea-level temperature: `0` is 0 °C and each unit is 50 °C, so the default is 22.5 °C, `-1` is -50 °C, and it is not limited to that range (see biome-chart's `chartTemperature`). LIVE |
| `biomeMoisture` | `-1` (auto 0.45) | Land moisture, `0…1`: dead → dry (dune) → medium (steppe) → **wet (forest)**. Land sits on the chart at three quarters of this (the top row is the sea's), so forest needs ≈1 and a green world wants ~0.9; height and the climate regions dry it from there. The default is steppe. LIVE |
| `biomeVolcanicScale` | `-1` (auto 0.09) | Volcanic plate frequency, 1/m. Scale to the volcano: 0.09 suits a ~50 m cone; a 400 m one wants ~0.02. LIVE |
| `biomeSeason` | `0.25` | Where in the year it is, 0…1: 0 spring equinox, 0.25 midsummer, 0.5 autumn equinox, 0.75 midwinter. Does nothing while `biomeSeasonality` is 0. LIVE |
| `biomeSeasonality` | `0` | How far the year swings the temperature axis, in chart units (0 = no seasons; 0.2 is temperate). Winter cools the whole chart; autumn turns decorator leaves. LIVE |
| `normalSmoothing` | `0.6` | Low-pass the NORMALS' height field (positions stay crisp) — kills cliff-face zigzag |
| `landform` (property) | `null` | `(x,z,h) => h'` — force an authored shape through the noise. See [landform](?landform.ts) |
| `provinceField` (property) | `null` | `(x,z) => 0..1` — local volcanism, carried per-vertex to the biome shader |
| `rimCollar` | `12` | Metres the rim of a patch hole folds down into the opening |
| `lat` / `lon` | `-45` / `0` | Where this ground is on its planet: the latitude and longitude of the terrain's origin, degrees. On a cylinder or torus, the same position in the noise's domain |
| `planet` | `''` | A selector for the `<tosi-b3d-planet>` this is the GROUND OF (`'#moon'`, sphere only): where the sea, coasts and mountain ranges are is the planet's, scaled to this `radius` with the sea at 0, and this terrain's detail layer and landforms ride on top. A pin on the globe lands on the ground it shows. Rebuilds when the planet changes. (The other way round, a planet's `terrain` draws the globe from this ground) |
| `worldU` / `worldV` | `0` / `0.25` | The same place as fractions of a turn (JS properties over `lon`/`lat`: `worldU = lon / 360`, `worldV = (lat + 90) / 180`). ⚠️ `worldV = 0` (`lat = -90`) puts a cylinder world ON a mirror plane (`CylinderSampler` reflects v) — 0.25 is the furthest from both |
| `baseHeight` | `0` | Flat vertical offset (m). The noise is 0..amplitude; `-grossAmplitude/2` centres the terrain on 0 so a water plane at 0 floods the valleys into a sea |
| `center` | `false` | Centre the heightfield on 0 (an offset of `-grossAmplitude/2`) whatever the amplitude, so a water plane at 0 keeps reading as a sea while you tune. Adds to `baseHeight` |
| `originResetThreshold` | `500` | Distance before origin rebase |
| `maxTravelDistance` | `5000` | Distance before firing recenter-needed event |
| `wireframe` | `false` | Debug: render terrain as wireframe |
| `solid` | `'on'` | Characters stand on it and walk up its slopes; `'off'` lets them through |

## Profiling tile builds

Terrain is the only place this library does *bulk* numeric work in a burst, so it's the
only real candidate for a worker or wasm. Before moving anything, measure it:

```javascript
terrain.setProfiling(true)   // or the `profile` attribute
// …fly around for a bit, then:
terrain.resetProfile()       // drop the first-load burst
// …fly some more:
console.table(terrain.debugState)
```

`debugState` splits the cost where it actually matters — **not** into "fast" and "slow",
but into **movable** and **immovable**:

| Field | Means |
|-------|-------|
| `fieldMsPerTile` | Noise + analytic normals. Plain float arithmetic — a worker or wasm *could* take this |
| `skirtMsPerTile` | Skirt verts + debug tint. Also movable |
| `uploadMsPerTile` | `updateVerticesData` — a GPU handoff. **Nothing** moves this off the main thread |
| `movableShare` | The **ceiling on any threading/wasm win**. If it's small, don't bother |
| `nsPerSample` | Cost per `heightAt` (each is 2 fractal calls × 6 octaves = 12 perlin evals) |
| `worstFrameMs` | The hitch you actually feel — one saturated frame, not the average tile |
| `worstFrameSaturated` | Whether that frame hit `fillBudget` (the cap set the ceiling, not the work) |

Two things to know before reading the numbers. `samplesPerTile` counts **five** `heightAt`
per vertex — one for the height, four for the ±e normal gradient — so ~80% of the noise
exists to make normals; sampling a padded grid once and central-differencing it would cut
that ~4–5× **in plain JS**, before any new technology. And a big `movableMs` only becomes a
*felt* win if it moves off-thread: making a blocking 20ms burst into a blocking 5ms burst
still drops frames (and in XR a dropped frame is nausea, not jank).

## The tile grid

The arithmetic under the tiles is pure (no Babylon, no DOM) and exported as
`tosijs-3d/terrain-grid`: where a tile sits in the world, which world point
each of its vertices samples, how far a level reaches, and which coarse tiles a
finer level hides. You only need it if you build on the tile substrate yourself
(a volumetric patch, a custom streamer), or to clamp a `reach` slider with
`budgetedReach`.

```javascript
import { lodTileSize, tileCenter, cellIndex } from 'tosijs-3d/terrain-grid'

lodTileSize(128, 2) // 512: each level doubles the tile
cellIndex(700, 512) // 1: which tile a coordinate falls in
tileCenter(1, -2, 512) // { x: 512, z: -1024 }
```

`desiredCells` is the quadtree: given a viewer, the set of tiles that should
exist. See also [[sdf-lattice]].

## Usage

```javascript
import { b3d, b3dTerrain, plateauFilter } from 'tosijs-3d'

const terrain = b3dTerrain({
  seed: 42,
  surfaceType: 'cylinder',
  grossScale: 0.02,
  grossAmplitude: 10,
})

// Apply a plateau gradient filter for stepped terrain
terrain.grossFilter = plateauFilter(5)
terrain.regenerate()

document.body.append(b3d({}, terrain))
```
*/
/*{ "parent": "terrain", "order": 10 }*/
import { B3dChild, isOff } from './b3d-utils.js';
import * as BABYLON from '@babylonjs/core';
import { PerlinNoise } from './perlin-noise.js';
import { PiecewiseLinearFilter } from './gradient-filter.js';
import { TorusSampler, SphereSampler, CylinderSampler, } from './surface-sampler.js';
import { directionToGround, groundToDirection, groundToLatLon, latLonToGround, seamWeight, } from './sphere-map.js';
import { buildTileField, tileIndexPlan, patchResident, tileFieldScratchSize, tileFieldSampleCount, desiredCellsInto, budgetedReach, MAX_TILES_ACROSS, } from './terrain-grid.js';
import { headsetDevice, resolveBudget } from './b3d-quality.js';
import { attachBiomePlugin, defaultBiomeParams, } from './biome-plugin.js';
/** The plugin's own defaults — what a negative (AUTO) climate dial means. */
const BIOME_AUTO = defaultBiomeParams();
let warnedOldTemperature = false;
const freshBiomeMemo = () => ({
    sea: NaN,
    relief: NaN,
    sheet: NaN,
    lapse: NaN,
    temperature: NaN,
    moisture: NaN,
    volcanicScale: NaN,
    season: NaN,
    seasonality: NaN,
});
import { touchesExtent } from './landform.js';
import { b3dEffect } from './b3d-effect.js';
import { chartTemperature } from './biome-chart.js';
import { realNow } from './clock.js';
/** Default `worldV`: a quarter turn from BOTH of CylinderSampler's mirror
 * planes (v = 0 and v = 0.5), which is the furthest you can sit from either. */
const MIRROR_SAFE_V = 0.25;
// Pack (level, gx, gz) into a single number for Map/Set keys. Floating-origin
// rebasing keeps gx/gz within a few hundred of the origin, so a linear pack with a
// generous ±2^20 range is collision-free with enormous margin — and, unlike a
// template-string key, allocates nothing. This matters: the streamer keyed ~200
// cells/tiles per frame, and those short-lived strings were its main GC load.
const KEY_BIAS = 1 << 20; // 1,048,576
const cellKeyNum = (level, gx, gz) => level * 4_398_046_511_104 + // 2^42
    (gx + KEY_BIAS) * 2_097_152 + // (gx+2^20) · 2^21
    (gz + KEY_BIAS);
// Two clocks, so profiling costs literally nothing when it's off — no branch inside the
// vertex loop, just a nullary that folds to a constant.
const ZERO = () => 0;
const PERF_NOW = () => realNow();
const emptyTileProfile = () => ({
    tiles: 0,
    samples: 0,
    field: 0,
    skirt: 0,
    upload: 0,
    frames: 0,
    frameTiles: 0,
    frameMs: 0,
    worstFrameMs: 0,
    worstFrameTiles: 0,
    worstFrameSaturated: false,
    frameTimeCapped: false,
});
export class B3dTerrain extends B3dChild {
    static preferredTagName = 'tosi-b3d-terrain';
    static shadowStyleSpec = {
        ':host': {
            display: 'none',
        },
    };
    static initAttributes = {
        /*
        WHERE ON ITS PLANET THIS GROUND IS, in degrees: the latitude and longitude
        of the terrain's origin (#103). On a sphere that is a place on the globe
        (`latLonAt`, `groundAt` and `planetSurface()` agree with it). On a
        cylinder or torus it is the same position in the noise's domain, read
        through `worldU`/`worldV`. -45 is the old default `worldV` of 0.25: a
        quarter turn from both of the cylinder's mirror planes.
        */
        lat: (MIRROR_SAFE_V * 180 - 90),
        lon: 0,
        /*
        THE PLANET THIS IS THE GROUND OF (#3344): a selector for a
        `<tosi-b3d-planet>` ('#moon'). On a sphere, the large shape (where the
        sea, the coasts and the mountain ranges are) is the planet's, scaled to
        this terrain's `radius`, with the sea at 0; the terrain's own detail
        layer and landforms ride on top. So a pin on the globe lands on the
        ground it shows. '' for none: the terrain's own noise.
        */
        planet: '',
        // Procedural biome shader (TERRAIN-SHADER-DESIGN.md) — flat-colour chart
        // classification on the terrain material; tune live via `.biomePlugin`.
        biome: 'off',
        biomeSeaLevel: 0,
        // 0 = the biome default (0.004/m). MUST be scaled to `grossAmplitude`:
        // the lapse converts height to temperature, so a 340m world on the small-
        // world default reads 0.72 − 340×0.004 ≈ 0 at the peaks and renders as
        // snow everywhere (found on the patch demo). Rule of thumb: pick it so the
        // highest ground lands near the temperature you want up there —
        // 0.5 / amplitude gives temperate valleys and cold summits.
        biomeLapseRate: 0,
        // Climate and volcanic plate size, LIVE like the two above. For moisture
        // and plate size, -1 = the plugin's own default (0.45 / 0.09), because 0
        // is a real value for both (the dead row, and no plates at all).
        // Temperature has no auto value: every number is a temperature.
        // 22.5 °C: 0 is 0 °C, a unit is 50 °C (biome-chart's chartTemperature).
        biomeTemperature: 0.45,
        biomeMoisture: -1,
        biomeVolcanicScale: -1,
        // The year: where in it, and how far it swings the temperature axis.
        biomeSeason: 0.25,
        biomeSeasonality: 0,
        // 0..1: normals see a tent-filtered height (positions stay crisp) — cliff
        // faces shade smoothly instead of zigzag-banding. 0 restores pre-0.7 look.
        normalSmoothing: 0.6,
        seed: 12345,
        surfaceType: 'cylinder',
        majorRadius: 100,
        minorRadius: 40,
        radius: 200,
        cylinderHeight: 200,
        tileSize: 10,
        // 0 = auto: resolved from the device quality tier (see b3d-quality). Set an
        // explicit value to override. hiResSubdivisions/poolSize are read once at pool
        // creation; fillBudget each frame.
        hiResSubdivisions: 0,
        lodLevels: 5,
        // Priority-pool streaming (quadtree LOD). `poolSize` tiles are shared across
        // the whole view and filled/stolen by priority; `fillBudget` caps how many are
        // (re)built per frame so movement never hitches. `splitFactor` sets the LOD
        // falloff (subdivide when nearer than splitFactor·tileSize); `reach` is the
        // terrain radius (0 = auto from the coarsest tile).
        poolSize: 0,
        fillBudget: 0,
        splitFactor: 2,
        reach: 0,
        /*
        SCALE IS A WAVELENGTH IN DISGUISE. These are 1/metres, so the useful range
        is squashed against zero — Tonio landed on 0.015 by dragging a slider whose
        minimum was 0.005, i.e. the good values live in the bottom 5% of the
        control. Worse, the old defaults (0.1 / 0.5 = 10m and 2m features) with a
        large gross amplitude give smooth, rounded, evenly-sized lumps: homogenous
        pudding. What reads as landscape is BIG gross features carrying SMALL gross
        amplitude, with the detail layer doing most of the vertical work.
        */
        grossScale: 0.015,
        detailScale: 0.09,
        horizScale: 1,
        grossAmplitude: 8,
        detailAmplitude: 3,
        // Flat vertical offset of the whole heightfield (metres). Default 0 = heightfield sits on 0.
        baseHeight: 0,
        // Auto-centre the heightfield on 0 (offset by -grossAmplitude/2), so it straddles 0 whatever
        // the amplitude — the robust way to keep a water plane at 0 reading as a sea while you tune
        // v-size. Composes with `baseHeight`.
        center: false,
        // Debug: tint each tile a distinct colour to reveal the tile/LOD layout.
        debugColor: false,
        // 0 = auto: ms of tile building allowed per frame, from the device tier. THE cap that
        // bounds the worst frame; `fillBudget` (a tile COUNT) is only a churn backstop.
        tileBuildMs: 0,
        // Debug: time tile building and report it on `debugState`. Off = zero cost (no
        // clock reads at all). See `debugState` for what the numbers mean.
        profile: false,
        originResetThreshold: 500,
        maxTravelDistance: 5000,
        wireframe: false,
        // Characters stand on it and walk up its slopes (`checkCollisions` on the
        // tiles, which is what a biped's ground probe and moveWithCollisions see).
        solid: 'on',
    };
    owner = null;
    grossFilter = new PiecewiseLinearFilter();
    /**
     * LOCAL volcanism field — `(x, z) => 0..1`, sampled per tile vertex in
     * origin-stable world coordinates and carried to the biome shader in the
     * colour buffer's (visually inert) alpha channel. Where it's > 0 the biome
     * plugin runs its volcanism ladder at that LOCAL intensity, independent of
     * the global `volcanism` dial — "THIS island is volcanic". A radial ramp
     * gives a caldera gradient: pools at the centre, glowing seams around
     * them, cold voronoi at the fringe. Compose seeded noise or authored
     * shapes exactly like slope-profile weight fields. Set it, then
     * `regenerate()`.
     */
    provinceField = null;
    /**
     * Authored landform override — `(x, z, h) => h'`, applied AFTER the
     * profiles/amplitude pipeline in origin-stable coordinates. Where it
     * leaves `h` untouched the noise terrain shows through; where it doesn't,
     * the authored shape wins — a volcano cone, an impact crater, a building
     * pad. Pair with [[landform]]'s factories, which return a landform and its
     * matching `provinceField` together. Set it, then `regenerate()` — which
     * is also how a runtime EXPLOSION stamps a glowing crater: compose the new
     * crater in, regenerate.
     */
    landform = null;
    /*
    WHERE THE LANDFORM IS ACTIVE (a volcano's vent): one `<tosi-b3d-effect>`
    per vent, on the ground, added to the scene beside the terrain. Set it with
    the landform and province (a factory returns all three: `v.vents`). Kept
    in step: a vent that stays the same keeps its effect, one that goes is
    removed. No regenerate needed.
    */
    _vents = [];
    _ventFx = new Map();
    get vents() {
        return this._vents;
    }
    set vents(v) {
        this._vents = v ?? [];
        this._syncVents();
    }
    _syncVents() {
        const owner = this.owner;
        if (owner == null)
            return;
        const want = new Map(this._vents.map((v) => [
            `${v.preset}|${v.x}|${v.z}|${v.scale}|${v.activity}`,
            v,
        ]));
        for (const [key, fx] of this._ventFx)
            if (!want.has(key)) {
                fx.remove();
                this._ventFx.delete(key);
            }
        for (const [key, v] of want) {
            if (this._ventFx.has(key))
                continue;
            const fx = b3dEffect({
                preset: v.preset,
                x: v.x,
                z: v.z,
                scale: v.scale,
                activity: v.activity,
                ground: 'on',
            });
            owner.append(fx);
            this._ventFx.set(key, fx);
        }
    }
    /**
     * Volumetric patch mask — `(x, z) => true` where the terrain SURFACE is cut
     * away (a bore mouth, a cavern opening). Queried per tile fill in
     * origin-stable world coordinates, at that tile's own LOD: pooled tiles have
     * no stable identity and the same ground is different cells at different
     * levels, so a stored cell list would be wrong the moment anything streamed.
     *
     * Pair it with a [[patch-field]] density carving the same volume — the mask
     * opens the roof, the patch supplies the walls beneath it.
     */
    /** `(x,z) => boolean` — cut the surface away over a footprint. Kept as the
     * generic hook a cavity province will use; the `b3d-patch` element that
     * introduced it is gone (see TUNNEL-DESIGN.md). */
    patchMask = null;
    /**
     * Footprints of the volumetric patches cut into this terrain, in LOGICAL
     * world coordinates (origin-stable — they're rebased into render space each
     * frame, so a floating-origin reset can't move a tunnel).
     *
     * Each forces its ground to `level` or finer while it's near enough to be
     * worth resolving, and is otherwise ignored — the ground simply seals over
     * it. Patches never OWN tiles: they ride the same per-frame `desiredCells`
     * diff the pool does, so a bore can't outlive the ground it's cut into.
     */
    patches = [];
    detailFilter = new PiecewiseLinearFilter();
    noise;
    noiseSeed = NaN; // last seed the noise was built with (for re-seeding)
    sampler;
    /** Non-null only while `profile` is on — its absence is what makes profiling free. */
    _prof = null;
    /** Padded height grid reused by every tile build — sized once, never reallocated (the
     * streamer builds tiles every frame; allocating here would feed the GC forever). */
    _fieldScratch = null;
    /**
     * Build a height function with EVERY constant hoisted into a plain local.
     *
     * `heightAt` used to read nine reactive component attributes per call (`surfaceType`,
     * `radius`, `cylinderHeight`, `horizScale`, `grossScale`, `detailScale`, both
     * amplitudes) and call two helpers that compare strings — inside the innermost loop of
     * the whole library. At 729 samples per tile and up to 24 tiles a frame that's ~157,000
     * reactive attribute reads in a saturated frame, all of them re-fetching values that
     * cannot change during a build.
     *
     * They're constant for the tile, so read them ONCE. The returned closure touches nothing
     * but numbers and three object refs — which is also what makes it portable to a worker
     * or a wasm kernel later (see PERF-DESIGN.md): it closes over plain data, not over a DOM
     * component.
     *
     * Rebuilt per tile build (24×/frame at worst — nothing), so a slider change or an origin
     * shift is always picked up.
     */
    /**
     * The terrain's own height sampler, in LOGICAL world coordinates
     * (origin-stable — pass the same coordinates a patch is authored in and a
     * floating-origin reset can't move the answer).
     *
     * This is the function a volumetric patch must build its base density from:
     * it is the hooked, landform-composed height the TILES are built from, so a
     * bore's mouth lands on the ground that's actually there rather than on raw
     * noise. Cheap to hold onto for a burst of samples; rebuild it (call again)
     * after changing attributes or profiles.
     */
    /**
     * The floating-origin offset: LOGICAL world = render position + this. What a
     * consumer of {@link heightSampler} (which speaks logical coordinates) needs
     * to place things in the scene it renders into.
     */
    get originOffset() {
        return { x: this.originOffsetX, z: this.originOffsetZ };
    }
    /**
     * How this terrain's sheet is laid on its planet, or null when it is not
     * on one (`surfaceType` other than `'sphere'`). See [[sphere-map]].
     */
    get sphereFrame() {
        const attrs = this;
        if (attrs.surfaceType !== 'sphere')
            return null;
        return { radius: attrs.radius, worldU: this.worldU, worldV: this.worldV };
    }
    /** The `<tosi-b3d-planet>` that `planet` names, or null. */
    planetSource() {
        const sel = String(this.planet ?? '').trim();
        if (sel === '' || this.owner == null)
            return null;
        let el;
        try {
            el =
                this.owner.querySelector(sel) ??
                    document.querySelector(sel);
        }
        catch {
            return null;
        }
        return el != null && typeof el.relativeHeightAt === 'function' ? el : null;
    }
    /** The planet shape the ground was last built from. */
    _planetBuilt = '';
    /*
    REBUILD WHEN THE PLANET CHANGES. Its shape is not one of our attributes, so
    the generation key cannot see it; the planet's `shapeKey` can.
    */
    _followPlanet() {
        if (this.surfaceType !== 'sphere')
            return;
        const p = this.planetSource();
        const key = p != null ? p.shapeKey : '';
        if (key === this._planetBuilt)
            return;
        this._planetBuilt = key;
        this.regenerate();
    }
    /**
     * Latitude and longitude (degrees) of a spot on the ground; null off a
     * sphere. `x`, `z` are the terrain's own unshifting coordinates: a scene
     * position plus `originOffset`. +x is east and +z is north.
     */
    latLonAt(x, z) {
        const frame = this.sphereFrame;
        return frame == null ? null : groundToLatLon(x, z, frame);
    }
    /** Where on the ground a latitude and longitude is; null off a sphere. */
    groundAt(lat, lon) {
        const frame = this.sphereFrame;
        return frame == null ? null : latLonToGround(lat, lon, frame);
    }
    /**
     * THIS WORLD AS A GLOBE: its height in any direction from the centre, from
     * the very function the ground is built with (the same noise, profiles and
     * landforms), so a planet drawn from it is the planet you are standing on.
     * Hand it to `<tosi-b3d-planet>`'s `surface`. Null off a sphere.
     *
     * Taken when called: ask again after the terrain's shape changes
     * (`generationKey`).
     */
    planetSurface() {
        const frame = this.sphereFrame;
        if (frame == null)
            return null;
        const height = this.heightSampler();
        return {
            radius: frame.radius,
            seaLevel: Number(this.biomePlugin?.params?.seaLevel) || 0,
            // The ground's own climate settings, live: a globe that shades with
            // the biome shader copies them, in its own units, every frame.
            climate: this.biomePlugin?.params,
            palettes: this.biomePlugin != null
                ? () => ({
                    palette: this.biomePlugin.palette,
                    paletteB: this.biomePlugin.paletteB,
                })
                : undefined,
            heightAt: (d) => {
                const g = directionToGround(d, frame);
                return height(g.x, g.z);
            },
        };
    }
    heightSampler() {
        const fn = this.makeHeightFn();
        const offX = this.originOffsetX;
        const offZ = this.originOffsetZ;
        // makeHeightFn takes RENDER coordinates and adds the offset internally,
        // so undo that here: callers think in logical world space.
        return (x, z) => fn(x - offX, z - offZ);
    }
    /**
     * Changes whenever the terrain's SHAPE does — any rebuild, including a
     * `regenerate()` after changing only `landform`, `provinceField` or the
     * profiles. Compare it to know when anything you derived from
     * {@link heightSampler} has gone stale; the cloud deck's orographic field
     * does exactly this.
     *
     * A COUNTER, not the attribute key. The key is built from attributes, so a
     * property-only change (switching a volcano off) left it identical and the
     * deck kept its cloud over the mountain that was gone (0.8.3 gate, B2).
     */
    get generationKey() {
        return `${this._genKey}#${this._shapeGen}`;
    }
    makeHeightFn() {
        const attrs = this;
        const sampler = this.sampler;
        const noise = this.noise;
        const grossFilter = this.grossFilter;
        const detailFilter = this.detailFilter;
        const surfaceType = attrs.surfaceType;
        const radius = attrs.radius;
        const circumU = surfaceType === 'torus'
            ? 2 * Math.PI * attrs.majorRadius
            : 2 * Math.PI * radius;
        const circumV = surfaceType === 'sphere'
            ? Math.PI * radius
            : surfaceType === 'torus'
                ? 2 * Math.PI * attrs.minorRadius
                : attrs.cylinderHeight;
        const worldU = this.worldU;
        const worldV = this.worldV;
        const offX = this.originOffsetX;
        const offZ = this.originOffsetZ;
        const hs = attrs.horizScale || 1;
        const gScale = attrs.grossScale / hs;
        const dScale = attrs.detailScale / hs;
        const grossAmp = attrs.grossAmplitude;
        const detailAmp = attrs.detailAmplitude;
        // A flat vertical shift of the whole heightfield. The noise maps to 0..(grossAmp+detailAmp),
        // so a negative offset lets a flat water plane at 0 read as a sea flooding the valleys (see
        // the water demo). `center` auto-offsets by -grossAmp/2 so the field straddles 0 REGARDLESS of
        // the amplitude — the robust way to keep a sea at 0 while you tune v-size. Hoisted with the
        // rest so it costs nothing per sample.
        const baseHeight = attrs.baseHeight + (attrs.center ? -grossAmp / 2 : 0);
        // Position-aware profiles (slope-profile.ts): a filter with `evaluateAt`
        // localizes across the terrain — mesas HERE, rolling hills THERE (the
        // Dover→Brighton blend). Coordinates are ORIGIN-STABLE (wx + offX), so a
        // floating-origin reset can't teleport a region boundary. Hoisted checks:
        // this closure is the per-vertex hot path.
        const grossAt = grossFilter.evaluateAt?.bind(grossFilter);
        const detailAt = detailFilter.evaluateAt?.bind(detailFilter);
        const landform = this.landform;
        /*
        The noise is read on the surface and repeats with the circumference; the
        profile fields and landforms read flat metres and do not. Round the back
        of the world (the meridian opposite the terrain's origin) they are mixed
        with their copy one turn away, so the ground joins there (board #3318,
        a 116 m step on a cratered moon). Away from that band nothing changes.
    
        A SPHERE only. A cylinder is used as a big flat world with things placed
        in metres, and there a volcano at x = 5000 on a 6 km circumference would
        wrap to another place and vanish.
        */
        const seamBand = surfaceType === 'sphere' ? circumU * 0.05 : 0;
        /*
        THE PLANET'S SHAPE, when `planet` names one (#3344): the globe's height
        in this spot's direction, as a fraction of its radius, times ours. It
        stands in for the gross layer (and `center`, which only exists to put
        that layer's middle at 0: the planet's sea is already at 0).
        */
        const planet = surfaceType === 'sphere' ? this.planetSource() : null;
        const frame = planet != null ? this.sphereFrame : null;
        const fromPlanet = (ax, az) => {
            if (planet == null || frame == null)
                return null;
            const rel = planet.relativeHeightAt(groundToDirection(ax, az, frame));
            return rel == null ? null : rel * radius;
        };
        const layered = (ax, az, g, d) => {
            const big = fromPlanet(ax, az);
            const h = (big != null
                ? big + attrs.baseHeight
                : (grossAt ? grossAt(g, ax, az) : grossFilter.evaluate(g)) *
                    grossAmp +
                    baseHeight) +
                (detailAt ? detailAt(d, ax, az) : detailFilter.evaluate(d)) * detailAmp;
            // Authored landforms (landform.ts) override the noise LOCALLY — the
            // hook sees origin-stable coords and the noise height, and normals
            // difference the hooked field, so lighting follows the landform free.
            return landform ? landform(ax, az, h) : h;
        };
        return (wx, wz) => {
            const ax = wx + offX;
            const az = wz + offZ;
            const u = worldU + ax / circumU;
            const v = worldV + az / circumV;
            const p = sampler.sample(u, v);
            const gross = noise.fractal(p.x * gScale, p.y * gScale, p.z * gScale, 4);
            const detail = noise.fractal(p.x * dScale, p.y * dScale, p.z * dScale, 3);
            const g = gross * 0.5 + 0.5;
            const d = detail * 0.5 + 0.5;
            if (seamBand === 0 || (!grossAt && !detailAt && !landform))
                return layered(ax, az, g, d);
            // (The planet's part is read by direction, so it joins round the back
            // by itself; blending it with its copy a turn away changes nothing.)
            const s = seamWeight(ax, circumU, seamBand);
            const here = layered(s.x, az, g, d);
            return s.mix === 0
                ? here
                : here + (layered(s.other, az, g, d) - here) * s.mix;
        };
    }
    /** Metres the hole's rim folds down into a patch opening (see the collar
     * note in `terrain-grid.tileIndexPlan`). */
    rimCollar = 12;
    _rimScratch;
    pool = [];
    _resolvedSubs = 0; // hiResSubdivisions after auto-resolution (pool is sized to it)
    tileTemplate = null;
    /** The tiles' material. Read it to MATCH a patch's walls to the ground
     * they're cut into; mutating it changes every tile. */
    material;
    registered = false;
    // Reusable scratch for the per-frame streamer — cleared and refilled each frame
    // rather than reallocated, so streaming produces (almost) no garbage. `_desired`
    // and its cell objects are owned by `desiredCellsInto`; the rest are the diff.
    _desired = [];
    _desiredByKey = new Map();
    _covered = new Set();
    _free = [];
    _placed = [];
    _blanks = [];
    /** Placed, still-wanted tiles whose geometry is out of date (see `stale`). */
    _stale = [];
    // Previous camera XZ (render space) — for the travel-direction interest term.
    lastCamX = NaN;
    lastCamZ = NaN;
    // Low-passed interest direction (facing + travel), so fast turns don't churn.
    interestX = 0;
    interestZ = 0;
    // Conceptual position on the surface (u,v in [0,1))
    /**
     * Where this terrain sits in the sampler's (u, v) domain.
     *
     * ⚠️ `worldV = 0` puts the world ON A MIRROR PLANE. `CylinderSampler`
     * deliberately reflects v (`if (vr > 0.5) vr = 1 - vr`, "symmetric
     * hemispheres"), so v and −v sample the SAME point: the terrain either side
     * of z = 0 is a mirror image, with a seam running away to the horizon.
     * Invisible in a small demo sitting at the origin, glaring the moment you
     * fly along it (Tonio spotted it as "the terrain sampling mirror").
     *
     * Default is 0.25 — a quarter turn away from both mirror planes (v = 0 and
     * v = 0.5), which is the furthest you can get from either.
     *
     * STORED AS `lat` / `lon` (#103). These were plain properties, so markup and
     * a schema-driven editor could not set them, and a person thinks of a place
     * as a latitude and longitude, not fractions of a turn. They are views onto
     * those two attributes now: `worldV = (lat + 90) / 180` and
     * `worldU = lon / 360` (see sphere-map's mirror note for why +90). The
     * defaults are the same place as before: lat -45, lon 0.
     */
    get worldU() {
        const u = this.lon / 360;
        return u - Math.floor(u);
    }
    set worldU(u) {
        const w = u - Math.floor(u);
        this.lon = w > 0.5 ? w * 360 - 360 : w * 360;
    }
    get worldV() {
        return (this.lat + 90) / 180;
    }
    set worldV(v) {
        ;
        this.lat = v * 180 - 90;
    }
    // Accumulated render-space offset from origin resets
    originOffsetX = 0;
    originOffsetZ = 0;
    _beforeRender = null;
    sceneReady(owner, scene) {
        // Vents set before the scene was up are placed now (a task later, once
        // this terrain has finished building).
        setTimeout(() => this._syncVents(), 0);
        this.owner = owner;
        const attrs = this;
        this.noise = new PerlinNoise(attrs.seed);
        this.noiseSeed = attrs.seed;
        this.sampler = this.createSampler();
        this.material = this.createMaterial();
        if (attrs.profile)
            this._prof = emptyTileProfile();
        this._joinDebugPanel(owner);
        this.createPool();
        this._beforeRender = () => {
            this._followPlanet();
            this.update();
        };
        scene.registerBeforeRender(this._beforeRender);
        /*
        FILL IT NOW. This is the bug #66 actually reported.
    
        Setup builds a tile POOL — meshes with no vertices and `isVisible: false` —
        and something has to fill it. Nothing did, so a terrain with its attributes
        set drew a skybox and nothing else until a consumer called `regenerate()`.
    
        My first version of this fix only regenerated on CHANGE and took a baseline
        key here, which suppressed exactly the case that needed fixing: at setup
        nothing has changed yet. It passed its tests and drew an empty world, which
        the demo showed and the tests could not.
        */
        // `regenerate()` takes the baseline key itself, so the first render() does
        // not immediately rebuild a terrain that was just built.
        this.regenerate();
    }
    /** Turn profiling on/off at runtime (the `profile` attribute sets the initial state).
     * Handy from the console: `$0.setProfiling(true)` … fly … `$0.debugState`. */
    setProfiling(on) {
        this._prof = on ? this._prof ?? emptyTileProfile() : null;
    }
    /** Is tile profiling on? (Drives the Perf Stats panel's button label.) */
    get profiling() {
        return this._prof != null;
    }
    _debugOff = null;
    _originDbgOff = null;
    // Join the scene's Perf Stats panel — the ONLY debug readout that exists inside a
    // headset, and the headset is exactly where these numbers matter most (least CPU
    // headroom, and a dropped frame there is nausea rather than jank). Without this you'd
    // have to read `debugState` from a console you can't open while wearing a Quest.
    _joinDebugPanel(owner) {
        this._debugOff = owner.addDebugSource({
            name: 'terrain tiles',
            lines: () => {
                const d = this.debugState;
                if (d == null)
                    return ['profiling off'];
                const n = (v, p = 2) => v.toFixed(p);
                return [
                    // The number that decides everything — one saturated frame is the hitch you
                    // feel. `capped` = it hit fillBudget, so the cap set the ceiling, not the work.
                    `worst ${n(d.worstFrameMs, 1)}ms · ${d.worstFrameTiles} tiles${d.worstFrameSaturated ? ' (capped)' : ''}`,
                    `tile ${n(d.msPerTile)}ms = field ${n(d.fieldMsPerTile)} + gpu ${n(d.uploadMsPerTile)}`,
                    // movable = the ceiling on what a worker or wasm could EVER take; the GPU
                    // upload cannot move off the main thread at all.
                    `movable ${(d.movableShare * 100).toFixed(0)}% · ${n(d.nsPerSample, 0)}ns/sample · ${d.tiles} tiles`,
                ];
            },
            actions: [
                {
                    label: () => (this.profiling ? 'Profiling ON' : 'Profile tiles'),
                    handleClick: () => this.setProfiling(!this.profiling),
                },
                { label: 'Reset', handleClick: () => this.resetProfile() },
            ],
        });
        // Floating-origin diagnostics — readable IN a headset (no console there), and
        // armable from the panel so you can turn it on right before flying into the
        // phantom-collision bug. Off until armed. See B3d.logDebug / debugLog.
        this._originDbgOff = owner.addDebugSource({
            name: 'origin',
            lines: () => {
                const log = owner.debugLog;
                const last = [...log].reverse().find((e) => e.tag === 'origin');
                const resets = log.filter((e) => e.kind === 'resetOrigin').length;
                return [
                    `off ${this.originOffsetX.toFixed(0)},${this.originOffsetZ.toFixed(0)} · resets ${resets}`,
                    last
                        ? `last ${String(last.kind)} carrier=${last.carrierIsPiloted === false ? 'NOT-piloted⚠' : 'piloted'}`
                        : 'no events yet',
                ];
            },
            actions: [
                {
                    label: () => owner.debugLog.some((e) => e.tag === 'origin')
                        ? `origin log (${owner.debugLog.length})`
                        : 'Capture origin',
                    handleClick: () => owner.debugCapture('origin'),
                },
            ],
        });
    }
    sceneDispose() {
        for (const fx of this._ventFx.values())
            fx.remove();
        this._ventFx.clear();
        this._debugOff?.();
        this._debugOff = null;
        this._originDbgOff?.();
        this._originDbgOff = null;
        if (this.owner && this._beforeRender) {
            this.owner.scene.unregisterBeforeRender(this._beforeRender);
        }
        for (const tile of this.pool)
            tile.mesh.dispose();
        this.pool = [];
        if (this.material)
            this.material.dispose();
        this.biomePlugin = null;
        this._biomeMemo = freshBiomeMemo();
        this.owner = null;
    }
    createSampler() {
        const attrs = this;
        if (attrs.surfaceType === 'sphere') {
            return new SphereSampler(attrs.radius);
        }
        if (attrs.surfaceType === 'torus') {
            return new TorusSampler(attrs.majorRadius, attrs.minorRadius);
        }
        return new CylinderSampler(attrs.radius, attrs.cylinderHeight);
    }
    createMaterial() {
        const mat = new BABYLON.StandardMaterial('terrain-mat', this.owner.scene);
        mat.diffuseColor = new BABYLON.Color3(0.6, 0.75, 0.45);
        mat.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
        mat.backFaceCulling = false;
        mat.wireframe = this.wireframe;
        // The biome plugin attaches lazily in _syncBiome() — one door, not two.
        return mat;
    }
    /** Live-tunable biome shader parameters (biome="on") — see biome-plugin. */
    biomePlugin = null;
    createPool() {
        const attrs = this;
        // auto (0) → resolve from the device tier; explicit value wins. Cache it: the
        // pool's buffers are sized to this subdivision, so streamTiles must reuse the
        // SAME value (attrs.hiResSubdivisions may still be the 0 sentinel).
        // On a standalone headset, size for the XR tier NOW: this pool is built
        // flat and cannot be resized when the session starts.
        const xr = headsetDevice();
        const subs = resolveBudget(attrs.hiResSubdivisions, 'hiResSubdivisions', { xr });
        this._resolvedSubs = subs;
        this._fieldScratch = new Float64Array(tileFieldScratchSize(subs));
        this.tileTemplate = B3dTerrain.buildTileTemplate(subs);
        const scene = this.owner.scene;
        const tpl = this.tileTemplate;
        const vertCount = tpl.gridCount + tpl.perim.length;
        const count = Math.max(1, resolveBudget(attrs.poolSize, 'poolSize', { xr }));
        for (let i = 0; i < count; i++) {
            const mesh = new BABYLON.Mesh(`terrain-tile-${i}`, scene);
            const vd = new BABYLON.VertexData();
            vd.positions = new Float32Array(vertCount * 3);
            vd.normals = new Float32Array(vertCount * 3);
            vd.colors = new Float32Array(vertCount * 4).fill(1); // white until debug tints
            vd.indices = tpl.allIndices;
            vd.applyToMesh(mesh, true); // updatable
            mesh.material = this.material;
            mesh.receiveShadows = true;
            mesh.isVisible = false;
            mesh.position.y = -10000;
            this.pool.push({ mesh, cell: null });
        }
        // Register every tile once (invisible until assigned) so they receive
        // shadows / join reflection lists; the sun's activeDistance gates which
        // actually cast, so far tiles don't blow up the shadow frustum.
        if (this.owner && !this.registered) {
            this.owner.register({ meshes: this.pool.map((t) => t.mesh) });
            this.registered = true;
        }
    }
    // Build the shared tile topology for a given subdivision count: heightfield
    // grid triangles + a perimeter skirt ring (extra verts at the edge XZ that get
    // dropped straight down at fill time). Corners of the loop are shared.
    static buildTileTemplate(n) {
        const vps = n + 1;
        const gridCount = vps * vps;
        const gi = (ix, iz) => iz * vps + ix;
        // Perimeter grid vertices in a closed clockwise loop.
        const perim = [];
        for (let ix = 0; ix < n; ix++)
            perim.push(gi(ix, 0));
        for (let iz = 0; iz < n; iz++)
            perim.push(gi(n, iz));
        for (let ix = n; ix > 0; ix--)
            perim.push(gi(ix, n));
        for (let iz = n; iz > 0; iz--)
            perim.push(gi(0, iz));
        const gridIndices = [];
        for (let iz = 0; iz < n; iz++) {
            for (let ix = 0; ix < n; ix++) {
                const a = gi(ix, iz);
                const b = gi(ix + 1, iz);
                const c = gi(ix, iz + 1);
                const d = gi(ix + 1, iz + 1);
                gridIndices.push(a, c, b, b, c, d);
            }
        }
        // Skirt: a vertical quad from each perimeter grid edge down to its dropped
        // twin (skirt verts are appended after the grid, one per perimeter vertex).
        const skirtIndices = [];
        const pc = perim.length;
        for (let p = 0; p < pc; p++) {
            const pn = (p + 1) % pc;
            const ga = perim[p];
            const gb = perim[pn];
            const sa = gridCount + p;
            const sb = gridCount + pn;
            skirtIndices.push(ga, sa, gb, gb, sa, sb);
        }
        return {
            gridCount,
            perim,
            gridIndices,
            allIndices: [...gridIndices, ...skirtIndices],
        };
    }
    // --- Update loop: priority-pool streaming (quadtree LOD) ---
    update(budgetOverride) {
        if (this.owner == null)
            return;
        const camera = this.owner.scene.activeCamera;
        if (camera == null)
            return;
        const attrs = this;
        // WORLD position — the active camera is often parented (aircraft chase cam),
        // so `.position` is a constant local offset. globalPosition is the real point.
        const camX = camera.globalPosition.x;
        const camZ = camera.globalPosition.z;
        // Floating origin reset. The shift is a whole coarsest-tile, so the trigger
        // distance must exceed it or the shift rounds to 0 (no-op + starvation).
        const resetDist = Math.max(attrs.originResetThreshold, this.coarsestTileSize());
        if (camX * camX + camZ * camZ > resetDist * resetDist) {
            this.resetOrigin(camX, camZ);
            return;
        }
        // Recenter threshold (sample-space drift, for the game layer to handle).
        const travel = Math.hypot(this.originOffsetX + camX, this.originOffsetZ + camZ);
        if (travel > attrs.maxTravelDistance) {
            this.dispatchEvent(new CustomEvent('recenter-needed', {
                bubbles: true,
                detail: { distance: travel },
            }));
        }
        const cfg = this.buildConfig(camX, camZ, camera);
        this.lastCamX = camX;
        this.lastCamZ = camZ;
        desiredCellsInto(camX, camZ, cfg, this._desired);
        const budget = budgetOverride ??
            resolveBudget(attrs.fillBudget, 'fillBudget', { xr: headsetDevice() });
        // budgetOverride = regenerate(): rebuild everything now, deliberately unbounded.
        const msBudget = budgetOverride != null
            ? 0
            : resolveBudget(attrs.tileBuildMs, 'tileBuildMs', {
                xr: headsetDevice(),
            });
        this.streamTiles(budget, msBudget);
        this.endProfileFrame(budget);
    }
    /** Desired tiles not yet built when the last fill pass ran out of budget.
     * >0 means the ground is still coming in; 1 until the first pass, which
     * has built nothing yet. */
    _fillBacklog = 1;
    /**
     * Is the terrain still streaming in tiles it wants?
     *
     * Published because a frame rate measured while the ground is still building
     * says nothing about the hardware — `<tosi-b3d>`'s `sceneBusy` asks this
     * before letting the ambient watchdog or the device probe judge anything
     * (tosijs-3d#11).
     */
    get busy() {
        return this._fillBacklog > 0;
    }
    /**
     * Is the point `(x, z)` (scene metres) under a tile now? While `busy`, a
     * point that is not is ground still to come (`<tosi-b3d>`'s
     * `groundPending`, which a biped waits on rather than falling).
     */
    covers(x, z) {
        for (const t of this.pool) {
            if (t.cell == null || !t.mesh.isVisible)
                continue;
            const half = t.cell.tileSize / 2;
            const cx = t.mesh.position.x;
            const cz = t.mesh.position.z;
            if (Math.abs(x - cx) <= half && Math.abs(z - cz) <= half)
                return true;
        }
        return false;
    }
    /**
     * `reach`, clamped to something the tab can survive.
     *
     * Finest-level tiles go as `(2·reach / tileSize)²`, and the two are separate
     * controls, so it is their PRODUCT that bites — `reach` 5000 at `tileSize` 10
     * is a million tiles. tosijs-3d-ensemble put a slider on `reach` and reported
     * the obvious consequence: "reach is bizarre and can kill the tab" (#66).
     *
     * They capped it at 400 m as a guess, and said exactly why that is the wrong
     * place for it: **a JSON Schema cannot say "…unless tileSize is small."** The
     * element knows both numbers. So the element clamps, and says so once —
     * rather than every consumer inventing a different guess and still being
     * wrong for some tileSize.
     *
     * A clamp rather than a refusal: a terrain that draws a smaller world is
     * recoverable and visibly odd, where one that refuses to draw looks broken
     * and reads as a different bug entirely.
     */
    /**
     * How far the ground is drawn from the viewer, in metres. Whatever hides
     * the world's edge (fog, or the fade an airless sky uses) should finish
     * here.
     */
    /**
     * The spacing of the drawn mesh's vertices on the finest tiles, in metres.
     * Between two of them the ground you see is a straight edge, whatever the
     * surface does: anything seated on the ground wants this (the decorator).
     */
    get meshCell() {
        const attrs = this;
        return ((attrs.tileSize * (attrs.horizScale || 1)) /
            Math.max(1, this._resolvedSubs || attrs.hiResSubdivisions || 16));
    }
    get drawnReach() {
        const attrs = this;
        return this._budgetedReach(attrs.tileSize * (attrs.horizScale || 1));
    }
    _budgetedReach(baseTileSize) {
        const attrs = this;
        const asked = attrs.reach > 0
            ? attrs.reach
            : this.coarsestTileSize() * (attrs.splitFactor + 1.5);
        const tile = baseTileSize > 0 ? baseTileSize : 1;
        const { reach: capped, across, clamped } = budgetedReach(asked, tile);
        if (!clamped)
            return asked;
        if (!this._warnedReach) {
            this._warnedReach = true;
            console.warn(`b3d-terrain: reach ${Math.round(asked)} at tileSize ${tile} wants ` +
                `${Math.round(across * across).toLocaleString()} finest tiles — ` +
                `clamped to reach ${Math.round(capped)} (${MAX_TILES_ACROSS}² tiles). ` +
                `Raise tileSize to reach further.`);
        }
        return capped;
    }
    _warnedReach = false;
    coarsestTileSize() {
        const attrs = this;
        const hs = attrs.horizScale || 1;
        return attrs.tileSize * hs * Math.pow(2, Math.max(0, attrs.lodLevels - 1));
    }
    /** Build the quadtree config from attributes + a facing/travel interest. */
    buildConfig(camX, camZ, camera) {
        const attrs = this;
        const hs = attrs.horizScale || 1;
        const baseTileSize = attrs.tileSize * hs;
        const reach = this._budgetedReach(baseTileSize);
        // Interest = where you're looking blended with where you're going. Beyond the
        // omni ring, cells that way outrank cells behind, so the pool reaches further
        // ahead. Facing from the camera forward; travel from this frame's motion.
        let tx = camera.getDirection(BABYLON.Axis.Z).x;
        let tz = camera.getDirection(BABYLON.Axis.Z).z;
        if (!Number.isNaN(this.lastCamX)) {
            const mx = camX - this.lastCamX;
            const mz = camZ - this.lastCamZ;
            const ml = Math.hypot(mx, mz);
            if (ml > 1e-3) {
                tx += (mx / ml) * 2; // travel weighted for prefetch
                tz += (mz / ml) * 2;
            }
        }
        // Low-pass the interest so a FAST turn re-prioritises gradually instead of
        // flipping all at once (which the fill budget can't absorb → a hiccup).
        this.interestX += (tx - this.interestX) * 0.1;
        this.interestZ += (tz - this.interestZ) * 0.1;
        const il = Math.hypot(this.interestX, this.interestZ);
        return {
            baseTileSize,
            levels: Math.max(1, attrs.lodLevels),
            splitFactor: attrs.splitFactor,
            maxReach: reach,
            // Omni over the near/mid view (~40% of reach) so turning never reveals a
            // near blank; direction only culls the distant (largely fogged) cells.
            omniRadius: reach * 0.4,
            interest: il > 1e-3
                ? { x: this.interestX / il, z: this.interestZ / il }
                : undefined,
            // A declared footprint forces fine tiles within it (a bore
            // mouth needs resolvable ground to cut a hole in), but only while the
            // surrounding terrain is fine enough to be worth it — `patchResident`
            // seals a distant tunnel rather than paying for invisible detail.
            refine: this.patches.length > 0
                ? this.patches
                    .filter((p) => patchResident((p.minX + p.maxX) / 2, (p.minZ + p.maxZ) / 2, p.level, camX, camZ, {
                    baseTileSize,
                    levels: Math.max(1, attrs.lodLevels),
                    splitFactor: attrs.splitFactor,
                    maxReach: reach,
                    omniRadius: reach * 0.4,
                }))
                    .map((p) => ({
                    minX: p.minX - this.originOffsetX,
                    maxX: p.maxX - this.originOffsetX,
                    minZ: p.minZ - this.originOffsetZ,
                    maxZ: p.maxZ - this.originOffsetZ,
                    level: p.level,
                }))
                : undefined,
        };
    }
    /**
     * Reconcile the pool with the desired cells: keep tiles whose cell is still
     * wanted, free the rest, then fill the highest-priority blanks — reusing free
     * tiles, or STEALING the weakest placed tile a blank outranks — up to `budget`.
     */
    /**
     * Tile-build cost, for deciding what (if anything) is worth moving off the main thread
     * or into wasm. Set `profile` to collect it; `resetProfile()` to zero it.
     *
     * The split is the point. `movableMs` (noise/normals/skirt — plain float arithmetic)
     * is what a worker or wasm could take; `upload` is a GPU handoff and can NEVER leave
     * the main thread, so it's the floor on any threading win. If `movableShare` is small,
     * neither wasm nor a worker will buy you much, however big the sample count looks.
     *
     * `nsPerSample` is the honest per-noise-eval cost (each heightAt = 2 fractal calls × 6
     * octaves = 12 perlin evals, so divide by 12 for per-octave). And note `samples`
     * counts FIVE heightAt per vertex — one for the height, four for the ±e normal
     * gradient — so ~80% of the noise here exists to compute normals, and sampling a
     * padded grid once and central-differencing it would cut that ~4-5× in plain JS,
     * before any new technology.
     *
     * `worstFrameMs` is the number that matters for feel: the hitch is one saturated
     * frame, not the average tile. `worstFrameSaturated` says whether that frame was
     * fillBudget-capped (i.e. the cap, not the work, set the ceiling).
     */
    get debugState() {
        const p = this._prof;
        if (p == null)
            return null;
        const per = (v) => (p.tiles > 0 ? v / p.tiles : 0);
        const cpu = p.field + p.skirt;
        const total = cpu + p.upload;
        return {
            tiles: p.tiles,
            frames: p.frames,
            subdivisions: this._resolvedSubs,
            samplesPerTile: per(p.samples),
            msPerTile: per(total),
            fieldMsPerTile: per(p.field), // noise + normals
            skirtMsPerTile: per(p.skirt),
            uploadMsPerTile: per(p.upload), // GPU — immovable
            movableMsPerTile: per(cpu),
            movableShare: total > 0 ? cpu / total : 0, // the ceiling on any worker/wasm win
            nsPerSample: p.samples > 0 ? (cpu * 1e6) / p.samples : 0,
            worstFrameMs: p.worstFrameMs,
            worstFrameTiles: p.worstFrameTiles,
            worstFrameSaturated: p.worstFrameSaturated,
            // True once the time cap has actually bitten — i.e. the guarantee is doing work, and
            // tiles are arriving over more frames rather than in one hitch.
            timeCapped: p.frameTimeCapped,
        };
    }
    /** Zero the profile counters (e.g. after the first-load burst, to measure steady flight). */
    resetProfile() {
        if (this._prof != null)
            this._prof = emptyTileProfile();
    }
    /** Close the frame's books: fold this frame's build cost into the worst-case, which is
     * the number that actually matters — the hitch you feel is one saturated frame, not the
     * average tile. */
    endProfileFrame(budget) {
        const p = this._prof;
        if (p == null)
            return;
        if (p.frameTiles > 0) {
            p.frames++;
            if (p.frameMs > p.worstFrameMs) {
                p.worstFrameMs = p.frameMs;
                p.worstFrameTiles = p.frameTiles;
                p.worstFrameSaturated = p.frameTiles >= budget;
            }
        }
        p.frameTiles = 0;
        p.frameMs = 0;
    }
    /**
     * Fill blank cells, highest priority first, until we run out of tiles (`budget`) OR out
     * of TIME (`msBudget`) — whichever comes first.
     *
     * The time cap is the one that matters. A tile-count cap bounds the frame only by
     * accident: tile cost swings with subdivisions, octaves, device and JS engine, so the
     * same `fillBudget` is a 3ms frame on a workstation and a 30ms frame on a Quest. Capping
     * TIME bounds the worst frame by construction everywhere, and self-corrects when detail
     * goes up — pricier tiles simply means fewer of them this frame, never a bigger hitch.
     * (tosijs does the same thing for large virtual-list bindings.)
     *
     * Always builds at least ONE tile, or a device slow enough to blow the budget on a single
     * tile would stream nothing, ever.
     */
    streamTiles(budget, msBudget) {
        const subs = this._resolvedSubs;
        // Reuse the scratch collections (cleared, not reallocated). `_desired` was
        // filled in place by desiredCellsInto; its cell objects are transient (tiles
        // copy the fields they keep, below), so reusing them next frame is safe.
        const desired = this._desired;
        const desiredByKey = this._desiredByKey;
        const covered = this._covered;
        const free = this._free;
        const placed = this._placed;
        const blanks = this._blanks;
        const stale = this._stale;
        desiredByKey.clear();
        covered.clear();
        free.length = 0;
        placed.length = 0;
        blanks.length = 0;
        stale.length = 0;
        for (const c of desired)
            desiredByKey.set(cellKeyNum(c.level, c.gx, c.gz), c);
        for (const t of this.pool) {
            if (t.cell) {
                const k = cellKeyNum(t.cell.level, t.cell.gx, t.cell.gz);
                const want = desiredByKey.get(k);
                if (want) {
                    /*
                    A KEY MATCH IS NOT AN IDENTITY MATCH.
          
                    `cellKeyNum` is (level, gx, gz) — it says nothing about SIZE or
                    PLACE, and `tileSize`/`horizScale` change both while leaving the key
                    alone. So a retained tile must ADOPT the desired cell, not just
                    refresh its priority.
          
                    Copying only `priority` (which is what this did) meant the tile kept
                    its old size and old world position, `covered` then suppressed the
                    blank that would have filled the true location, and `generateTileMesh`
                    re-cut from the stale cell — a gapped, wrong-scale world that reported
                    zero backlog. It was unreachable while every generation change went
                    through `clearPool()`; retaining tiles is what exposed it.
          
                    Adopting the whole cell and deriving `stale` from what actually moved
                    means any future grid-shaping attribute is handled here, rather than
                    on a list somebody has to remember to extend.
                    */
                    const c = t.cell;
                    if (c.tileSize !== want.tileSize ||
                        c.cx !== want.cx ||
                        c.cz !== want.cz) {
                        c.tileSize = want.tileSize;
                        c.cx = want.cx;
                        c.cz = want.cz;
                        t.stale = true;
                    }
                    c.priority = want.priority; // refresh (direction/motion changed)
                    covered.add(k);
                    placed.push(t);
                    // Still wanted, still drawn — but its geometry is out of date.
                    if (t.stale)
                        stale.push(t);
                    continue;
                }
                t.cell = null; // no longer desired → free it (hidden until reused)
                // A freed tile is not stale, it is EMPTY. Leaving the flag set leaves a
                // pool-wide "has it settled?" check unable to ever settle.
                t.stale = false;
                t.mesh.isVisible = false;
            }
            free.push(t);
        }
        for (const c of desired)
            if (!covered.has(cellKeyNum(c.level, c.gx, c.gz)))
                blanks.push(c);
        blanks.sort((a, b) => b.priority - a.priority);
        // Weakest placed tiles first, for stealing when the pool is full.
        placed.sort((a, b) => a.cell.priority - b.cell.priority);
        let steal = 0;
        let built = 0;
        let beyond = 0;
        const clock = msBudget > 0 ? PERF_NOW : ZERO;
        const started = clock();
        for (const blank of blanks) {
            if (budget <= 0)
                break;
            // Out of time — the rest wait for the next frame. They're priority-sorted, so what we
            // drop is always the least important thing we could have drawn.
            if (built > 0 && msBudget > 0 && clock() - started >= msBudget) {
                if (this._prof != null)
                    this._prof.frameTimeCapped = true;
                break;
            }
            let tile = free.pop();
            if (!tile) {
                const weak = placed[steal];
                if (weak && weak.cell.priority < blank.priority) {
                    tile = weak;
                    steal++;
                }
            }
            if (!tile) {
                // Nothing reusable and nothing weaker to steal: the pool is full of
                // tiles that outrank the rest, so the rest will not be built at this
                // view. Not a backlog: counted as one, `busy` never cleared on a
                // device whose pool is smaller than the view (every phone and
                // headset), and every load waited out the reveal's time limit.
                beyond = blanks.length - blanks.indexOf(blank);
                break;
            }
            // Reuse the tile's own cell object (copy the fields we keep) instead of
            // spreading a fresh one each fill — blank is a pooled, soon-reused object.
            const dst = tile.cell;
            if (dst == null) {
                tile.cell = {
                    gx: blank.gx,
                    gz: blank.gz,
                    level: blank.level,
                    tileSize: blank.tileSize,
                    cx: blank.cx,
                    cz: blank.cz,
                    priority: blank.priority,
                };
            }
            else {
                dst.gx = blank.gx;
                dst.gz = blank.gz;
                dst.level = blank.level;
                dst.tileSize = blank.tileSize;
                dst.cx = blank.cx;
                dst.cz = blank.cz;
                dst.priority = blank.priority;
            }
            this.generateTileMesh(tile, subs, tile.cell);
            built++;
            budget--;
        }
        /*
        REFRESHING A CHANGED HEIGHTFIELD, under the same budget as filling a blank.
    
        A blank is a hole; a stale tile is old but coherent ground. So blanks go
        first — a hole is worse than a wrong hill — and what is left of the budget
        reworks stale tiles nearest-first. They stay VISIBLE throughout, which is
        the whole point: clearing the pool instead would make a slider drag blink
        the world out and stream it back a handful of tiles per frame.
        */
        stale.sort((a, b) => b.cell.priority - a.cell.priority);
        let refreshed = 0;
        for (const tile of stale) {
            // Already re-cut this frame: the blanks loop steals from `placed`, which
            // includes stale tiles, and a steal rebuilds the tile and clears the
            // flag. Without this it is built TWICE — and stealing only happens when
            // the pool is under pressure, which is exactly when the budget matters.
            if (!tile.stale)
                continue;
            if (budget <= 0)
                break;
            if (built > 0 && msBudget > 0 && clock() - started >= msBudget) {
                if (this._prof != null)
                    this._prof.frameTimeCapped = true;
                break;
            }
            this.generateTileMesh(tile, subs, tile.cell);
            refreshed++;
            built++;
            budget--;
        }
        /*
        What we wanted and didn't get to. `busy` reads this, and a frame rate
        measured while the ground is still arriving is a measurement of the LOADING.
    
        Stale tiles count — the ground on screen is not yet the ground you asked
        for — but the two shortfalls are counted SEPARATELY. A single
        `blanks + stale - built` double-counts a tile that was stolen while stale
        (it appears in both lists and is built once), so the backlog never reached
        zero and `busy` would have been permanently true.
        */
        this._fillBacklog =
            Math.max(0, blanks.length - beyond - (built - refreshed)) +
                Math.max(0, stale.length - refreshed);
    }
    // --- Height sampling ---
    generateTileMesh(tile, subdivisions, cell) {
        const mesh = tile.mesh;
        const tpl = this.tileTemplate;
        const positions = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
        const normals = mesh.getVerticesData(BABYLON.VertexBuffer.NormalKind);
        if (positions == null || normals == null)
            return;
        // Whatever it was built from before, this tile now holds current geometry.
        tile.stale = false;
        // Profiling is OFF by default and costs nothing then: `now()` is a nullary that
        // returns 0 unless `profile` is set. Split at the seams that decide whether this
        // work could ever leave the main thread (see debugState):
        //   FIELD  — noise + analytic normals. Pure numbers in, floats out: movable.
        //   SKIRT  — skirt verts + debug tint. CPU, movable.
        //   UPLOAD — updateVerticesData/refreshBoundingInfo. A GPU upload: NOT movable,
        //            no worker or wasm takes this off the main thread.
        const prof = this._prof;
        const now = prof == null ? ZERO : PERF_NOW;
        const t0 = now();
        const tileSize = cell.tileSize;
        const attrs = this;
        // 1. Heightfield vertices + ANALYTIC normals, via the pure kernel. Normals are the
        //    height-field gradient central-differenced over ±e, and since e IS the vertex
        //    spacing, those samples are just the neighbouring vertices — so the kernel
        //    samples a grid ONE RING wider than the tile and differences it, instead of
        //    re-evaluating the noise five times per vertex (~4.3× fewer evals; identical
        //    output — pinned by the differential test in terrain-grid.test.ts).
        //    Normals stay a function of WORLD position, so same-level neighbouring tiles
        //    still agree exactly on a shared edge vertex → no lighting seam.
        buildTileField(this.makeHeightFn(), cell.cx, cell.cz, subdivisions, tileSize, this._fieldScratch, positions, normals, 
        // Shading-only smoothing of the normals' height field — kills the
        // cliff-face zigzag (sub-cell profile risers alias the ±e differences).
        this.normalSmoothing);
        const tField = now();
        // 2. Skirt vertices: same XZ as their parent perimeter vertex, dropped
        //    straight down; normal copied from the parent (analytic → matches the
        //    neighbour), so the vertical band reads as ground, not a wall.
        // Depth from THIS TILE'S OWN RELIEF, not the world's amplitude. A skirt
        // only has to cover the height a neighbouring coarser tile can differ by
        // at this seam, which is bounded by how much the ground moves across a
        // tile — never by how tall the whole world is.
        //
        // The old `grossAmplitude + detailAmplitude` gave a 340m world 344m
        // skirts: a curtain hanging from every tile edge, straight down through
        // anything below. Fly into a tunnel 150m under the surface and you hit
        // one — it even looks like terrain, because it IS terrain, edge-on
        // (Tonio hit exactly this, and reported it as an unexplained wall).
        let hMin = Infinity;
        let hMax = -Infinity;
        for (let v = 0; v < tpl.gridCount; v++) {
            const h = positions[v * 3 + 1];
            if (h < hMin)
                hMin = h;
            if (h > hMax)
                hMax = h;
        }
        const relief = Number.isFinite(hMax - hMin) ? hMax - hMin : 0;
        // ×3, not ×1.5: the neighbour across a seam may be a COARSER tile, whose
        // relief over the same ground is larger than this tile's — too short a
        // skirt and the seam opens into a visible crack running away to the
        // horizon (which is what ×1.5 gave). Still ~90m rather than the 344m the
        // world-amplitude formula produced, so it no longer hangs into tunnels.
        const skirtDepth = Math.max(relief * 3, tileSize * 0.5) + 2;
        for (let p = 0; p < tpl.perim.length; p++) {
            const parent = tpl.perim[p];
            const s = tpl.gridCount + p;
            positions[s * 3] = positions[parent * 3];
            positions[s * 3 + 1] = positions[parent * 3 + 1] - skirtDepth;
            positions[s * 3 + 2] = positions[parent * 3 + 2];
            normals[s * 3] = normals[parent * 3];
            normals[s * 3 + 1] = normals[parent * 3 + 1];
            normals[s * 3 + 2] = normals[parent * 3 + 2];
        }
        // 3. Debug tint (rgb) + PROVINCE field (alpha). White rgb = no-op tint.
        //    The alpha channel is a free per-vertex data lane: PBR multiplies
        //    albedo by vColor.rgb only, so alpha is invisible to shading — the
        //    biome plugin reads it as a LOCAL volcanism field (inverted: 1 = none,
        //    so untouched buffers mean no province). Sampling is origin-stable
        //    (world + originOffset), so provinces survive floating-origin resets.
        const colors = mesh.getVerticesData(BABYLON.VertexBuffer.ColorKind);
        if (colors) {
            let cr = 1;
            let cg = 1;
            let cb = 1;
            if (attrs.debugColor) {
                const hh = (Math.imul(cell.gx, 374761393) ^
                    Math.imul(cell.gz, 668265263) ^
                    Math.imul(cell.level + 1, 2246822519)) >>>
                    0;
                cr = 0.3 + 0.65 * ((hh & 255) / 255);
                cg = 0.3 + 0.65 * (((hh >>> 8) & 255) / 255);
                cb = 0.3 + 0.65 * (((hh >>> 16) & 255) / 255);
            }
            /*
            SKIP A PROVINCE THAT CANNOT REACH THIS TILE.
      
            A province has a natural boundary but spans many tiles, so the question
            each tile has to ask is rectangle-vs-rectangle — and until `landform.ts`
            started tagging its fields with an `extent`, it could not be asked at all:
            terrain received a bare `(x, z) => number` with its footprint closed over
            and discarded. So every vertex of every tile in the world sampled the
            volcano, including tiles thousands of metres from it.
      
            This is EXACTLY equivalent, not an approximation, and it is worth saying
            why: the loop above has already written alpha `1` everywhere, and `1` is
            "no province" (the lane is inverted so untouched buffers mean none).
            Outside its extent the field returns 0, and `1 - 0` is `1`. Skipping
            writes the same bytes.
      
            Which also means a field that lies about its extent clips itself with no
            error — see `Extent` in landform.ts. An unannotated field declares no
            extent, `touchesExtent` answers `true`, and nothing changes for it.
            */
            const field = this.provinceField;
            for (let v = 0; v < colors.length / 4; v++) {
                colors[v * 4] = cr;
                colors[v * 4 + 1] = cg;
                colors[v * 4 + 2] = cb;
                colors[v * 4 + 3] = 1;
            }
            const half = tileSize / 2;
            const inReach = field != null &&
                touchesExtent(field, cell.cx + this.originOffsetX - half, cell.cz + this.originOffsetZ - half, cell.cx + this.originOffsetX + half, cell.cz + this.originOffsetZ + half);
            if (field && inReach) {
                const offX = this.originOffsetX;
                const offZ = this.originOffsetZ;
                for (let v = 0; v < tpl.gridCount; v++) {
                    const p = field(positions[v * 3] + cell.cx + offX, positions[v * 3 + 2] + cell.cz + offZ);
                    colors[v * 4 + 3] = 1 - (p <= 0 ? 0 : p >= 1 ? 1 : p);
                }
                for (let p = 0; p < tpl.perim.length; p++) {
                    colors[(tpl.gridCount + p) * 4 + 3] = colors[tpl.perim[p] * 4 + 3];
                }
            }
        }
        // Everything above is arithmetic on plain floats; everything below hands buffers to
        // the GPU. That's the line a worker could be drawn along, so it's the line we time.
        const tSkirt = now();
        // Patch holes: a tile the mask cuts draws its OWN index list; every other
        // tile keeps the shared template. The `else if` is the release path — a
        // pooled tile that once had a hole MUST go back to the template when it's
        // reused elsewhere, or it renders a hole in ground that has none (and it
        // would look like a streaming glitch, not a mask bug).
        if (this.patchMask != null || tile.masked) {
            const offX2 = this.originOffsetX;
            const offZ2 = this.originOffsetZ;
            const mask = this.patchMask;
            const rim = this._rimScratch ?? (this._rimScratch = new Uint8Array(tpl.gridCount));
            const plan = tileIndexPlan(tpl, mask == null
                ? null
                : (v) => mask(positions[v * 3] + cell.cx + offX2, positions[v * 3 + 2] + cell.cz + offZ2), rim);
            if (plan != null) {
                // Fold the hole's edge DOWN into it: a collar of terrain, so the
                // ground doesn't stop at a cliff edge with daylight under it. The
                // tunnel below flares up to meet this, and the two overlap instead of
                // meeting exactly — which is the only way a grid-cut hole and an
                // SDF-extracted tube can ever agree on a boundary.
                const drop = Math.max(4, this.rimCollar);
                for (let v = 0; v < tpl.gridCount; v++) {
                    if (rim[v])
                        positions[v * 3 + 1] -= drop;
                }
            }
            if (plan != null) {
                mesh.setIndices(plan, null, true);
                tile.masked = true;
            }
            else if (tile.masked) {
                mesh.setIndices(tpl.allIndices, null, true);
                tile.masked = false;
            }
        }
        if (colors)
            mesh.updateVerticesData(BABYLON.VertexBuffer.ColorKind, colors);
        mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, positions);
        mesh.updateVerticesData(BABYLON.VertexBuffer.NormalKind, normals);
        mesh.refreshBoundingInfo();
        // A biped's ground probe and moveWithCollisions see only these.
        mesh.checkCollisions = !isOff(this.solid);
        // Cells never overlap (quadtree), so no per-level y-offset is needed.
        mesh.position.set(cell.cx, 0, cell.cz);
        mesh.rotationQuaternion = null;
        mesh.isVisible = true;
        if (prof != null) {
            const tEnd = now();
            prof.tiles++;
            prof.field += tField - t0;
            prof.skirt += tSkirt - tField;
            prof.upload += tEnd - tSkirt;
            // Exact, not counted: buildTileField samples the PADDED grid — (subs+3)² — once
            // each. (It used to be 5 per vertex: the height plus 4 for the ±e gradient. That
            // was the redundancy the padded grid removed, and this count must track it or
            // nsPerSample lies by ~4.3×.)
            prof.samples += tileFieldSampleCount(subdivisions);
            prof.frameTiles++;
            prof.frameMs += tEnd - t0;
        }
    }
    // --- Coordinate mapping ---
    renderToU(renderX) {
        const circumU = this.getCircumferenceU();
        const globalX = renderX + this.originOffsetX;
        return this.worldU + globalX / circumU;
    }
    renderToV(renderZ) {
        const circumV = this.getCircumferenceV();
        const globalZ = renderZ + this.originOffsetZ;
        return this.worldV + globalZ / circumV;
    }
    getCircumferenceU() {
        const attrs = this;
        if (attrs.surfaceType === 'sphere') {
            return 2 * Math.PI * attrs.radius;
        }
        if (attrs.surfaceType === 'torus') {
            return 2 * Math.PI * attrs.majorRadius;
        }
        return 2 * Math.PI * attrs.radius; // cylinder
    }
    getCircumferenceV() {
        const attrs = this;
        if (attrs.surfaceType === 'sphere') {
            return Math.PI * attrs.radius;
        }
        if (attrs.surfaceType === 'torus') {
            return 2 * Math.PI * attrs.minorRadius;
        }
        return attrs.cylinderHeight; // cylinder
    }
    // --- Floating origin ---
    resetOrigin(camX, camZ) {
        // Rebase on the COARSEST tile so the shift is a whole number of tiles at every
        // level — each placed cell's grid index stays integer through the shift.
        const coarsest = this.coarsestTileSize();
        const shiftX = Math.round(camX / coarsest) * coarsest;
        const shiftZ = Math.round(camZ / coarsest) * coarsest;
        for (const tile of this.pool) {
            tile.mesh.position.x -= shiftX;
            tile.mesh.position.z -= shiftZ;
            if (tile.cell) {
                tile.cell.cx -= shiftX;
                tile.cell.cz -= shiftZ;
                tile.cell.gx -= shiftX / tile.cell.tileSize;
                tile.cell.gz -= shiftZ / tile.cell.tileSize;
            }
        }
        // We've rebased our own tiles. Now shift everything ELSE that carries a WORLD
        // position by the same amount, so all relative positions are preserved and the
        // move is visually seamless. The owner (B3d) knows the full set: the camera
        // carrier (the piloted entity when one is driven — NOT the chase rig, which
        // re-derives from it each frame; else the camera's parent; else the camera),
        // every registered world root (targets, props, other vehicles), and every
        // addOriginListener listener (projectiles etc. that also hold JS-side coordinates).
        // Shifting the piloted entity is what drops the camera's globalPosition back
        // below the reset threshold, so the reset doesn't re-fire.
        // Log the reset BEFORE shiftOrigin so the pair reads in order: resetOrigin
        // (what the terrain moved) immediately followed by shiftOrigin (what the
        // owner moved to match). A gap between the two shifts is the desync.
        this.owner?.logDebug('origin', {
            kind: 'resetOrigin',
            shiftX,
            shiftZ,
            camX,
            camZ,
            offX: this.originOffsetX,
            offZ: this.originOffsetZ,
        });
        this.owner?.shiftOrigin(shiftX, shiftZ);
        this.originOffsetX += shiftX;
        this.originOffsetZ += shiftZ;
        this.lastCamX = NaN; // travel term is meaningless across the discontinuity
    }
    /*
    Reset the sample origin — call after a visual discontinuity. It clears the
    TRAVEL (the floating-origin offset) and leaves the PLACEMENT alone.
  
    It used to reset `worldU`/`worldV` to the module defaults too. Nothing but
    the author ever writes those, so that reset could only ever throw away an
    authored placement: a terrain placed at (0.6, 0.3) came back from a recenter
    somewhere else (0.7.0 review; board #458). An earlier version had reset v to
    a bare 0, the mirror plane; both bugs came from recenter touching a value that
    was never its to reset.
    */
    recenter() {
        this.originOffsetX = 0;
        this.originOffsetZ = 0;
        this.clearPool();
    }
    clearPool() {
        for (const tile of this.pool) {
            tile.cell = null;
            tile.stale = false;
            tile.mesh.isVisible = false;
        }
    }
    /*
    THE OTHER WAY TO REBUILD: keep the ground on screen and re-cut it under budget.
  
    `clearPool` blanks the world and refills it in one unbounded pass, which is
    right for an explicit `regenerate()` — the caller asked for the new world and
    will wait a frame for it. It is exactly wrong for an attribute that changed
    because a slider moved: tosijs queues one render per rAF, so a drag would pay
    a full pool rebuild EVERY FRAME (~50 ms of noise alone at the high tier,
    ~6.3 ms at the quest tier inside a 13.9 ms VR frame — and "a dropped frame is
    nausea, not jank").
  
    Marking instead of clearing keeps each tile drawing its previous geometry
    until the streamer reaches it, so the frame cost is the ordinary
    `fillBudget`/`tileBuildMs` cap and the world morphs rather than blinking.
    */
    markPoolStale() {
        for (const tile of this.pool)
            if (tile.cell)
                tile.stale = true;
    }
    // Rebuild after a parameter change. A height-only change keeps the same cells
    // (so placed tiles would be kept, unbuilt) — clear the pool so everything is a
    // blank and refill in full this frame (budget = pool size, no per-frame cap).
    /*
    WHAT A CHANGE TO THIS MEANS: rebuild the world.
  
    Only the attributes that actually determine the heightfield or the tile grid.
    A change to `wireframe` or `debugColor` is a material tweak and must not cost
    a regeneration; a change to `seed` or `grossScale` is a different planet.
    */
    _generationKey() {
        const a = this;
        return [
            a.seed,
            a.surfaceType,
            a.lat,
            a.lon,
            a.radius,
            a.majorRadius,
            a.minorRadius,
            a.cylinderHeight,
            a.grossScale,
            a.detailScale,
            a.horizScale,
            a.grossAmplitude,
            a.detailAmplitude,
            a.baseHeight,
            a.center,
            a.tileSize,
            a.lodLevels,
            a.splitFactor,
            a.reach,
            a.hiResSubdivisions,
            a.normalSmoothing,
        ].join('|');
    }
    _genKey = '';
    /** Bumped by every rebuild — what `generationKey` reports. */
    _shapeGen = 0;
    /*
    ORDINARY ATTRIBUTES REGENERATE, like every other element's do.
  
    A configured terrain used to produce a tile pool and fill it only when told:
    120 meshes, `isVisible: false`, no bounds, until someone called
    `regenerate()`. The docs said "set it, then regenerate()" for the exotic hooks
    and it turned out to be true of `grossScale` too — so a terrain with its
    attributes set drew NOTHING, which is a silent failure, and every consumer
    reinvented the same retry (tosijs-3d-ensemble, #66).
  
    THRASHING IS ALREADY HANDLED, so this regenerates inline.
  
    tosijs coalesces renders: `queueRender` sets a per-element `_renderQueued`
    flag and schedules ONE `requestAnimationFrame`, so setting five attributes in
    a task produces a SINGLE `render()`. A first version of this deferred to the
    next `beforeRender` to collapse bursts, which was reimplementing the
    framework's own batching one layer down. (Tonio: "the way render is queued
    naturally handles thrashing of properties.")
  
    Keyed on the generation attributes only, so a `wireframe` toggle stays a
    material tweak rather than a new planet — that part is ours, and is not
    something the batching does for us.
    */
    render() {
        super.render();
        if (this.owner == null)
            return;
        this._syncBiome();
        this._syncMaterial();
        const key = this._generationKey();
        if (key === this._genKey)
            return;
        this._genKey = key;
        // BUDGETED, not unbounded: this fires once per rAF while a slider is
        // dragged. See `markPoolStale` for why that distinction is the whole fix.
        this._rebuild(false);
    }
    /*
    THE BIOME'S DIALS ARE LIVE, not generation attributes.
  
    The plugin re-reads its params every bind, so pushing the sea level and
    lapse rate here is what makes a slider move the snow line — WITHOUT a pool
    re-cut (they are deliberately NOT in the generation key). The old spelling
    — write the attribute, call regenerate() — re-cut the whole pool for a
    value the shader never saw; the 0.8.2 gate caught that dead seam, and its
    re-review added the rest of this class: the OFF toggle must actually
    disable the plugin, the plugin must be derived from the LIVE material
    (a cached reference orphans across a re-parent), the attribute wins over
    direct params writes only when it CHANGES (memo, so a chart's direct
    `params.seaLevel = v` survives a frame), and a lapse back to `0` means
    auto again.
    */
    /*
    ONE memo for every live biome dial, reset in ONE place. It was three fields,
    and sceneDispose reset two of them: after a re-parent the new material got a
    fresh plugin at its defaults while the climate memo still matched, so
    biomeTemperature / biomeMoisture / biomeVolcanicScale never reached it
    (0.8.3 gate, B1). A new dial added here is reset for free.
    */
    _biomeMemo = freshBiomeMemo();
    _syncBiome() {
        const a = this;
        if (this.material == null)
            return;
        if (isOff(a.biome)) {
            if (this.biomePlugin != null && this.biomePlugin.isEnabled) {
                this.biomePlugin.isEnabled = false;
            }
            return;
        }
        // One door: derive from the live material (attachBiomePlugin is
        // idempotent — it returns the existing plugin when one is present).
        this.biomePlugin = attachBiomePlugin(this.material, {});
        if (!this.biomePlugin.isEnabled)
            this.biomePlugin.isEnabled = true;
        const sea = Number.isFinite(a.biomeSeaLevel) ? a.biomeSeaLevel : 0;
        const memo = this._biomeMemo;
        // Where the origin has travelled to: the climate noise is read in world
        // coordinates, so its regions stay put across a floating-origin reset.
        this.biomePlugin.params.worldOffsetX = this.originOffsetX;
        this.biomePlugin.params.worldOffsetZ = this.originOffsetZ;
        // Height dries the land over the LAND's height: from the sea to
        // the highest the ground can reach, not the whole relief (most of which
        // may be under water). Coasts and valleys green, heights dry. Written
        // when that height changes, so a panel setting the param directly is
        // not stomped.
        const relief = Math.abs(Number(a.grossAmplitude) || 0) +
            Math.abs(Number(a.detailAmplitude) || 0);
        const top = (Number(a.baseHeight) || 0) +
            (a.center ? -(Number(a.grossAmplitude) || 0) / 2 : 0) +
            relief;
        // Never below a tenth of the relief, so a world nearly drowned still
        // has a scale to dry over.
        const land = Math.max(top - sea, relief * 0.1);
        if (land !== memo.relief) {
            memo.relief = land;
            this.biomePlugin.params.moistureDryHeight = land;
        }
        if (sea !== memo.sea) {
            memo.sea = sea;
            this.biomePlugin.params.seaLevel = sea;
        }
        const lapse = Number.isFinite(a.biomeLapseRate)
            ? Math.max(0, Math.min(1, a.biomeLapseRate))
            : 0;
        if (lapse !== memo.lapse) {
            memo.lapse = lapse;
            // 0 is the documented AUTO — the plugin's own default, not a zero.
            this.biomePlugin.params.lapseRate = lapse > 0 ? lapse : 0.004;
        }
        // Same memo rule: the attribute wins only when it CHANGES, so a panel
        // writing params directly is not stomped every frame.
        const t = Number(a.biomeTemperature);
        const m = Number(a.biomeMoisture);
        const v = Number(a.biomeVolcanicScale);
        // Each dial writes only when ITS value changes, so a panel writing one
        // param directly is not stomped when a different attribute moves.
        // For moisture and plate size, negative is AUTO: the plugin default is
        // written back, so returning to -1 after a value really returns to auto
        // (as the lapse branch does). Temperature has no auto.
        const p = this.biomePlugin.params;
        /*
        ON A SPHERE the ground's climate is its planet's: the shader reads it at
        the point of the globe each piece of ground is (see `sheetRadius`), so a
        globe built from `planetSurface()` is coloured as the ground is.
        */
        const frame = this.sphereFrame;
        p.sheetRadius = frame?.radius ?? 0;
        p.sheetU = frame?.worldU ?? 0;
        p.sheetV = frame?.worldV ?? 0;
        const sheet = frame?.radius ?? 0;
        if (t !== memo.temperature || sheet !== memo.sheet) {
            memo.sheet = sheet;
            if (sheet > 0 && Number.isFinite(t)) {
                // One dial for a planet's three: the attribute is the world's mean,
                // the equator is warmer and the poles far colder. At the default
                // these are the planet's own defaults (0.85, 0.55, 0.05).
                const base = chartTemperature(t);
                p.equatorTemp = base + 0.13;
                p.temperateTemp = base - 0.17;
                p.poleTemp = base - 0.67;
                // The wobble in the climate bands, sized to the planet.
                p.latWarpScale = 1 / sheet;
            }
        }
        if (t !== memo.temperature) {
            memo.temperature = t;
            // The attribute is on the temperature scale (0 = 0 °C, 1 = 50 °C); the
            // plugin works in chart units. Not clamped: the chart clamps its own
            // lookup, and the ice wants to know how cold it really is.
            p.baseTemperature = Number.isFinite(t)
                ? chartTemperature(t)
                : BIOME_AUTO.baseTemperature;
            // Until 0.9, -1 meant "the default". It is now -50 °C, which is a
            // legitimate setting, so it is honoured, but it is far more likely to
            // be a value carried over, and a frozen world says nothing about why.
            if (t === -1 && !warnedOldTemperature) {
                warnedOldTemperature = true;
                console.warn('tosijs-3d: biomeTemperature is -1, which since 0.9 is -50 °C (0 is 0 °C, a unit is 50 °C). It used to mean "default": for that, use 0.45 or remove it. See Migration.md, 0.8.15 → 0.9.0.');
            }
        }
        if (m !== memo.moisture) {
            memo.moisture = m;
            p.mapMoisture = m >= 0 ? Math.min(1, m) : BIOME_AUTO.mapMoisture;
        }
        if (v !== memo.volcanicScale) {
            memo.volcanicScale = v;
            p.volcanicScale = v >= 0 ? v : BIOME_AUTO.volcanicScale;
        }
        const season = Number(a.biomeSeason);
        const seasonality = Number(a.biomeSeasonality);
        if (season !== memo.season) {
            memo.season = season;
            p.season = Number.isFinite(season) ? season : BIOME_AUTO.season;
        }
        if (seasonality !== memo.seasonality) {
            memo.seasonality = seasonality;
            p.seasonality = Number.isFinite(seasonality)
                ? Math.max(0, seasonality)
                : 0;
        }
    }
    /** Material tweaks that must never cost a regeneration. */
    _syncMaterial() {
        if (this.material)
            this.material.wireframe = this.wireframe;
    }
    regenerate() {
        /*
        Adopt the key we are about to satisfy. Without this, the documented "set
        the attributes, then call regenerate()" paid for TWO full rebuilds: this
        one, and another from the render tosijs had already queued for those same
        attribute writes.
        */
        this._genKey = this._generationKey();
        this._rebuild(true);
    }
    _rebuild(unbounded) {
        this._shapeGen++;
        const attrs = this;
        // Re-seed if the seed changed — terrain is fully determined by (seed, params),
        // so the same seed always reproduces the same world.
        if (attrs.seed !== this.noiseSeed) {
            this.noiseSeed = attrs.seed;
            this.noise = new PerlinNoise(attrs.seed);
        }
        // The surface too: `surfaceType` and the radii are generation attributes,
        // and a sampler built at scene-ready kept the old shape after they moved.
        this.sampler = this.createSampler();
        if (unbounded) {
            this.clearPool();
            this.update(this.pool.length);
        }
        else {
            this.markPoolStale();
            this.update();
        }
    }
}
export const b3dTerrain = B3dTerrain.elementCreator();
//# sourceMappingURL=b3d-terrain.js.map