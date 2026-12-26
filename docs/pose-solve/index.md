# pose solve

**The three ways to pose a skeleton by its joints**, as pure functions on joint
positions, and the note a correction becomes. [[pose-editor]] drags joints with
them; the library browser's Pose panel uses that to show how a clip should look
instead of describing it.

- **reach** moves a joint, and the two bones above it bend to follow (two-bone
  IK, the middle joint bending the way it already bends). `reachChain` does
  the same for a longer chain (a tail, a neck, an eye stalk).
- **bend** swings a middle joint (an elbow, a knee) round the line through the
  joints either side of it, which stay put: what a pole does.
- **turn** turns one bone about its own head toward the pointer; what hangs
  from it comes along.

```javascript
import { reachTurn, bendTurn, turnToward, mirrorName } from 'tosijs-3d/pose-solve'

const r = reachTurn(shoulder, elbow, wrist, goal) // { first, second, mid, end }
const joints = reachChain([base, j1, j2, j3, tip], goal) // where each joint goes
const pole = bendTurn(shoulder, elbow, wrist, pointer) // a world turn about the shoulder
const aim = turnToward(elbow, wrist, pointer) // a world turn about the elbow
mirrorName('forearm.L') // 'forearm.R': the bone a mirrored drag also turns
```

Every turn is in world space; the caller puts it on its bones. A `PoseNote` is
what a person sends: per frame of a clip, each bone's local rotation before and
after, the joints they moved and where to, and the camera they looked through,
so the pose can be rebuilt exactly.

Pure: no Babylon.
