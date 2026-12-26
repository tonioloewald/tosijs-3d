# geo-frame

The pure half of [geo anchors](?geo-anchors.ts): where a place on the globe
is in a headset's room, and back. No Babylon, no clock and no DOM, so all of
it is tested headless.

A headset tracks itself to the centimetre and has no idea where north is. A
GPS fix says where you are on the globe to a few metres and nothing about
which way you face. Put the two together while you walk and you get both:
every metre walked is a lever arm for the turn between the room and the
ground.

- **Geodesy.** `toEnu(origin, place)` gives a place as metres east, north and
  up of an origin (WGS84, through earth-centred coordinates, so it holds over
  kilometres); `fromEnu` is the way back.
- **The fit.** `fitFrame(pairs)` takes pairs (where the headset was in its
  room, where a fix put it) and gives the turn and offset between the room and
  the ground, with how sure it is. `keepPair` decides which fixes become pairs:
  one GPS error lasts for many fixes, so a fix only counts once you have moved
  or waited. A location service that also says which way the device faces
  (`headings`) gives the turn at once, from a single fix.
- **Surveys.** A survey is the markers made in one session, in their exact
  relative positions, plus where that set sits on the globe. `surveyInRoom`
  places a stored survey in this session's room from the two fits (metres
  off: each fit is as good as its GPS); `snapSurvey` places it from markers
  put back on their objects (one fixes where, two fix the turn too), and
  `regeoSurvey` folds that placement back into the survey, so it lands
  closer on the next visit.
- **No GPS needed.** A survey made with no fit is placed by the best rough
  fix there was (`roughSurvey`: Wi-Fi's tens of metres, and no turn), or not
  at all (`origin: null`). Putting its markers back finds it all the same;
  the location only says which surveys are nearby.

Conventions: room coordinates are a Babylon room frame's, in metres, `x` to
the right of `z` seen from above, `y` up. A **yaw** is the compass bearing of
the room's +z, in degrees clockwise from north: a room at yaw 90 looks east
down +z. A **sigma** is one standard deviation, in metres (or degrees for a
yaw).

```javascript
import { toEnu, fitFrame } from 'tosijs-3d/geo-frame'
const ref = { lat: 51.5007, lon: -0.1246 }
const fix = toEnu(ref, { lat: 51.5008, lon: -0.1246 }) // { east: 0, north: 11.1, up: 0 }
// walking north-east in a room whose +z is east:
const fit = fitFrame([
  { room: { x: 0, y: 0, z: 0 }, enu: { east: 0, north: 0 }, sigma: 3 },
  { room: { x: 0, y: 0, z: 40 }, enu: { east: 40, north: 0 }, sigma: 3 },
])
// fit.yaw ≈ 90, fit.yawSigma a few degrees
```
