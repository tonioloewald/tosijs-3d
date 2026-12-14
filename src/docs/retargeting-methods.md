# Retargeting and rigging

<!--{"order": 40, "parent": "notes-and-methods"}-->

Our animation library is Quaternius' Universal Animation Library: about 250
clips made on the Unreal mannequin's 65 bones. We want them on bodies that
differ from that mannequin in every way that matters: bone names (Mixamo,
Kenney, Blender, motion capture), how many bones there are (a Kenney chibi
has seven), the rest pose (arms out in a T, or down in an A), and
proportions (any body the character builder makes, AI-made meshes, a weasel
with a tail). And meshes with no skeleton at all should get one, fitted and
skinned, in the browser.

See it live: the [retarget](/retarget/) page plays one clip on four bodies,
and the [rig tool](/rig-tool/) and [character builder](/character-builder/)
do the whole job.

## Retargeting

**The core** ([retarget](/retarget/)) gives each bone a role from its name,
whichever naming scheme it uses. Each target bone then takes the world-space
rotation its source bone made since *its own* rest pose, after first being
lined up with the source's rest direction, so an A-pose clip plays as shown
on a T-pose rig. The hips travel scaled by the ratio of hip heights. Where one
target bone stands for several source bones (a chibi's whole arm), it is aimed
along the source's chain to the joint it actually reaches.

**Arm space.** A Kenney chibi first looked as if it were kneeling: its long
arms put its hands half a metre through the floor. Turning the upper arms out
55 degrees made it walk like Kenney's own walk, side by side. The turn is now
applied in proportion to how far the clip hangs the arm, because a stocky
weasel needed 60 to 70 degrees to walk, and the same turn pushed an aimed
pistol out to the side, where 40 looked right.

**The main lesson: what not to line up.** Lining a target up with the source
is the whole trick, and it is easy to line up too much:

- **The body's axis:** lined up, a weasel's forward-leaning neck was pulled
  upright and tipped its head back.
- **The collarbones:** the mannequin's runs back 38 degrees, MakeHuman's lies
  flat. Lined up, every clip shrugged and folded a V into the upper back.
- **Posture:** an option to straighten a body's spine to the clip's lasted a
  day. Building that body's spine the way the mannequin's is built fixed it at
  the source.
- **The feet**, three tries: lined up by direction, a MakeHuman body stood on
  tiptoe (the foot bone slopes 31 degrees on the mannequin, 18 on MakeHuman and
  40 on Blender's base meshes); lined up by heading, the toes swept inward;
  finally not lined up at all, with a dial for a mesh modelled with splayed
  feet.
- **The hands** are lined up by a finger both rigs have plus the palm's
  normal, because a direction alone closed fists sideways and bent thumbs
  backwards.

**Feet on the floor.** On a body whose thigh-to-shin ratio differs from the
mannequin's, copied rotations put the feet in the wrong place. Swapping one
group of joints at a time into the mannequin showed it was the knees. A
two-bone IK on the legs, fading out as the source's foot lifts, took one body
from 4 and 0 frames of 49 planted on a forward crouch (left, right) to 37 and
26, exactly the mannequin's own count. Setting only the foot's height, and
bending a nearly straight leg toward its front, took out the last twitches.

**Clips as data.** Clips are read straight from a GLB with no engine, motion
capture comes in as BVH (a round trip within 0.024 degrees), clips can be
trimmed and looped (every loop seam under a degree), and mirrored.

## Rigging a mesh with no skeleton

1. **Markers.** Eight points on the front view (chin, groin, wrists,
   elbows, knees), guessed from the silhouette and dragged into place: the
   guess lands within 10% of the body's height of hand-placed ones, mostly
   within 3%.
2. **Fitting.** Rays through the mesh place each joint at the middle of its
   thickness. The torso follows the body's median front, so a tail fused to
   the body is not taken for the hips. A ninth marker grows a tail chain.
3. **Bone heat** (Baran and Popović's method): each bone's weights are the
   solution of a heat equation over the surface. We first thought this too
   heavy for a browser, and were wrong: it binds 1,000 to 6,000 vertices in a
   fraction of a second. Seams must be welded first, or they become islands
   the heat cannot cross. With visibility (a bone heats only skin it can see)
   it takes about 0.7 s for 4,000 vertices and 5 s for 22,000.
4. **Hands**, a long series of cases: fingers found from above, mittens and
   claws followed down their middle, a finger the mesh does not show invented
   by proportion, bumps on a glove read as a mitten, a knotted thumb placed by
   proportion.
5. **Fixing what bone heat gets wrong** on a four-legged or bulky body: the
   lower chest narrowed whenever the arms came down, and on one AI-made weasel
   80% of the skin above the hips went to the thighs. Each became a rule that
   hands that skin back to the torso.
6. **Joints placed as the mannequins have them**: the pelvis slightly behind
   and below the thighs, the neck far enough up, the knees at the right height.
   After that, footing matched the mannequin frame for frame.

MakeHuman bodies take a shortcut: their joints are placed from the body's own
joint markers, and the skin is bound by bone heat. MakeHuman's own skin
weights, folded onto the mannequin's bones, were compared on the walk and were
no better.

## What we learned

- **Line up as little as possible.** Every extra thing lined up made some clip
  worse on some body.
- **Measure against the source.** Comparing frames planted, joint by joint,
  against the mannequin playing the same clip turned vague wrongness into a
  number, and found the knees.
- **Bone heat is very hard to beat** without tweaking by hand; the cases where
  it fails are better fixed with targeted rules than replaced.

## Open problems, and ideas not yet tried

- Poses the rigger handles badly should be flagged, not guessed (a tail
  hanging between the legs is taken for the groin; hanging arms swap wrist and
  elbow; a bulky spacesuit hides its elbows).
- Slicing long triangles at the joints' planes before binding.
- Heat diffusion in a voxel grid, for meshes that are not watertight.
- Markers in three views, with finger markers; finding the groin from the side.
- Joint limits from range-of-motion tables, and a whole-body pose solver.
- A webcam solver that records a pose or a short clip onto the skeleton.
- Body plans other than the biped (four-legged, bird, serpent) with their own
  retargeting.
