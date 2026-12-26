# geo-source

Where [geo anchors](?geo-anchors.ts) get their fixes: a stream of positions on
the globe, each with how far off it may be.

- **`deviceGeo()`**: the page's own `navigator.geolocation`, asking for the
  best it has. A phone has GPS (a few metres outdoors). A Quest has no GPS
  and finds itself by the Wi-Fi networks it can see, which outdoors is often
  tens of metres or nothing; geo anchors uses such a fix only to say which
  surveys are near (`worstFix`). The browser asks the person first, so start
  it from a press on the flat page, before entering a session.
- **`fauxGeo({ pose })`**: a stand-in for a location service better than
  any a browser has today (one that knows where you are to centimetres and
  which way you face, as a phone's visual positioning does). You tell it where
  the device is and which way it faces (`set`), by hand or from a saved
  place; from then on it reports that, plus how far the device has moved and
  turned by its own tracking. Geo anchors is built against such a service, so
  when a real one exists it is a different source, not a different design.
- **`manualGeo()`**: a source you `push` fixes into, for a demo, a test or a
  fix that arrives some other way.
- **`driftingGps(seed, sigma, seconds)`**: GPS-like error for a simulation,
  seeded: each fix's error is mostly the last one's, so it wanders slowly as
  real GPS does instead of jumping about.

A fix's `time` is when it was measured, in epoch milliseconds, so it can be
matched with where the headset was at that moment. A fix may carry a
`heading` (which way the device faces); then geo anchors knows north at once,
with no walking.

```javascript
import { fauxGeo } from 'tosijs-3d'
const standIn = fauxGeo({ pose: () => headPose() }) // { x, y, z, yaw } in the room
// standing on the doorstep, facing the chimney (bearing 250°):
standIn.set({ lat: 51.5007, lon: -0.1246, heading: 250 })
```
