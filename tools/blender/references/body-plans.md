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
a foot's claws can stop one side's trace at the foot (the beetle's).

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
