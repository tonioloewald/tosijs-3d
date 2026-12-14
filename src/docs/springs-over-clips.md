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
carries the spring chains, in two forms: `TOSIJS_spring_chains` (our own
settings, exactly) and `VRMC_springBone` (for VRM loaders). Then:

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

At 0.4 the tail was a wet noodle that curled over the cat's back. At 0.85 it
keeps the clip's pose and shows a visible follow-through at the tip, which is
what the cat uses. A cat's ears are stiff (0.95); our shepherd's tail is 0.75
and its ears 0.8 with a little gravity, since its ears were floppy for a
shepherd. Ears in general map onto the same few numbers: rigid ears about
0.95, erect ears an animal can turn keyed by the clips with a stiff spring on
top, floppy ears a soft spring with gravity on a chain of their own.

## Using it

- `bin/glb-springs.ts in.glb out.glb spec.json` writes spring chains into any
  rigged GLB from a short spec: each chain's name, its bones (root first), and
  its stiffness, damping, gravity and radius.
- `readSpringChains(json)` ([spring-vrm](/spring-vrm/)) reads them back from a
  file's JSON, joints by name, so they are found in any loader.
- `springChainsOn(scene, container.transformNodes, chains, { follow: true })`
  ([spring bones](/spring-chain-babylon/)) puts them on a loaded model, and
  `springNodes(scene, nodes, { follow: true })` does it for a chain you name
  yourself.
- The [library browser](/library-browser/) does this for every subject whose
  file has springs.

## Open: marking springs without a tool

Today the springs are written into a file after export. An artist could
instead mark a chain where the rig is made, and any exporter would carry it:

- **A custom property on the chain's first bone**, which glTF exporters write
  as the node's `extras` (for example `spring: { stiffness: 0.85 }`). Invisible
  to every other loader, and no bone is renamed, so clips shared between
  creatures by bone name keep working.
- **A naming convention**, as tosijs-3d already uses for meshes (`_collide`,
  `_noshadow`): simpler still, but renaming bones breaks clips that match
  bones by name.

Either way a loader that does not know the convention gets the plain keyed
animation, and ours adds the springs. We lean toward the custom property; it
is not built yet.
