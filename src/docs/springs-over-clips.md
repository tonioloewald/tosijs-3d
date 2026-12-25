# Springs over clips

<!--{"order": 20, "parent": "notes-and-methods"}-->

Tails, ears, hair, capes and loose clothing look dead when they only ever do
what a clip says. A spring makes them follow through: lag behind a turn,
overshoot when the body stops, settle. This page is about putting springs on
top of animation clips in glTF files, where springs have no native place.

![The cat's walk: the clip alone (left) and the clip with springs on its tail and ears (right)](/notes/mesh-reduction/11-cat-walk-springs.gif)

## The problem: glTF has no springs

A glTF file can carry a skeleton, skinning and keyed animation, and that is
all every loader agrees on. Springs need code running every frame. There is
an extension, `VRMC_springBone`, that VRM loaders (three-vrm, UniVRM, Godot's
VRM importer) read, but a generic glTF viewer or engine ignores it. So any
spring needs a helper at runtime, and a file has to make sense without one.

## Our approach: the clip stays, the spring follows it

The clips go on keying the tail and ears as they always did. The file also
carries the spring chains, one of two ways: marked on the bones, as [the
library's](/library/) creatures are ([below](#marking-springs-where-the-rig-is-made)),
or as a record beside the skeleton, `TOSIJS_spring_chains` (our own settings,
exactly), which `bin/glb-springs.ts` and `riggedBodyGlb` write together with
`VRMC_springBone`, for VRM loaders. Then:

- **A loader that knows nothing about springs** plays the clips: the tail does
  exactly what the animator keyed. Nothing breaks and nothing is missing.
- **tosijs-3d** reads the chains and runs them in *follow* mode: each frame,
  after the clip has posed the bones, the spring takes that pose as its target
  and pulls toward it. The tail still lifts and lashes where the clip says,
  and lags, overshoots and settles on top. A bone the clip does not key aims at
  its rest pose instead, so a spring needs no animation at all if you want it
  to hang free.

The same split serves clothing: a garment can have its own keyed animation
that keeps it clear of the limbs, and a spring on top gives it the freedom to
flutter. Wind would be one more force on the spring (the model already takes
gravity as a vector); it is not built yet.

## Settings, found by measuring

How far each sprung bone swung away from where the clip pointed it, over two
seconds of the cat's walk (an unsprung foreleg, as a check, read 0 every time):

| tail spring | root | middle | tip |
| --- | --- | --- | --- |
| stiffness 0.4, damping 0.5, gravity 2 | 11° | 26° | 53° (up to 121°) |
| stiffness 0.85, damping 0.7, no gravity | 4° | 7° | 17° (up to 37°) |
| stiffness 0.95, damping 0.8, no gravity | 2° | 4° | 9° (up to 18°) |
| stiffness 0.9, damping 0.93, no gravity (cat v1, passed) | 2° | 4° | 7° (up to 24°) |
| stiffness 0.97, damping 0.97, no gravity (cat v2, raised tail) | 2° | 4° | 9° (up to 20°) |

At 0.4 the tail was a wet noodle that curled over the cat's back. At 0.85 the
numbers looked right, but watched in the viewer the tail was far too jiggly:
the tip whipped. Sprung on its first four bones only, stiff and well damped, it
read as "completely stiff for half its length". The whole tail at 0.9, damped
0.93, passed. The rebuilt cat (v2) holds its tail raised, and there 0.95 / 0.95
was a little springy at the tip: more damping barely changed the tip, more
stiffness did, so it springs at 0.97 / 0.97 (the tip's worst lag 25° to 18–20°,
the root unchanged).

But the stiffness was never what made the first half look rigid. Three things
under the spring did:

- **The chain zigzagged.** Its bones ran 65 degrees down, 29 up, 4 down and 43
  up through a tail that is a straight tube: the ring trace that found the tail
  wobbled, and resampling kept the wobble. A first half shaped like a V cannot
  bend like a tail. The chain is now fitted down the tail's middle, keeping only
  surface that faces away from it, so a thigh beside a hanging tail cannot pull
  it off.
- **The tail was a rod.** The model was made with its tail straight out, and
  the clips carried it that way. They now carry it in a curve, as the reference
  draws it: down from the rump, levelling toward the tip. The sway starts at
  the root as well, where a cat swings its tail from.
- **The droop was a hinge.** Put on the first joint alone, 45 degrees made the
  tail leave the rump level and turn a corner (the skin over one big bend folds
  to a point). Shared over the first four bones, it curves out of the back, and
  the skin measured better too: stretched 1.58% of its area over the clips
  against 1.75%.

A spring adds follow-through to a tail that already moves; it cannot make a
stiff one bend. Our shepherd's tail is its first four bones at 0.92 and 0.9.
A cat's ears are stiff (0.97); the shepherd's 0.8
with a little gravity, since its ears are floppy for a shepherd. Ears in
general map onto the same few numbers: rigid ears near 1, erect ears an animal
can turn keyed by the clips with a stiff spring on top, floppy ears a soft
spring with gravity on a chain of their own.

Measuring told us which settings were broken; only watching told us which one
was right, and watching the spring is what sent us looking under it.

## Using it

- `bin/glb-springs.ts in.glb out.glb spec.json` writes spring chains into any
  rigged GLB from a short spec: each chain's name, its bones (root first), and
  its stiffness, damping, gravity and radius.
  (It is in the [repository](https://github.com/tonioloewald/tosijs-3d), not in
  the npm package.)
- `readSpringChains(json)` ([spring-vrm](/spring-vrm/)) reads them back from a
  file's JSON, joints by name, so they are found in any loader.
- `springChainsOn(scene, nodes, chains, { follow: true })`
  ([spring bones](/spring-chain-babylon/)) puts them on a loaded model, and
  `springNodes(scene, nodes, { follow: true })` does it for a chain you name
  yourself.

Babylon hands over a file's JSON as it loads, to `onParsed`:

```javascript
import * as BABYLON from '@babylonjs/core'
import { readSpringChains, springChainsOn } from 'tosijs-3d'

let json = null
const container = await BABYLON.LoadAssetContainerAsync(url, scene, {
  pluginOptions: {
    gltf: { onParsed: (data) => { json = data.json } },
  },
})
container.addAllToScene()
const springs = springChainsOn(
  scene,
  container.transformNodes,
  readSpringChains(json),
  { follow: true }
)
// with the model: springs.forEach((s) => s.dispose())
```

Nothing runs a file's springs unless you do this: the
[library browser](/library-browser/) does, for every subject whose file has
them; `<tosi-b3d-biped>` and `<tosi-b3d-loader>` do not (a biped runs the springs
of its [rig recipe](/rig-tool/)). Copies made with
`instantiateModelsToScene` take springs the same way: pass that copy's nodes.

## Marking springs where the rig is made

No tool is needed: mark a chain with a **custom property on its first bone**,
and glTF exporters write it into the file as that node's `extras`, which
`readSpringChains` reads.

| property | |
| --- | --- |
| `spring` | the stiffness, 0 (hangs free) to 1 (holds the clip's pose); `true` for the default 0.9 |
| `springDamping` | velocity lost per second (default 0.93) |
| `springGravity` | metres per second squared, downward (default 0) |
| `springRadius` | the chain's thickness, for colliders (default 0.02) |
| `springJoints` | how many bones the chain has; otherwise it runs down the bone's first children to the end of the line |

In Blender, add the property on the bone in **Object or Edit mode** (the Bone
tab's Custom Properties) and export with *Include: Custom Properties* on. A
property added in Pose mode belongs to the pose bone and is not exported; we
checked. A loader that does not know the property ignores it and plays the
keyed animation, and no bone is renamed, so clips shared between creatures by
bone name keep working. (A naming convention, as tosijs-3d uses for meshes,
would have renamed bones, so we did not use one.)
