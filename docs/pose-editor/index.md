# pose editor

**Drag a skinned model's joints on a paused frame**, three ways
([[pose-solve]]): **reach** moves a joint and the bones above it bend to
follow (two, or `chain` of them), **bend** swings a middle joint (an elbow, a knee) round the line
through the joints either side of it, **turn** turns the bone above a joint
toward the pointer, what hangs from it coming along. The skeleton is drawn
over the body: a dot at every joint and at the tip of every last bone, the
same size on screen however far away the model is.

```javascript
import { poseEditor } from 'tosijs-3d/pose-editor'

const editor = poseEditor({ scene, camera, joints, model, size })
editor.drag = 'bend'
scene.onAfterAnimationsObservable.add(() => editor.apply())
```

`joints` are the skin's bone nodes (`skeleton.bones.map(b => b.getTransformNode())`),
`model` the node whose space is the file's (a glTF's `__root__`), `size` the
model's largest extent.

Every change is a local rotation on a bone's node, kept as an OVERRIDE:
`apply()` puts them back after a clip has written its frame, so call it from
`onAfterAnimationsObservable`. `changes()` and `moves()` say what was done in
the file's own terms (node rotations; points in the model's space), which is
what a `PoseNote` carries. `clear()` puts the frame back (`clear(false)`
only forgets: the clip has written another frame), `load()` restores
changes kept earlier, `undo()` takes back the last drag.

**Chain** (`editor.chain`, default 2) is how many bones a reach bends. Two
always works as it always has; a longer chain is shared along the bones
(`reachChain`) and stops where the limb meets the body: at the root bone, or at
a bone with two or more branches hanging from it (a chest with a neck and two
arms, a hand with fingers, a beholder's body with its stalks). `Infinity`
bends everything up to there.

**Mirror** (`editor.mirror = true`) makes every drag on one side the other
side's too: each bone the drag turned whose name has a side (`forearm.L`,
`upperarm_r`, `LeftHand`: `mirrorName`) passes its turn, reflected across the
model's middle (the file's x = 0 plane), to the bone named for the other side.
**`copyAcross()`** copies what is there instead: it does on the other side what a
drag on the selected dot (or the one moved last) does on this one. In reach the
dot is the target: the other side's joint goes to the same place, mirrored, by
bending `chain` bones, which take this side's shape (an elbow points the same
way). In bend it copies the two bones either side of the joint, in turn the one
bone above it. What hangs further out rides along with its own pose, and what is
further in stays. For a whole limb: reach, its last dot, and a chain that takes
it all in. It needs `rest` (each bone's rest rotation).

The dots say what a drag will do. Point at one (or press it) and it turns
yellow, the bones the drag will bend are drawn solid green from joint to joint
(what `copyAcross` copies, too), and what hangs from it keeps its colour; branches that only ride along fade a little and the rest fade to 60%.
The joint last pressed stays selected and carries a move handle, three arrows
along the scene's axes: dragging an arrow moves the joint along that axis only
(dragging the dot moves it in the plane facing you). A click on empty space (or
Escape) lets go of it.

**Minor bones** are the ones a pose seldom needs: a wing's feathers, helper
bones that follow a limb. A file marks them with `"pose": "minor"` in the bone
node's glTF `extras` (`isMinorBone`), and their dots and lines are small and
faint until pointed at, pressed or turned by a drag. Where two dots overlap,
a press takes the major one.

**Followers** go with the bone they hang from, as a wing's feathers sweep back
while its arm folds. A file marks one with `"follow": "fold"` in the same
`extras`: the clip that shows the movement, whose first and last frames say how
far the follower turns for how far its parent does (`followTurn`). Give the
editor the file's `clips`. A follower can still be dragged on its own.

**Rolls**: dragging a joint says where a bone points, not how it turns about
itself. A bone marked `"roll": "fold"` (a wing's arm) takes that from the clip
too (`rollWith`), in reach and turn: point the arm back and the wing lies down
against the body, where it would otherwise stand on edge.

A press on a dot is the editor's and the camera never sees it; a press
anywhere else orbits as before. Mouse and touch; a headset's controllers do
not drag yet.
