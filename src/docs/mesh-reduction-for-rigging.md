# Mesh reduction for rigging

<!--{"order": 10, "parent": "notes-and-methods"}-->

An AI model generator (we use Meshy) turns a reference sheet into a textured
mesh of about a million triangles. A game wants 3,000 to 10,000, and they
have to bend cleanly when the creature is skinned to a skeleton and animated.
This page follows one creature, a British shorthair cat, through every way we
tried to get from the first to the second, with the same skeleton, the same
skinning and the same nine animation clips each time, so that the mesh was the
only thing that changed.

The short version: **the way a mesh is reduced matters less than we expected.**
Every reduction crushed the inside of a bending joint about as badly as every
other, because that is a property of the skinning, not the triangles. What
topology did change was how much the skin stretched, and there a mesh built
from rings round the bones was a third better than anything else, most of all
at low polygon counts. It also cost far more effort than it returned. In the
end the bigger win was elsewhere: letting springs move tails and ears on top
of the clips (see [Springs over clips](/springs-over-clips/)).

## How we measured

Each candidate mesh was rigged to the same skeleton and skinned the same way
(bone heat, then a pass that gives the belly back to the spine, helper bones
at the shoulders and hips, a blend at the armpits), and the same nine clips
were baked onto it: walk, trot, run, sneak, two idles, an attack, a hit and a
death. A script then sampled every clip at sixteen moments and compared each
triangle with its rest shape:

- **crushed**: its area under half of what it was at rest;
- **stretched**: its area over double;
- **folded**: its normal turned against its neighbours' (a crease or flap).

The figures are the **share of the skin's area** that was crushed, stretched or
folded, over all clips. (We first counted triangles, which flatters a mesh
that puts more of its triangles where joints bend.)

We also looked, every time: posed meshes with their edges drawn, the weights
in colour, and the textured head, because a number cannot tell a crease from
a design choice.

## The candidates

1. **Meshy's own reduction** (its 10k and 3k remeshes, which re-bake the
   texture). Very uneven triangles: about one in seven longer than six times
   its width, long ones across the belly and clumps by the elbows. Skinned,
   the cat's deformation was catastrophic.
2. **A voxel remesh and a bake.** Rebuild the surface as an even, watertight
   quad mesh at the budget (Blender's voxel remesher), relax it onto the
   original, and bake the original's colour and surface detail (as a normal
   map) onto new UVs. It does not care what shape the thing is: ears, wings,
   anything. This became the published cat.
3. **A skeleton-aware cage**, our own: rings of points round each bone, three
   loops at every joint, the legs joined to patches of the torso. Described
   below.
4. **Cutting rings into an existing mesh.** Take a reduced mesh as it is, UVs
   and texture included, and cut it with three planes at every joint, normal
   to the bones and only through that joint's own limb, so the triangles have
   edges to fold along. Much simpler than the cage, and it needs no re-bake.
5. **Weights from the rings.** Split each joint's weight between its two
   bones by position along the joint, across the three loops, instead of
   leaving it to bone heat.

## Results

At about 10,000 triangles, share of the skin's area over all nine clips:

| mesh | crushed | stretched | folded |
| --- | --- | --- | --- |
| Meshy's 10k | 2.28% | 1.59% | 0.55% |
| Meshy's 10k with ring cuts | 2.09% | 1.53% | 0.50% |
| voxel remesh | 2.16% | 1.56% | 0.17% |
| voxel remesh with ring cuts | 2.19% | 1.59% | 0.19% |
| voxel remesh, weights from rings | 2.22 to 2.43% | 1.74 to 2.11% | 0.23 to 0.32% |
| skeleton-aware cage | 2.03% | 1.09% | 0.40% |
| cage, weights from rings | 2.32 to 2.44% | 1.19 to 1.42% | 0.55 to 0.61% |

At about 3,000 triangles:

| mesh | triangles | crushed | stretched | folded |
| --- | --- | --- | --- | --- |
| Meshy's 3k | 3,000 | 2.26% | 1.21% | 0.47% |
| voxel remesh | 3,154 | 2.45% | 1.26% | 0.30% |
| skeleton-aware cage | 2,098 | 2.22% | 0.85% | 0.48% |

What the numbers say:

- **Crushing is a skinning problem.** By area, every mesh is within about 10%
  of the others. The inside of an elbow folding through 90 degrees crushes
  under linear blend skinning (what glTF and nearly every engine use) however
  the surface is cut up.
- **The cage's gain is stretch:** about 30% less than any other mesh at 10k,
  and at 3k it beat the voxel remesh on both crushing (9%) and stretch (a
  third) with a third fewer triangles. Rings put the loops where joints bend,
  which matters most when there are few loops to go round.
- **Its cost is folds**, about twice the voxel remesh's, mostly static: where
  the ear shells meet the head and at the root of the tail.
- **Ring cuts help a poor mesh a little and an even one not at all**, at least
  with bone heat's weights, which blend smoothly whatever the loops are doing.
- **Weights from the rings were worse at every width we tried.** A split by
  distance along the joint is the same all the way round the limb; bone heat
  follows the body's actual shape. Beating bone heat and a standard rig without
  tweaking by hand turned out to be very hard.

![The walk at 0.54 s with edges drawn: the voxel remesh above, the cage below](/notes/mesh-reduction/09-walk-edges-v19-v20.jpg)

## The cage, and what it took

The cage builds the low mesh from the skeleton outward, the way a modeller
box-models a creature. For every bone chain (torso, neck and head as one;
each leg; the tail) it places rings: a ring at every joint and one each side
of it, the rest spaced evenly between. Each ring's points are found by casting
rays outward from the bone's axis onto a smoothed copy of the original and
spacing them evenly round the section, 16 round the torso and 8 round a leg or
the tail. Each leg's top ring is joined to a 2 by 2 patch of the torso's quads,
so the loops round the shoulder and hip come for free; the tail joins the
rump's cap the same way. The 3k level is this cage; the 10k level is the same
cage subdivided once and laid back onto the original, so both share their
loops.

![The first cage: rings round each bone](/notes/mesh-reduction/01-first-cage.jpg)

Each of these was a visible failure first:

- **Where does a leg come free of the body?** The first test, the longest ray
  in a section, calls a flat part like an ear joined everywhere. Testing which
  bone each ring point is nearest calls a cat's hip free, because the haunch
  really is nearest the thigh bone, and the thigh's ring at the hip is then a
  slice across the whole body. What worked: scan from the tip of the limb up,
  and stop at the first ring that grows by more than 1.45 times over the one
  below it, or whose points stop lying nearest the limb's own bones.

  ![Bone ownership alone: the thigh's rings slice through the body](/notes/mesh-reduction/03-hip-slices-body.jpg)

- **The joins tore.** Points settled onto whichever surface was nearest, and
  next to a leg that is often the wrong one. What worked: a ring point stays
  where its ray put it; the bridge between a patch and a leg gets two loops
  of its own; and a point settling onto the surface only accepts surface
  facing the same way as itself (a chest point does not land on the leg beside
  it).

  ![The first joins: torn where legs meet the body](/notes/mesh-reduction/02-junctions-torn.jpg)

- **Rings crossed** at sharp bends (the cat's first tail bone drops straight
  down before the tail turns back). The ring planes are smoothed along the
  chain until a ring of radius r turned by angle a against its neighbour
  satisfies r a < 0.7 of their spacing, and a chain's root bone that points
  more than 50 degrees away from the rest of the chain is dropped.
- **Building the 10k directly tore** at the hind legs, where a 16-point leg
  meets a 4 by 4 patch across a long flank. Subdividing the clean 3k cage and
  laying it on gives a 10k that is clean wherever the 3k is.

  ![The 10k level: the 3k cage subdivided and laid on](/notes/mesh-reduction/04-fine-level-by-subdivision.jpg)

- **Ears.** An 8-point tube round a cat's wide, short ear only comes free
  near the tip, which gives a little horn on a messy bridge. A cat's ears
  barely move: they ride the head, with at most a little spring wobble. So an
  ear became a separate rigid shell, cut from the original where it is
  nearest an ear bone, simplified, pushed slightly into the head at its base,
  and bound wholly to its ear bone. A part that does not bend needs its shape,
  not good topology. (Dogs' ears range from floppy to erect ears they can
  swivel through half a circle; those need other answers.)

  ![Ear tubes: little horns](/notes/mesh-reduction/05-ear-tubes.jpg)
  ![Textured heads: the voxel remesh above, the cage with rigid ear shells below](/notes/mesh-reduction/08-heads-v19-v20b.jpg)

- **A crack where the forelegs meet the chest** turned out to be the shape at
  rest, not the weights (blending them twice as wide changed nothing). Where
  a torso ring passed a leg's root, some rays hit the leg and some the chest,
  so alternate points sat on each: a sawtooth that a swinging leg opened into
  a crack. Two fixes: a torso ray that lands nearest a lower limb bone counts
  as having run into the limb and is filled in from its neighbours, and
  points in a junction settle on a coarser smoothed copy (about 1 cm on the
  cat) where the crease is a smooth fillet. The bake puts the sharp crease
  back as a normal map.

  ![The sawtooth along the front of a foreleg](/notes/mesh-reduction/06-foreleg-sawtooth.jpg)
  ![The same place with both fixes](/notes/mesh-reduction/07-foreleg-fixed.jpg)

- **The low mesh sat inside the original.** Vertices on a curved surface put
  every face's middle on a chord: 82% of the original lay outside the cage, by
  0.34 mm at the median. A last pass moves each vertex along its normal until
  the original lies as much inside each face as outside (0.05 mm).

![The walk in weight colours: the voxel remesh, the cage, and the cage's head](/notes/mesh-reduction/10-walk-weights-and-head.jpg)

## Small detail goes into the normal map

A standard mesh reducer keeps whatever changes the surface's normals most, so
a mass of small geometry (fur clumps, whisker roots, wrinkles) eats the
budget. It is better to throw small detail away and bake it into the normal
map. The cage works that way already: its rings are cast onto a smoothed copy
of the original, and the bake keeps what the smoothing removed. The smoothing
should follow the level (about half an edge length) rather than being fixed,
so a 3k mesh also hands everything it cannot hold to the normal map.

## Open problems

If you want to pick one of these up:

- **Helper bones at elbows and knees.** Half-turn helpers (as we have at the
  shoulders and hips) are the usual game-engine answer to a crushing joint.
  The ring cuts would give such a helper a clean place to take its weight.
  Untried.
- **The cage's stretch gain without its machinery.** An isotropic remesh
  (Botsch and Kobbelt's, which tosijs-3d has as `remesh`) might get most of
  it with no junctions to build.
- **A hybrid.** A shape-agnostic reduction for everything that is not a tube
  (heads, ears, wings), rings only for long limbs and tails.
- **The cage's folds**: the seam where a rigid ear shell meets the head, and
  the root of the tail.
- **In the browser.** All of this is ordinary geometry: rays, nearest points,
  relaxing, a bake. Ported to TypeScript it would run in a few seconds in a
  web worker and belong in the character builder.

Springs turned out to be a better use of the effort for the parts that move
most: [Springs over clips](/springs-over-clips/).

## The scripts

Everything on this page ran as Blender Python scripts, published in the
repository under [tools/blender](https://github.com/tonioloewald/tosijs-3d/tree/main/tools/blender):
the rigging library, the cage (`remesher/cage.py`), its bake, the ring cuts and
ring weights, and the measurement (`experiments/deform_metric.py`), with a
README giving the order to run them in.
