# Clothing on characters

<!--{"order": 30, "parent": "notes-and-methods"}-->

A character's clothes have to fit every body its sliders can make, and
bodies imported from elsewhere too. They have to bend with every animation
clip without skin showing through, they should be makeable by a user in the
browser (a headset included), and they have to leave in an export that other
engines read. By default nothing is simulated while the game runs, because a
standalone headset cannot afford it.

This page goes through what we tried, in order, and what each taught us. The
live place to try it is the [character builder](/character-builder/), whose
tailor is the scissors on the system bar.

## One binding underneath everything

Every garment, however it is made, ends up as the same kind of binding:
each garment vertex is a weighted point on a triangle of the body plus an
offset, scaled by how far apart two reference points are on the body it is
fitted to (MakeHuman's `.mhclo` format; see [proxy-fit](/proxy-fit/)). Morph
the body and the garment follows, at no cost per body. Skin weights are
borrowed from the body underneath, and skin a garment covers is tucked in
just under it so it cannot show through.

## What we tried

1. **Borrowing garments: MakeHuman's library.** The method worked; the
   content did not. A sweep fitting every garment and hairstyle to 133 bodies
   at the corners of the sliders found that 45 of 131 MakeHuman garments hold
   up on every body, and of all 174 items, 48 are already broken on the default
   body. The red in the sheet below is skin showing through.

   ![The worst fits from the sweep: skin through the garment in red](/notes/clothing/extremes-sheet.jpg)

2. **Bringing your own, through Blender.** A garment goes out as a file with
   the body beside it as a translucent helper, is modelled there, and comes
   back bound to the body by its nearest skin. Hard parts (a buckle, a visor,
   armour) can be kept rigid with a 0 to 1 dial. It works, and stays as the
   escape hatch. Its known weakness: a loose part between two limbs can follow
   the wrong one.

3. **Cutting from the skin (the tailor).** Draw an outline in the front view;
   it becomes a prism through the body, the skin inside it is cut out along
   the outline, pushed out by a thickness, eased across creases and hemmed.
   This is the cheapest and most reliable method we found, and the default.
   Making it good took a series of fixes: cuts round a limb are made square
   to it, a level neckline is cut 15 degrees lower in front, a body's UV seams
   are welded before cutting (a bodysuit went from 649 pieces to 11 loops),
   and the edges are smoothed along the skin (a strapped top's neckline went
   from 24 sharp turns to 5). Still open: between the toes, cloth comes within
   a millimetre of the skin or through it.

4. **Skirts as rings.** At each height a ring goes round the outline of the
   body inside the cut, and each point is bound to the nearest skin on the
   left and the right, blended. On a walking body it crumples: at a 30 degree
   stride, 245 of 2,688 triangles fold and ring edges stretch up to 5.8 times,
   and smoothing the weights only trades folds for skin showing through. The
   conclusion: **linear blend skinning cannot do a skirt.** A skirt point has to
   follow whichever leg pushes it, which is a maximum, and no fixed blend of two
   legs gives a maximum. (The same limit shows in [mesh reduction](/mesh-reduction-for-rigging/):
   some deformations belong to the skinning, not the mesh.)

5. **Real cloth.** A quick test on Jolt's soft bodies hung a knee-length skirt
   that swung and kept the legs out, with the waist pinned by skinned
   constraints and convex hulls per bone as colliders (capsules were thinner
   than the thighs and let them through). It cost 4 to 5 ms a step for about
   1,400 vertices: too much for a headset, fine as a choice a user makes on a
   desktop. Not built yet.

6. **An even surface to cut from.** Bodies from elsewhere can have terrible
   triangles. An isotropic remesh (Botsch and Kobbelt's, [remesh](/remesh/))
   turned one with 7% slivers and edges up to 24 cm into one with none and
   edges under 3.1 cm, in 0.64 s; grading it finer where the body is thin gave
   gloves fingers instead of mittens. An option in the tailor.

7. **Draping.** Flat front and back pieces meshed from the outline, lifted
   onto the body, sewn at the sides, pinned where they touch, and settled with
   position-based dynamics ([cloth-drape](/cloth-drape/)). A dress is about
   3,900 vertices and settles in about three seconds, now in slices so the page
   stays responsive. It has real promise but is too rigid where it leaves the
   body and poor over the hips and upper arms, and between the legs it binds
   to the nearer leg. An option.

8. **The same garment on any body.** A garment cut on one body would land in
   the wrong place on another, because outlines are in metres. A cut now
   records where the drawing body's joints were, and is carried to a new body
   by a thin-plate spline through its joints ([tailor-recipe](/tailor-recipe/)):
   a hem drawn over the knee stays over the knee, within 3 cm, on a tall body, a
   short heavy one and an AI-made mesh.

9. **Sweeps: the direction now.** A garment as a profile along a path: rings
   along a chain of bones, each the outline of the body's slice there plus a
   thickness and an ease ([body-sweep](/body-sweep/)). It rebuilds from whatever
   body wears it, with no binding step and no settling, and UVs come free. This
   is the same rings-round-the-bones idea as the [skeleton-aware cage](/mesh-reduction-for-rigging/).
   The loft is built; it is not yet in the tailor.

## What we learned

- **One binding path** made every other method cheap to add: each new way of
  making a garment only has to produce that binding.
- **Content can fail where the method works.** Measure the library you inherit
  before building on it.
- **Cutting from the skin** is simple, fast and dependable; most garments
  people want are some version of it.
- **Some motion is beyond skinning.** A skirt needs either a deformer that
  pushes it out of the legs or real cloth; springs over keyed clothing (see
  [Springs over clips](/springs-over-clips/)) cover the flutter.

## Open problems, and ideas not yet tried

- **Skirts:** a skirt deformer, carried by the pelvis and pushed out of
  capsules round the legs each frame (cheap, but a plain glTF export would not
  carry it); or rings below the waist and drape above.
- **Draping:** fewer constraints off the body (more settling steps, some
  compression allowed, softer seams).
- **Toes:** cap each row's offset by the clearance along its normal.
- **Cutting:** one relaxed tailoring pose (arms down, legs apart) with the
  binding carrying the cut back to rest; separate back outlines; asymmetric
  outlines; snapping an outline to the body's edge.
- **Looser clothes:** drape a whole garment and then crop it; spring chains for
  droop on long sleeves and ragged hems.
- **Shoes:** lasts as colliders and as the surface a shoe is cut from.
