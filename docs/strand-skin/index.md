# strand skin

**A rag, a hem or a loose bandage that swings, cut from the mesh it is part
of.** A strand spring in a rig recipe (see the [rig tool](/rig-tool/)) normally hangs a new
tube from a bone. With `reach` it draws no tube: instead the mesh's own
vertices within `reach` metres of the strand are handed to its joints, so
the cloth that is already there swings.

Each vertex's share goes to the strand by two fades multiplied:

- **across**: whole within half of `reach` of the strand's line, nothing at
  `reach`, smooth between;
- **along**: nothing at the strand's root, whole `fade` metres down it
  (default: its first link), so the rag stays sewn on where it hangs from.

What the strand takes is shared between the two links nearest the vertex
along the strand, and the vertex's own weights keep the rest; the four
largest influences are kept and renormalised.

`strandSkin` is pure: the export (`riggedBodyGlb`) runs it on the body for
every strand with a `reach`.
