# Body plans

One skeleton per plan, with the same bone names on every creature that uses it, so a clip
made once plays on all of them.

## Four-legged (built: `rk.build_quadruped`)

38 bones, named like Rigify's metarig and the snow puppy:

```
root (no deform, on the ground)
└ pelvis (over the hips, pointing back to the tail's root)
  ├ spine.1 → spine.2 → spine.3 → chest (hips to withers, then the neck's root)
  │   ├ neck.1 → neck.2 → head (skull to nose)
  │   │   ├ jaw (hinge to chin)
  │   │   └ ear.L.1 → ear.L.2, ear.R.1 → ear.R.2
  │   └ shoulder.L (shoulder blade) → upper_arm.L → forearm.L → hand.L → finger.L  (and .R)
  ├ thigh.L → shin.L → foot.L → toe.L  (and .R)
  └ tail.1 … tail.6
```

The snow puppy (Tonio's test, rigged and animated by Claude in Blender) used the same names.
It had no shoulder blade or jaw, eight tail bones, three per ear, and a `head.top` bone
between the head and the ears.

Leg controls (`rk.QUADRUPED_LEGS`): for each leg, the IK sits on the middle bone (forearm,
shin), with its pole behind the elbow and in front of the stifle. The lower bone and the
digit track the paw and toe points.

Joints inside the body sit higher than the outline suggests ("athletes wearing sacks"). The
fitting measures the body's top and bottom on the centreline and places the joints from
those:
- **elbow:** at the brisket (bottom of the chest between the forelegs), or the top of the
  free leg if that is higher;
- **stifle:** at the belly line just in front of the thigh, a little forward of the free
  leg's top;
- **shoulder joint:** 8% of body length in front of the elbow, 55% of the way from the elbow
  up to the withers; the **shoulder-blade top** at 94% of withers height, 5% of length
  behind the elbow;
- **hip:** 8% of length behind the stifle, 80% of the way from the stifle up to the croup;
- **skull joint:** 15% of head length behind the ear bases, 45% of head length below them.

## Bird (built: `birdkit.build_bird`)

29 bones: the four-legged names where the part is the same.

```
root (no deform, on the ground)
└ pelvis (hips to the tail's root)
  ├ spine.1 → spine.2 → chest (hips to the shoulders, then the neck's root)
  │   ├ neck.1 … neck.4 → head (skull to beak tip)
  │   │   └ jaw (lower beak)
  │   └ upper_arm.L → forearm.L → hand.L → finger.L  (and .R; finger is the primaries)
  ├ thigh.L → shin.L → foot.L → toe.L  (and .R)
  └ tail.1 → tail.2
```

The legs are the four-legged hind legs: knee forward inside the belly, ankle back (the
joint you see), the foot the bare tarsus, so `rk.leg_controls(rig, birdkit.BIRD_LEGS)`
drives them. The wrist is the forward-most point of the spread wing's leading edge; the
wing bones run along the front third of the chord. A folded wing is a Z (arm back,
forearm forward, hand back) turned down against the side about the upper arm's length;
folded flat it lay over the back with the feathers standing up.

**Wings that fold** (2026-12-19, after Tonio: wings must fold, with a good folded pose,
folding and unfolding clips, and in flight stretch a little past the mesh's pose):

- Feather fans: `ter.1` off the upper arm, `sec.1-3` off the forearm, `pri.1-3` off the
  hand, each from its arm bone back to the trailing edge (the finger bone is the outermost
  primary). Folding aims every fan back along the body, stacked, so the blade closes like a
  fan. A single blade on the arm bones alone cannot stack feathers, and hung to the ground.
  A membrane wing (bat, pteranodon, wyvern, dragon, manticore) uses the same bones as its
  fingers.
- The folded pose is AIMED, not chained: each arm bone points along `FOLD_DIRS` (arm back
  along the top of the flank, forearm forward under it, hand and primaries back over the
  tail), leading edge up. Staged amounts per group give the fold and unfold clips their
  order (fans first folding, arm first unfolding).
- The reference pose is the mesh's, with the elbow behind and the wrist ahead of the line,
  so the chain is a little folded and `stretch_wings` opens past it in the glide, the
  downstroke and the end of the unfold.
- After skinning, `wing_weights` gives every vertex out past the body's width (and nearer a
  wing bone than any other) to its wing alone. Bone heat handed membranes to the chest,
  and they stayed behind when the wing folded.
- On a four-legged body the same fans hang off `wing.1-3`, and the body's half width comes
  from the elbows: a slice near the shoulders takes in the wing roots and crammed the
  whole chain into the outer wing.

## Legs round a body (built: `arthrokit.build_arthro`)

```
root (no deform, on the ground)
└ body (the thorax, across the hips)
  ├ head (to the front-most point at about the body's height: fangs, mandibles)
  ├ abdomen.1 → abdomen.2
  │   └ tail.1 … tail.6 (a scorpion's, traced back from the sting)
  ├ leg.<i>.L.coxa → .femur → .tibia → .tarsus  (and .R; i from 1 at the front, 0 for palps)
  └ claw.L.1 → claw.L.2 → claw.L.3  (pincers, and .R)
```

Leg tips are the ground contacts clustered round the body by angle (two clusters more
than there are legs, keeping the longest traces: antennae, mandibles and a resting claw
touch the ground too). Each leg is traced from its tip by rings; its highest point is
the knee. Each leg is taken from the side that traced it further and mirrored, since
a foot's claws can stop one side's trace at the foot (the beetle's). A leg touching the
ground twice (the tarantula's long feet) traces twice: a shorter trace whose tip lies on a
longer one is the same leg and is dropped. Palps (`PALPS=1`, leg 0) come from the ground
when they reach it, else as the front-most point on each side that no leg's trace runs
through (three leg radii clear), ahead of the front hips and off the head's middle.

Known gaps: a scorpion's claw chain covers only the pincer's hand (the trace from the
finger stops where the hand widens), so the arm behind it takes the nearest leg's weights.

## Fish (built: `fishkit.build_fish`)

```
root (no deform)
└ head (gills to nose)          └ spine.1 … spine.6 (gills to the peduncle)
  ├ jaw                            ├ caudal.A, caudal.B (the tail fin's lobes or flukes)
  └ fin.L.1 → fin.L.2 (and .R)     └ dorsal (on spine.2)
```

The wave runs sideways when the tail fin is taller than wide (shark, tuna) and up and
down otherwise (dolphin, whale). The root does not deform, so it is not exported: a
whole-body roll or lunge goes on head and spine.1, which meet at the gills. Tail fin
bones are not named `tail.`: rigkit's tail lift reads those as a numbered chain.

## The wing's root (2026-12-19)

`bk.wing_weights` gives every vertex past the body's half width to its wing alone; the
skin just inside stays on the body, and folding the wing tore that step into sheets down
the flank. `bk.root_blend` blurs the weights across a band either side of the root (default
half the half width, `ROOT_BLEND`, along the root's own span of the body), on the bird plan
and on winged four-legged bodies. Over the eight bird-plan flyers (share of the skin's area,
all clips): stretch down 3 to 25%, folds down in seven (the crane's up 4%), crushing up 1 to
8%; on the pegasus, dragon and manticore stretch down 4 to 12%, the rest flat.

## The folded wing's primaries, and where the wing starts (2026-12-19)

Coloured by heaviest bone, the folded hawk showed the primaries' splay: the primary fan bones
ran chordwise like the secondaries, so folding the hand turned each one barely at all, and the
slotted feathers kept the spread fan's angle. Three changes, all in birdkit:

- **Primaries radiate from the hand** (`bk.primary_fans`, `PRIMARIES`, default 3): heads spaced
  along the hand bone, tails round the trailing edge toward the tip, the outer ones nearly
  along the span, as a bird's primaries (and a bat's fingers) are. Five bought nothing over three;
  reaching further toward the tip widened the folded fan.
- **The wing is traced from the tip inward** (`bk.wing_edge`): each slab's leading edge and bone
  height come from points within half a chord of the height the slab outside found, its
  trailing edge from the wing's height range there (feathers hang well below the bones). A
  crane holds its wings high, and the slab through its body (legs and all) put its shoulder by
  its knee: the upper arm ran 0.68 m up through the body and the folded wing hung to the
  ground. The shoulder is now on the wing's root (crane 0.52 → 1.02 m, wyvern 0.64 → 1.02 m,
  raven 0.13 → 0.22 m; the others unchanged).
- **The folded fans stack from the tip inward** (finger, outer to inner primaries,
  secondaries, tertial), each `FAN_STEP` lower. In name order the tertial pointed 14° down and
  the primaries 6 to 9° under the finger, so the tip fanned open upward.

The folded hand's width across: raven 0.082 → 0.051 m, hawk 0.069 → 0.053, gull 0.061 → 0.052,
crane 0.267 → 0.195, pteranodon 0.128 → 0.084, wyvern 0.879 → 0.606, bat 0.018 → 0.015, owl
0.075 → 0.073. Skin over all clips: the raven, hawk and owl better on every count (the hawk's
stretch 4.3% → 2.1%); crane, wyvern, pegasus and dragon stretch down 19 to 44% with crushing up
4 to 24% (the crane's broad wing now folds tight on its back). The eight bird-plan flyers are
republished; the pegasus, dragon and manticore came out about the same to the eye and keep
their rigs. `FAN_BLEND=1` (rig_bird) shares each hand vertex between its two nearest fan bones:
the fan a little narrower, half the stretch gain given back, so off by default.

Still open: the finger bone's long feathers keep a small fan of their own, which opens upward
once the hand's plane turns upright; the crane's cambered wing rises a little over its back;
a dragon's or manticore's folded membrane still stood out wide (until 2026-12-24, below).

## The perched fold: a pigeon's folded wing (2026-12-19)

Tonio's checklist answer on the raven, hawk, gull and owl: the folded wings are a tangled
mess; go look at what a bird's folded wings look like. Reference: an ultra slow-motion
pigeon (Tonio's link, frames 0:17 to 0:22 from behind and 1:13 to 1:22 from the side).

- **Folded, the wing is the body's side.** From behind, body and wings are one teardrop:
  nothing stands out past the flank. The tertials cover the back, the primaries lie under
  the secondaries as one closed blade, and the two wings' tips cross on top of the tail, about
  two-thirds of the way down it. From the side, the bend of the wing is at the front of the
  breast and the blade's top edge is the line of the back.
- **Unfolding**, the whole folded wing lifts off the back first, still folded (the shoulder
  only), up over the back; then the elbow and wrist open together and the primaries fan as the
  hand straightens. Folding is the reverse. It takes a few frames at full speed, so (Tonio)
  get the folded pose right and the transition only has to be not terrible.

Ours, measured in the idle against those: the folded wing stood 30% of the body's half width
proud of the flank (the raven 3.6 cm; the crane 24 cm), the primaries ran straight back at the
hand's width, beside the tail rather than over it, and they fanned in the wing's own plane
(each fan bone a step lower), which read as spread fingers.

`bk.fold_targets` (rig_bird `FOLD=perched`, the default) measures a point over the tail's
middle (`FOLD_TIP`) once at rig time and keeps it on the rig; `fold_wings` then aims the hand
from the wrist at that point and stacks its feathers by DEPTH (the finger nearest the body,
then the primaries tip first, the secondaries, the tertials on top), each a little further out
(`FOLD_DEPTH`), the hand's blade leaning in over the rump like a roof (`FOLD_ROOF`). The raven's
wing max x went from 0.165 to 0.108 m (body half width 0.124) and its tips from 8 to 13 cm off
the middle to 1 to 3 cm. Aiming each fan bone by its own feathers' direction (`FOLD_FEATHER`)
closed the blade tighter still but crushed the skin between the feathers (the raven's folded
pose 13% to 18% of its area) and turned the crane's drooping secondaries inside out, so the
bones are aimed, not the feathers. A creature with no tail bones carrying vertices (the bat,
the pteranodon) keeps the old fold.

Over all clips against the published rigs (crushed / stretched / folded, share of the skin's
area): raven 6.51 / 2.06 / 1.97 → 6.63 / 2.24 / 2.02, hawk 7.03 / 1.61 / 1.62 → 6.57 / 1.72 /
1.53, gull 6.84 / 2.26 / 2.51 → 6.68 / 2.28 / 2.20, crane 6.92 / 1.47 / 2.91 → 6.41 / 1.62 /
2.46, owl 7.51 / 2.87 / 1.51 → 6.52 / 3.01 / 1.45, wyvern 8.55 / 1.15 / 1.83 → 8.90 / 1.15 / 1.61.
Not published on its own: the same checklist found the chest collapsing and the wings
tangled, which the fold alone does not answer. Two more causes, found by rendering the published
birds textured (a grey render hid the chest) and colouring faces by heaviest bone:

- **Bone heat gave the breast and belly to the upper arms.** On the snowy owl the whole front,
  neck to legs, and on the raven the breast: the upper arm runs near the surface over the
  shoulders, the spine deep inside a fat bird. Folding the wing swung the chest back with it.
  `bk.sheet_thickness` marks where the mesh is a thin sheet (each vertex's column, under 35% of
  the thickest); the wing owns only thin skin past the body's half width (`wing_weights(thin=)`,
  so a belly bulging past the shoulders stays body), and `bk.body_weights` (rig_bird
  `BODY_KEEP`, default on) takes the wing bones' weight off the rest, fading out within the
  body's half width of the wing's own skin (`BODY_REACH` 1.0). Measured from the shoulder
  joint instead, the root's far end let go and tore (the wyvern's membrane along its flank:
  stretch 1.1% → 6.3% of its skin); at a reach of 0.5, 3.8%.
- **Every feather fan bone was aimed with its z up**, but a fan bone's z is the spread wing's
  upper face (the arm bones' z is the leading edge, which should go up): each feather stood
  out flat from the flank, and from the front the folded wings flared into a skirt. `_aim`'s
  `normal` turns a fan bone's upper face outward, leaning with the wing's roof; from behind the
  body and wings are now a teardrop, as the pigeon's.

Over all clips against the published rigs (crushed / stretched / folded): raven 6.51 / 2.06 /
1.97 → 5.58 / 1.94 / 2.04, hawk 7.03 / 1.61 / 1.62 → 7.04 / 1.65 / 1.69, gull 6.84 / 2.26 / 2.51
→ 7.59 / 2.21 / 2.22, crane 6.92 / 1.47 / 2.91 → 13.05 / 1.39 / 3.72, owl 7.51 / 2.87 / 1.51 →
7.72 / 3.62 / 1.62, wyvern 8.55 / 1.15 / 1.83 → 12.15 / 1.43 / 2.36: the crane's and wyvern's
crushing is their fans and membrane closing. The six are republished (the bat and pteranodon,
with no tail to aim at and no visible change, keep theirs). Still to do: the crane's folded tips
still fan at the back; the pteranodon's idle. (The bat hangs now: see below.)

## A bat: legs behind, hanging from its feet (2026-12-20)

Tonio on the bat: the same faults as the raven, and "the idle pose should likely be hanging
upside-down". A bat is a mammal on the bird plan's bones, and three things about it differ from
a bird:

- **Its legs are not under the body.** They splay out behind it, in the membrane's plane, and the
  feet are the membrane's back corners. Found as a bird's (the lowest points either side), both
  brown bat legs landed on the middle of its belly, one bone each running forward from the rump.
  `LEGS=back` (bk.legs_behind) takes the feet as the rearmost points beside the tail, out to a
  seventh of the span. The joints go by proportion along hip to toe, and the hip sits a third of
  the way from the toes to the nose. The tail runs from the hips through the membrane between
  the legs (traced from its tip, it was a 1 cm stub). The legs stay as they are in flight
  (`tuck` 0) and the tail stays still (`rig['tail_still']`), since both hold the membrane. The
  knee poles go on the side the knee bends to: in front of a leg reaching back, they lay along it.
- **It hangs.** `HANG=1` makes idle, fold and unfold hang head down from the feet. take_off drops
  from the perch into flight, and land cartwheels up onto it. Each clip poses the body in its own
  frame (folded wings, legs drawn in and up to the grip), then `bk._hang_place` turns the whole
  of it about the grip between the feet. The pelvis is turned and moved so the grip stays put,
  and every leg target is carried with it. The turn is half a turn about the axis between the
  tail and up: the tail ends up, the nose down, and the belly forward, so it faces the way it
  flew. Partway, that turn is the cartwheel bats land with. The neck and head bend toward the
  belly so the face looks out. `bk.hang_measure` sets the grip's height so the hanging head
  clears the ground at the origin. Those clips carry it as `hang` in their extras (the brown
  bat's 0.09 m), so a game can hang the bat from a perch at that height. Breathing and the head's
  look are added after the turn, on the child bones: `rk.world_rotation` turns about the rest
  axes, so they stay in the body's frame.
- **Its wing folds in a Z of three.** The forearm points forward, the hand back along it, and
  the finger (the third digit's outer joints) forward again (`FOLD=bat`, bk.BAT_FINGER). So the
  folded wing is about a forearm long. Folded straight back after the hand, the wingtips stood up
  past the hanging feet like leaves. The finger folding over the hand stretches its own patch and
  its seam with the outermost primary (idle `joins` 3.0 → 6.1). That stretch is inside the
  bundle; from outside, it is the first fold that looks like a bat's.

Two bugs found on the way, both affecting other creatures:

- **The old fold** (FOLD=old, or no tail to aim at) aimed its fan bones leading edge up, the
  perched fold's first fault. It now uses `_aim(normal=True)` too, so the membranes lie against
  the flanks.
- **`bk.tuck_legs` left the knee poles wherever the previously baked clip put them.** After the
  hanging idle, every flight clip bent the legs in twisted planes. It now puts them back to rest.
  The glide's `joins` went 3.7 → 1.4 and the flap's 3.7 → 2.2, better than the published bat.

Republished with `LEGS=back HANG=1 FOLD=bat CLIPS=idle,flap,glide,fold,unfold,take_off,land`.
Archive: `brown-bat/rigged/archive/hang-2026-12-20/`.

**Crawling** (2026-12-20, `crawl` with `LEGS=back`, bk.pose_crawl): on the ground a bat goes on
its wrists (the thumbs) and its feet, the wings folded, in a lateral sequence (a foot, then the
wrist on its side). The arm's two bones reach the planted wrist by a two-bone solve in the script
and are each turned by the least rotation, so the folded hand and finger come along as they are;
the finger and the membrane's fan bones are then laid along the lower flank. What it took:

- **Mind the proportions.** A real bat's forearm is long for its body and its elbows stand over
  its back. The brown bat's shoulder is 3 cm up and its whole arm 6 cm: with the wrist out wide,
  the elbow could only flare out at shoulder height, and the membrane hung under the arm like a
  cape. Tucked (the wrist beside the chest just ahead of the shoulder, the elbow back along the
  flank), the folded wing lies along the side.
- **Lay the folded tip where the hand is, not on top.** With the planted hand low, a finger
  aimed at the top of the rump stood the membrane up behind the elbow like a fin.
- **Mirror once.** A side's target built as `m * x` from a point whose x is already signed sent
  the right finger over to the left side.

**Weight in take-off and landing** (Tonio: they "seem weightless"): the take-off falls once it
lets go (a parabola, bk._drop), is caught by a downstroke, sinks on a little and recovers; the
landing dives a little to gather speed and swoops up, slowing to the grip (bk._swoop). Both had
moved on smooth ramps. Archive: `brown-bat/rigged/archive/crawl-2026-12-20/`.

## The folded wing smoothed: corrective shapes (2026-12-20)

Tonio: the back crumpled under the folded wings, worst on the gull, then the raven. Linear
skinning cannot fold a wing modelled spread: the upper arm turns about 100°, so the feather fans
crush and crease, the leading edge stands up in a flap behind the shoulder, and the band of back
weighted partly to the upper arm smears into lobes with V creases. Four other fixes were tried
and did not help: a narrower band of wing weight on the back, no root blend, a helper bone
turning half as far, and Corrective Smooth (it keeps the rest shape's detail, which is the
crumple itself).

What works is a pair of morph targets, `fold.L` and `fold.R` (`bk.fold_corrective`, rig_bird
`FOLD_FIX`, default on for winged arms): the folded skin (idle's first frame) smoothed (20
passes at 0.5, by each vertex's wing share, so the body stays), carried back to rest through
each vertex's own skinning by a damped inverse (a plain inverse of a nearly singular blended
matrix threw edges 686 times their length). `bk.key_fold` weights them per clip by how folded
each wing is, eased in from half folded, and `rk.glb_add_weights` writes the weights into the
GLB after export (Blender's exporter kept only a shape-key track's last value). Flap and glide
play them at 0.

Folded skin in the folded idle (share of triangles, published → corrected): raven 4.25 → 1.09,
hawk 3.56 → 1.03, owl 3.94 → 1.04, crane 5.84 → 1.90, gull 3.76 → 0.71, wyvern 3.63 → 2.18,
pteranodon 1.87 → 1.14 (2026-12-21). Crushed area rises, since the smoothed folded wing is
smaller. Half way through a fold or unfold the wing still tangles for a moment. Archives:
`<creature>/rigged/archive/fold-smooth-2026-12-20/` (the pteranodon's `-2026-12-21`). The bat
takes it at its next rig.

## The wing's joints and the plane it folds in (2026-12-23)

Tonio: "a bird's wing folds with elbow back, wrist forward, fingers back", and he found folding
ours by hand not at all obvious. The bones did point that way; three other things were wrong,
and every earlier fold fix had been working round them.

- **The shoulder was inside the breast.** It was taken at a fixed 14% of the half span; a fat bird's
  wing leaves its body further out (the snowy owl's at 24%). So the owl's upper arm ran up through
  its body, and folding it dragged the breast in ("horizontally squashed"). `bk.wing_root` walks
  in from the wing's middle and stops where the chord jumps (`ROOT_JUMP`: the flank joining it);
  the joint sits inside that (`SHOULDER_IN`), a tenth of the body's height below (`SHOULDER_DROP`:
  at 0 the owl and raven folded into a hump, at 0.2 the gull's feathers came out under its belly).
- **The forearm was too short.** In a flying bird it is the longer bone; halfway along the span,
  ours were 0.52 (owl) to 0.85 (gull) of the upper arm, so the Z could not close and the wrist
  stopped behind the shoulder. `bk.wing_elbow` puts the elbow where the forearm is `FOREARM` (1.1)
  times the upper arm.
- **It folded like an accordion.** A wing's elbow and wrist are hinges in the wing's own plane:
  folded, its UPPER surface faces out all along the Z, the leading edge down on the upper arm and
  hand and up on the forearm. Ours had every arm bone leading edge up, which turned the upper
  arm and hand inside out against the forearm and their own feathers: 180 degrees of twist at the
  elbow and at the wrist, where the skin tore. `_aim(upper=True)` faces them out. Check a fold by
  asking each bone where its upper surface faces, not only where it points.

The arm lies along the bird's own back (`bk.perch_dirs`, `PERCH_SLOPE`), the wrist `PERCH_ELBOW`
degrees below. Skin over all clips, crushed / folded, published then new (share of its area): owl 19.7 / 0.67
→ 17.1 / 0.56, gull 17.3 / 0.93 → 15.6 / 0.69, raven 18.0 / 0.88 → 16.9 / 0.51, hawk 19.3 / 0.70 → 17.5 / 0.55,
crane 23.7 / 1.67 → 18.3 / 0.82, wyvern 20.2 / 1.41 → 14.8 / 0.66 (stretch up slightly on the raven, hawk, gull
and crane). The wyvern is built with `DINO=1 CLIPS=idle,walk,attack,die,flap,glide,fold,unfold,take_off,land`;
without them it loses two clips and four tail bones. Left: the owl's wrist stands a little proud, the
crane's gap between the folded wings, a tip of the wyvern's membrane under its belly.
The bat's and pteranodon's own folds (no `fold_tip`) still turn the arm leading edge up. (The hand
was still wrong: see the next section.) Archive:
each creature's `rigged/archive/wing-hinge-2026-12-23/`.

**Folding one by hand.** A dragged dot says where a bone points, not how it rolls, and the roll is
half the fold: with every arm joint exactly where the fold clip has it, the gull's wing still
stood on edge, its feathers 15 to 76 degrees off. So `rk.mark_minor` (and `tools/mark_minor.ts` on a
published GLB) writes what the fold clip already knows onto the bones, as extras: `roll: fold` on
the arm, `follow: fold` and `pose: minor` on the feathers. The pose editor then folds both wings
(mirror on) with one reach of the wrist and one turn of the fingertip, within 2 degrees of the clip.

## The hand folds UNDER, and which way a wing's face looks (2026-12-23)

Tonio, folding the published wings: "the wing tip (finger) unfolds OVER vs from UNDER", "the wing
membrane here is folding DOWN not up", "I suspect it's shared". It was, and the cause was at rest,
not in the fold: **a mesh's spread wings are not level.** All of ours are pitched back, trailing
edge down: the birds and the bat by 20 to 45 degrees, the crane by 55 to 60, the wyvern by 68. Every fold
assumed the spread wing's top faced straight up, so everything laid flat came out that far from
flat, and the hand's feathers hung down through the tail.

- **Measure the face** (`bk.wing_faces`): the area-weighted normal of the upper skin, one for each
  stretch of the wing (arm, forearm, hand), kept on each bone as `face`. `_aim` turns THAT outward.
- **Feathers follow feather bones** (`bk.feather_weights`): bone heat gave the gull's forearm twice as
  much of the wing as its three secondaries, so they swung out in front of the wrist with it.
- **The joints hinge in the wing's plane, and the feathers are a linkage** (`_part_fold`). A slerp of
  a turn near 180 degrees goes whichever way round is a hair shorter. Each arm bone's turn is
  split into its angle about the face and the small rest; each feather's direction in the plane
  goes straight from spread to folded whatever the arm is doing, so the secondaries point back
  all the way. The hand dips `FOLD_DIP` in passing, to go under.
- **Flat first, then down** (`fold_stages`): the wing is turned level and held up while it folds, and
  only then rolls against the flank, in ONE turn. Eased as two turns (a lift letting go while the
  roll came on), the tips swung down past the feet between them.
- **The folded pose is fitted to the body** (`bk.fit_fold`, about a second): seven angles, scored by how
  deep the skin is in the body, how much of the hand is under the tail, over the arm or past the
  middle, how much back shows between the wings, and how far it floats. Angles tuned by eye fitted one
  bird. What the search needed: the tail judged by what is above a point, not by its distance
  (it hung the wings under the belly, where nothing counted); the hand held near the back's own
  slope (free, the owl's pointed up off it); the feathers' lean under 1.5 (past it they lie out
  like a shelf); several starts.

`tools/layer_probe.py` measures it. The hand's skin inside the body at the end of the fold, published
then new, and lying on top of it: gull 80 → 19% and 10 → 67%, hawk 44 → 19 and 6 → 57, raven 43 → 22 and
18 → 54, crane 40 → 20 and 11 → 27, wyvern 30 → 4 and 25 → 48, owl 32 → 9 and 2 → 1. The gull's wingtips
came down to 0.17 of its height on the way, now 0.28; the wyvern's went under the ground. Crushed skin
is up 0.2 to 4 points (feathers now lie behind one another), stretch down on five of six. Left: the
owl's wingtips hang beside its tail, not over it. Archive: `rigged/archive/hand-under-2026-12-23/`.

## Wings on a four-legged body, and a pterosaur (2026-12-24)

The pegasus, the four-legged dragon, the manticore and the pteranodon, moved to the measured fold
(the birds' and the wyvern's, above). What differed from a bird:

- **Folded wings hang along the flanks, half open, outside the haunches** (`fit_flank`, `FLANK_FIT`).
  Fitted as a bird's, the pegasus's wingtips crossed in the air above its tail. Fitted tight along the
  side, the dragon's and the manticore's haunches came through their membranes. The fit now starts from
  a pose Tonio made on the manticore in the Pose panel: elbow raised, forearm steep, the hand heading
  OUT past the haunch, and each blade higher than the one outside it, so the membrane drapes over the
  hip instead of closing into a stack. `FOLD_OPEN` (1) goes between tight and that.
- **Test points on the wing's skin, not its vertices, and against legs that move.** A thigh comes
  through the middle of a membrane without touching a vertex, so the first fit scored it as clear. The
  points are spread by area, and the hind legs are taken from the walk's and the run's extremes, seen
  from the chest. The dragon's wing inside its hindquarters at a run: 25% of its skin, now 0.1%.
  `tools/wing_clear.py` measures it for every clip.
- **Nearest-face normals do not say inside or outside on an open mesh**: with the wings taken off, the
  body is open at their roots, and points a metre away counted as 1.5 m deep. `bk.inside` asks whether
  most rays from the point leave through the skin.
- **Held up at the back while folding** (`FOLD_RISE`, 40 degrees): a haunch stands as high as the
  shoulder, and a wing swung in level went through it half way.
- **The parts of the wing are not in one plane.** A dragon's upper arm slopes down from the shoulder
  and its forearm up from the elbow, their faces 40 degrees and more apart. Hinged about its own
  face (`_part_fold`), each joint tipped the next, and the wingtips swept through the ground.
  Turning each face to its parent's kept it flat but the hinge angles, measured in tilted planes,
  added up wrong and the hand swung out sideways. `_laid_fold` (`rig['fold_lay']`, `FOLD_LAY=1` for
  rig_bird) sets each bone's HEADING from above instead, the short way from spread to folded, all
  faces up, then rolls the lot down. It is simpler than the hinges; the birds keep theirs only
  because they were already right.
- **No corrective smoothing** (`FOLD_FIX` 0): laid flat along a flank the feathers keep their shape,
  and 20 passes shrank them (the pegasus's crushed skin 11% to 31% of its triangles).
- **The body's width comes from inside it** (`bk.trunk_half`: rays from the midline out through the
  skin). From the elbows, a horse's narrow stance made half its belly wing, and the belly folded up
  with it. A slice across the body takes in a drooping wing.
- **A tail held straight out was taken for the rump**: the manticore's pelvis bone ran the length of
  its tail, which never moved in the published rig. When the "rump" is at the very back, it is now
  the rearmost slab over half as wide as the hips. A tail curving to one side keeps its own tip
  (the dragon's last two bones doubled back 1.6 m to the centre line, with no skin on them).
- **A long tail swings with the hips and dives into the ground at a run**: `TAIL_LEVEL` takes that
  share of the hips' pitch out of it (the dragon's 1.34 m under, now 0.27 for part of one stride).
- **Squaring the legs' bind lowers the feet** (the dragon's 9 cm): the rest pose is set back down on
  the ground after `square_bind`.

Settings (all `WINGS=1 WING_FOLD=1 TAIL_TIP=rearmost`; without the last the tail collapses to a point):

| | |
|---|---|
| pegasus | `HIND_FOLD=0.4 CLIPS=walk,trot,run,idle,idle_look,take_hit,die,flap,glide,fold,unfold` |
| dragon-four-legged | `LEG_TRACE=slices FOLD_POSES=12 FOLD_TRIALS=600 HIND_FOLD=0.6 FRONT_FOLD=0.6,1.1 FRONT_FOLD_RUN=0.35,1.4 TAIL_LEVEL=1.15 CLIPS=walk,trot,run,idle,idle_look,attack,take_hit,die,flap,glide,fold,unfold` |
| manticore | `LEG_TRACE=slices FRONT_FOLD=0.6,1 TAIL_LEVEL=0.85 EAR_ZMAX=1.26 CLIPS=walk,trot,run,sneak=sneak_cat,idle,idle_look,attack=attack_swipe,take_hit,die,flap,glide,fold,unfold` |

**In the air** (`bk.fly_body`, `fly_wings`, `fly_legs`; the numbers are `bk.FLIGHT`, a creature's own in
`rig['flight']`). The first flight clips nudged the STANDING pose: feet pushed back and up from where they
stood, wings hinged from where the mesh holds them. Mending the dragon's feet moved its hocks, and its
hind feet then flew balled up against its shins (Tonio: the flying pose is impacted by the foot rigging, and
needs work anyway). Now every part is given a direction of its own:

- **The wings are laid level first** (`wing_level`, from `wing_faces`). A standing creature's wings are held
  up and pitched back: 5 degrees on the pegasus, 40 on the manticore, 60 on the dragon. Hinged from there they
  beat edge on, like doors, and from below they were slivers.
- **They fold and flap about their own axes**, not the world's. The pegasus's half fold on the way up, made
  about the world's vertical, put its wings through each other over its back.
- **The feathers' fans close by a share of their own gap from the wingtip.** Closed by set angles, the
  pegasus's outermost swung past the tip and turned the last feathers inside out.
- **The legs are directions from the hip out** (forelegs folded under the chest, hind legs trailing, feet
  back), so where the joints sit no longer matters. The same four numbers a pair do for a dragon, a horse and
  a lion. Their targets ride on the hips and the chest.
- **The neck comes down toward level, with the head kept level, and the tail streams straight** (`lay_chain`).
- **The body falls through the upstroke and is thrown up by the downstroke**, as far as gravity moves it in
  that time: a big slow flyer heaves, a small quick one hardly does.

`experiments/flight_audit.py file.glb` checks it without a person: wings on edge, wings through each other,
hind feet not trailing, a tail to one side. All three published creatures failed it; run it after any change
to the feet or the wings of a winged creature.

Their `lods.blend` files were gone; each rig's own archive has it now (`rigged/archive/wings-flank-2026-12-24/`,
taken back out of the rigged .blend: a rig whose bind was never squared still holds its original meshes).

**The pteranodon is built like the bat.** Its mesh is in flight with the legs trailing, and as a bird
its toes were taken for its tail, so the pelvis ran down to its feet and the hips stood behind the
body. `LEGS=back` finds them, looked for closer in than a bat's (`LEG_X=0.03,0.08` of the span). Then
`REST=crawl` stands it on its wrists and feet, as pterosaurs are thought to have walked: the one long wing
finger folded up, back and out past the knee (`CRAWL_UP`; laid along the flank as the bat's, it hung
below the ground), `idle` and `walk`. Before, it idled hanging in the air. Settings: `length 1.8
LEGS=back LEG_X=0.03,0.08 FOLD_LAY=1 REST=crawl CRAWL_CLEAR=0.21 CRAWL_FRAMES=30 NECK_BONES=5
HEAD_CUT=-0.157,0.762,-0.287,0.567 CLIPS=idle,walk,flap,glide,fold,unfold`. Where the bat's plan was wrong
for it (Tonio found all three):

- **The stance** (`PTEROSAUR`): a bat's legs splay out with the toes pointing BACK, since it hangs by
  them. On a pterosaur that put the knees through the folded wings and bent the leg the wrong way below
  the heel. Feet under the body, knees forward, toes forward.
- **`fold` and `unfold` happen standing.** Blended from the flying pose, the trailing legs swung down
  through the wings. It now rears up on its hind feet, which stay planted, to spread its wings
  (`_reared`). The hips stay at standing height: raised 7 cm, the legs locked straight.
- **The head is cut off the neck by hand** (`HEAD_CUT`: nape and throat). The rings along the head
  bulge a little half way up the beak, and that was taken for the skull; the real one belonged to the
  neck, so the beak bent at its root whenever the head turned. Everything on the beak's side of the cut,
  by the skin, is head (a crest swept back over the neck is behind the cut's plane).

The brown bat stays as published: its own fold (`FOLD=bat`) reads well, and rebuilt with today's
defaults it is worse (it needs `FOLD_FIX=0`).

## Appendage tips by prominence: the beholder's stalks (2026-12-22)

Tonio, in the Pose panel: one of the beholder's eye stalks had overlapping chains and the
others none. `floatkit`'s `radial` mode split the outermost vertices into N groups by compass
angle round the vertical. The stalks curl and crowd on top, so five chains landed on one
stalk (tips within 1 cm) and four on the lower teeth, which also stand far from the centre.

`floatkit.peaks` (mode `peaks`) takes the tips as the most PROMINENT maxima of distance from
the centre: how far each stands out from where it joins the rest (topological persistence,
by union-find over the vertices farthest first). A curled stalk is still one maximum, and a
bump stands out by only its height. `where` keeps tips by position (the beholder's are above
the centre), and it stops where the next stands out under half as much as the last kept. The
beholder has nine stalks, not the ten `N` defaults to: 0.11 to 0.44 m, then its big eye's
bulge at 0.05 m.

Every stalk now has its own skin (231 to 575 vertices; one chain had held 1581). The worst
edge stretch in attack fell from 7.92 to 1.76. Archive:
`beholder/rigged/archive/stalks-2026-12-22/`. The octopus still uses `radial`, whose arms
spread on the ground where angle separates them; `peaks` would do for it too.

## Checking a rig without a person: `experiments/rig_audit.py`

Tonio, of a hoof pulled into a sheet: this seems like something we should be able to check
programmatically. `rig_audit.py file.blend|glb [clip]` prints seven checks:

- **MIRROR**: each vertex off the middle against its mirror twin; their heaviest bones should
  be each other's mirror. A twin on another PART is one side rigged differently. (Confounded
  by a mesh made mid-stride, whose twins are not twins: read it beside FEET.)
- **FEET**: each foot on the ground against its own foot bone, seen from above.
- **TOES**: the skin well ahead of the ball that stays with the foot instead of bending with the
  toe bone, left beside right. Read it on the `.blend`: a GLB does not keep where a toe bone ends.
- **ISLES**: patches of a limb's skin held by the torso, cut off from the torso's own. They stay behind
  when the limb moves.
- **JOINTS**: how far each wrist and hock lies to the side of the middle of its leg, in half widths. Over
  0.7 is at the edge: the trace went wrong.
- **FLAT**: how far each foot tips sideways from rest while it is down. A pterosaur whose rest pose is not
  its stance is flagged falsely.
- **CROSS**: vertices weighted to two limbs at once (both front feet: the sheet between hooves).
  Those in the web at the middle between a pair are counted apart: see below.
- **STRETCH**: each part's edges over the clip, p99 and worst against rest, left beside right;
  an edge over three times its length is a vertex left behind. `joins` is the edges between two
  parts (a leg's skin meeting the chest's): the per-part rows left them out, and the worst
  tearing was there.
- **GAIT**: each foot's fore-aft travel, lift and the middle of its cycle over the walk, left
  beside right.
- **VOLUME** (Tonio's idea): crumpling, which edge lengths miss. The whole mesh's volume by the
  divergence theorem (each triangle's signed tetrahedron to the origin, v0.(v1 x v2)/6; exact
  for a closed mesh, and Meshy's are), and per bone: each triangle's tetrahedron to the head of
  the bone that moves it, summed. A patch moving rigidly with its bone keeps that volume; one
  folding in toward it loses it, and a slab turned inside out goes below zero. The bones are
  ranked by how much of the whole they lose.

First volume run (2026-12-20), the share of rest volume kept over a clip: the four-legged walks
94 to 107% (the giraffe's spine.3 patch loses 3% of the whole). The birds' folded idle: the
snowy owl Tonio called a complete disaster 58%, its rebuild 73%; the raven 69% before the chest
fix, 74% after (its upper arm's patch, the breast it had taken, 39% before; gone from the list
after); the crane 57%. What the birds still lose is their folded wings' slabs: the tertials'
patch down to 43%, the primaries' turned inside out. The octopus keeps 100% except in its swim,
where the mantle squeezes to 75% on purpose.

First run, on the published four-legged rigs' walks: 70 giraffe vertices weighted to both
front legs and 50 stag vertices to both hind legs; edges over 3x on every one of them (the
elephant's right hind 14.8x, its left 3.3x); the right front foot bone 27 cm from its hoof on
the giraffe, 13 on the stag, 15 on the horse, 1.35 m on the brachiosaurus; the stag's hind feet
walking about places 53 cm apart. Tonio had seen each of these.

### A fused web is better left blended (2026-12-20)

The audit counted 60 to 185 vertices weighted to both legs of a pair on eight older rigs. On the
cat, which Tonio had passed, most were in a web: its forelegs stand 7 cm apart and the remesh
fused them below the elbows into one surface, as it fused the hind legs. Three ways of
separating the legs were tried on its published 10k (`tools/reweight_glb.py`, a round trip that
changes nothing by itself) and all looked or measured worse:

- **Each leg's weights kept to itself** (`rk.part_weights`): the stretch the blend spread across
  the web went into the one row of edges down the middle, 13 times their length.
- **The web cut**, each leg's side closed by its own wall (`rk.unfuse_parts` rewritten to split
  the hole where its edge passes from one leg to the other): the hind legs stretched less (worst
  edge 3.3x to 2.5x), but the walls showed between the legs as black slits. A fused mesh has
  no inner leg surface to show; the web's smeared texture looks better.
- **The brisket given to the chest** below the elbow line too: the leg vertex beside it stretched
  9 times as the leg swung back. `rk.armpit_blur` after it brought that to 6, and the web's
  cross weights back.

So CROSS now counts a pair's cross weights at the middle (under a third of the pair's average
distance from it) apart, as a blended web, and the stray ones elsewhere (a tail weighted to a
hock, a foreleg to the other's outside) as the faults. `rk.groin_skin` kept two changes from
this: every edge of its region fades (a hard edge was a step in the weights, 5 times the
stretch across it), and it stops at the wrists (hocks), since the cat's front paws stand inside
0.7 of its elbows' spread and the chest had taken them. Stopping at the elbows instead left the
tiger's web between its forearms to `part_weights`, which split it down the middle (19x).

## Legs on a mesh made mid-stride (2026-12-19)

Meshy's four-legged meshes often stand mid-stride (the stag's hind hooves 35 cm apart fore and
aft, the giraffe's 60). Six faults came of it, each found by the audit, each fixed in
`rig_quadruped_lods.py`:

1. **The front legs were mirrored** (`rk.symmetrise`) into one place between the two, so the
   right front foot bone stood outside its hoof and the hoof was dragged into a sheet. Every
   leg now keeps its own lower chain (wrist or hock, ball, toe) and its elbow or stifle its
   own place fore and aft; the girdles stay mirrored (`LEG_OWN`, default on). Symmetry first,
   the contacts from the mesh.
2. **The two legs of a pair had different lengths**: a joint picked by height on a slanted
   trace (the stag's shins 0.17 and 0.42 m). `rk.even_legs` gives a pair one set of lengths:
   each leg keeps its paw and its lower leg's line, and its elbow or stifle is solved between
   the girdle and that joint, bending its own way.
3. **Each foot walked about its own rest spot**, the stride baked into every step, a leg
   reaching back at rest pushed further back as out of reach. `rk.square_stance` stands each
   pair square (the mirror average) before any clip, and `rk.pair_centre` judges each stance
   from the pair's middle. The stag's hind feet now swing about places 5 cm apart (53 before),
   the elephant's 0.4 cm (35); travel and lift match left and right.
4. **Smoothing after the bake undid the parts**: `smooth_collapses` blurred weights across the
   crotch from one leg to the other, and only the smaller levels had the parts put back. The
   10k now gets them again (the stag's vertices on both hind legs 50 → 1).
5. **The skin fused between the hind legs** (the giraffe's inner thighs, down to its stifles)
   took each side from its own leg and stretched up to 22x as the legs swung apart.
   `rk.groin_skin` (`GROIN`, default 0.7) hangs it from the body by a smoothstep of its
   distance from the middle; the giraffe's worst body edge 15.3x → 8.0x. Cutting it instead
   (`unfuse_parts` with weight labels) did nothing: deleting a strip of a web leaves one hole
   spanning both legs, and `holes_fill` closes it again whole. A cut only separates a bridge.
6. **A pose that raised while baking was swallowed**: Blender prints an exception in a frame
   handler and carries on, so a clip came out frozen and the rig "ok". `rk.bake_clip` now
   raises it.
7. **Even lengths left a leg straight** (2026-12-20, the manticore): one side's averaged
   lengths could not reach its own wrist, so its elbow was put on the straight line. A straight
   chain gives the IK no direction to bend: the leg could not fold, and its wrist went 37 cm
   past the target in every swing (GAIT lift 0.24 against 0.44 m). `even_legs` now brings such
   a joint up to 0.97 of the reach, keeping a bend.
8. **The toe and the lower leg's lean were each side's own**: the manticore's left forepaw
   splayed out 25 degrees and its toes were 10 cm to the right's 15. `even_legs` gives the toe
   the pair's length too (back from the toe tip, the contact) and both the toe and the lower
   leg the pair's average sideways lean.
9. **Pole angles were fitted to the mesh's own pose**, in 15-degree steps, before the stance was
   squared. `square_stance` fits them again (`rig` argument), to the degree.
10. **The skin stayed bound where the legs stood** (2026-12-20, the giraffe's trot: "right
    foreleg horribly distorted"). `square_stance` squares where the clips put the feet, not the
    bind: the published giraffe's right upper arm was bound 17 degrees further back than its
    left, so the trot's touchdown turned it 32 degrees from its bind and the left 12, and the
    right forearm came out of the chest as a thin stalk. `rk.square_bind` (`SQUARE_BIND`, default
    on) turns each pair's bones to their mirror average after the weights, sets the mesh in that
    pose (the smaller levels through a temporary copy of the weights) and makes it the rest pose.
11. **A tapering forearm's top went to the chest.** `torso_skin` measured a leg's radius as the
    median over its whole forearm, which on a giraffe is the thin cannon's; the thick top of the
    forearm went to the chest, a band that stayed behind as the elbow swung forward, and both
    forelegs pinched there at touchdown. A foreleg now keeps its skin to the median over the
    forearm's top third. The upper arm's zone (`reach` times the radius) stays on the whole
    bone's median: on the top's, it took the lower chest and the belly tore 22x. Not the hind
    legs either: a shin's top is the stifle, under the flank, and the belly ahead of the hind
    legs went with them. Trot worst body edge 12.1x → 9.0x, the right foreleg's 5.5x → 3.5x,
    crumpled body 6.0% → 1.7%; the idle's stretch between parts 1.5x → 1.1x.

12. **Two toes stayed flat while the others bent** (2026-12-24, the dragon's right forefoot; Tonio:
    "the right front claw is deformed, maybe a slightly asymmetric mesh misbound?", which it was).
    A foot has one bone for all its toes, and bone heat shares the foot out by nearness: the right
    foot's two outer toes, spread to the side, were nearer the hand bone and got 8 to 25% of the
    toe bone where the left's had 60%. They stuck out at every lift, and at rest too, because
    `square_bind` had turned the toe bone 22 degrees without them. `rk.toe_skin` (`TOE_SKIN`,
    default on, before `square_bind`) gives everything ahead of a level hinge line through the ball
    at least a smoothstep of the foot's weight to the toe bone. It only adds, so a foot already
    bound right keeps its weights. The bent claws had also propped the dragon up: with them fixed it
    stands 3 cm lower, its other feet 2 to 5 cm off the ground instead of 5 to 8. Of every published rig
    with toe bones, only the dragon had one foot unlike the other. The elephant, brachiosaurus and
    gorilla keep a fifth to a half of the skin ahead of the ball on the hand, the same both
    sides, and look right: rebuild those with `TOE_SKIN=0`, or look at their feet again.

13. **The dragon walked on the edges of its feet, and it was never made mid-stride** (2026-12-25;
    Tonio: "a toe on right rear foot also getting left behind and the feet are rotated sideways
    symmetrically"). Measure the mesh before correcting it: sliced level by level its legs mirror each
    other to a centimetre. The TRACE was lopsided. `Surface.limb` climbs in rings from one claw tip, and
    on a wide foot with many toes the first rings run along that toe, so the front "ball" sat in a side
    toe, the wrists at the skin or outside it and the hock on the sole; then `even_legs` averaged a good
    side with a bad one and `square_bind` bent sound legs by up to 21 degrees to agree. A hand bone lying
    across the foot rolls the foot at every bend.
    - `LEG_TRACE=slices` (`rk.leg_slices`, `rk.slice_landmarks`) reads each leg from level slices:
      `square_bind` then turned nothing (0.4 degrees). Try it first for any clawed or pawed foot, and
      take a `SQUARE bind` of more than a few degrees as a sign of a bad trace until a slice says
      otherwise. For hoofed legs see 14.
    - A foot takes the shin's sideways lean, because DAMPED_TRACK only aims: the legs come in under the
      body in a walk, and the feet tipped 10 degrees with them. `rk.level_feet` holds the foot and digit
      flat in the gaits and the standing clips, and lets go as a body goes over.
      `rk.on_track` moves a foot in as one piece (scaling its points one by one turned the toes in), and
      `square_bind` turns a foot from its own rest, not from where the leg carried it.
    - `torso_skin` gives skin far from a leg's bones to the body, and a toe spread wider than the leg is
      thick is far: the outer right hind toe hung on the pelvis, and stretched into a spear whenever the
      foot lifted. Torso patches cut off from the torso by a leg's skin now go back (`rk.body_islands`).
    - Joints in their right places move everything that was tuned round the wrong ones. The elbows, now
      in the arms, no longer give the body's width (`WING_HALF`, the trunk's own with slices), and a real
      hock lifts the knee, which came up through the folded wing until its elbow was let up past 35
      degrees and it was fitted at 12 moments of each gait (`FOLD_POSES`) and the attack's lunge.
    - The audit has ISLES, JOINTS and FLAT for these. On the day, FLAT also flagged the red deer stag
      (right front only, 34 degrees), gorilla, komodo dragon, brown rat, spider monkey, brown bear,
      zombie rat, manticore and shepherd (7), all built before `level_feet`.

14. **The eight others rebuilt** (2026-12-27; the shepherd, 7 degrees, was left alone: its clips were tuned
    by hand over many rounds and this pipeline does not make its sit, sleep and lie down). Every foot is now
    within a degree of flat, median, and 6 at worst. The published gorilla's hind feet had been smearing out like flippers.
    - **`LEG_TRACE=slices` was right for all of them, a stag's hoofed legs too**, once two things were
      mended. When a pair's hocks disagree the good one's height is carried over to the other leg, up that
      leg's own trace; with slices that trace had been just the ball and the wrong hock, so the stag's left
      hock went behind its rump and the haunch tore open. And a hoofed foreleg is thinnest at the fetlock,
      not the knee: `WRIST=0.55` puts the knee half way up, and the stag steps like a deer.
    - **Joints in their right places lift the feet higher.** The bear's and the manticore's forepaws came up
      half as high again; `FRONT_FOLD=0.6,1` brings them back.
    - **`SMOOTH=6,60`** (rings, passes) closed a notch that opened where the stag's thigh met its flank.
      Smoothing wherever an edge stretched past 3x was tried and did nothing: the smoothing was already
      there, only too narrow.
    - **Antlers sweep back over the neck.** Only what stood in front of the neck was fixed to the head, so
      the hindmost tines followed the ears and flopped at every step. What is joined to it up there now
      goes too.
    - **Look at where a tail begins.** The zombie rat's published tail bones were all bunched at the tail's
      tip, so it never bent. Traced again, the smoothing (`tube_centreline`) ran on into the body and started
      it between the hind legs; a fit that strays from where the trace ended is now cut there.
      `tools/ground_probe.py` shows it: the tail went 60 cm into the ground at a run.

    | (all `LEG_TRACE=slices`) | |
    |---|---|
    | red-deer-stag | `WRIST=0.55 SMOOTH=6,60 HIND_TRACE=0.65 HIND_FOLD=0.4 PARTS=1 EAR_ZMAX=1.62 TAIL_TIP=short` |
    | gorilla | `FRONT_FOLD=0.75,1 HIND_FOLD=0.8 TAIL_TIP=short` |
    | komodo-dragon | `TAIL_LEVEL=1.3 RIGKIT_TAIL_CARRIAGE=10 TAIL_TIP=rearmost` |
    | brown-rat | `TAIL_LEVEL=1 TAIL_SWAY=0.4 TAIL_TIP=rearmost` |
    | spider-monkey | `TAIL_LEVEL=1 TAIL_TIP=rearmost` |
    | brown-bear | `FRONT_FOLD=0.6,1 HIND_FOLD=0.65 SPINE_HEIGHT=0.82 TAIL_TIP=rearmost` |
    | giant-zombie-rat | `TAIL_LEVEL=1 TAIL_SWAY=0.6 PARTS=1 TAIL_TIP=rearmost` |

    The clips each takes, and its `lods.blend`, are in its `rigged/archive/feet-flat-2026-12-27/`.

The elephant and brachiosaurus walk slower for their size, with more feet down (`WALK_FR`
0.1 and 0.08, `WALK_DUTY` 0.6; the default 0.25 is a horse's own walk): their feet's travel
1.69 → 1.50 m and 4.4 → 3.7 m. The five Tonio flagged are republished. Across every published
rig the audit still finds vertices weighted to both legs of a pair on the cat, bear, shepherd,
tiger, snowpup, manticore, T. rex and velociraptor (60 to 185 each), rigged before these fixes.

## Long necks (2026-12-19)

Tonio: do we need a proper neck rig for the crane? Almost certainly for the brachiosaurus.

- **As many bones as the neck asks for**, laid down its own middle by `rk.chain_centreline`
  (slabs across the tube, both ends fixed: the root and the skull). Four-legged: `NECK_BONES`,
  or by length when the neck is over 40% of the body (the giraffe 7; the brachiosaurus 10, set,
  since its tail makes its body measure long). Birds: 4 to 9 by the neck's length against the
  trunk (the crane 9).
- **A bird's neck ends at its shoulders**, level with the wing's root. Rings along the head
  could not find it: a raven's or gull's head merges into a thick neck with no narrowing.
- **The clips bend the whole neck.** They were written for two neck bones; `rk.spread_neck`
  shares the turn they give neck.1 and neck.2 evenly down every neck bone after each pose, so
  a look or a reach curves the neck instead of hinging it at the base.

## The rig guides the mesh: parts (2026-12-19)

Tonio: the rigging problems are usually vertices left behind or weird conjoining, and the
rig also guides remeshing. `PARTS=1` (four-legged and legs-round-a-body pipelines) fits the
skeleton first and lets it decide the mesh's parts before skinning:

1. **Labels** (`rk.label_parts`): each vertex takes its nearest bone's part (`rk.part_of`:
   the body, one leg, a wing, the tail, an ear, a claw), measured in each bone's own
   thickness (the median distance of the vertices nearest it), so a fat abdomen's sides go
   to the abdomen, not the hind legs beside it.
2. **Cuts** (`rk.unfuse_parts`): a face joining two limbs is cut and each side closed. A
   limb's first bone counts as body here (thigh, upper arm, tail.1, an arthropod's coxa),
   since that is where parts really join; cutting there left patched holes.
3. **Weights** (`rk.part_weights`): each vertex keeps only its own part's bones and the
   body's.

It fixed the stag's conjoined hind hooves, the giraffe's tail tuft against its hocks (with
`TAIL_TIP=straight`) and the tarantula's palps against its front legs. It is opt-in: where
the labels are wrong it tears skin instead (the scorpion's tail label crept onto its
abdomen beside the hind legs), so render the labels (colour faces by part) before using it
on a new plan.

**Joint rings from the rig** (`rk.joint_rings`, `rig_bird.py` `RINGS=1`): Tonio's three cuts
a joint, at every joint the skeleton has (`rk.rig_joints`: each bone whose head sits on its
parent's tail, so necks of any length, legs, tails and wings), with a wing's feather fans
counted as their arm bone's so the rings run across the whole wing. On the red-tailed hawk
(Meshy's 10k, all eight clips, share of the skin's area): folded 2.70% to 2.36%, crushed
7.86% to 7.77%, stretched 4.43% to 4.49%, for 25% more triangles (10,000 to 12,552), and no
difference to see in the folded wing. As before (Mesh reduction for rigging): rings help a
poor mesh a little. Not on by default.

## Planned

| plan | creatures | notes |
|---|---|---|
| two legs and a tail | birds, T. rex, raptor | a bird adds wings (three bones each, feathers as a fan); flyers need take off, land, soar, flap, dive. **A bird's head is the opposite of a mammal's** (Tonio): it fixes on something, often with one eye rather than both, and holds the head locked in space while the body pitches and yaws (walking, breathing), catching up with quick corrective jerks. That's the head-bob: hold, then thrust. Mammals are more fluid and will lose head tracking, because their eyes can pivot more |
| serpent | snake; the naga's tail under a person's top | a long chain; the wave is procedural, baked |
| fish | shark, tuna (side to side); dolphin, whale (up and down) | a chain along the body, fins as short chains |
| octopus | octopus | a mantle and eight arm chains (spring-like) |
| legs round a body | tarantula, beetle, scorpion, crab | the leg-controls scheme with 6, 8 or 10 legs; gaits as alternating tripods or waves |
| floaters | jellyfish | a bell that pulses, tentacles as chains |
| rider | knight, cowboy | horse and person as two rigs, the person seated on a socket |
