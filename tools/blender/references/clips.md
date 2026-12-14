# Clips

## The set (Tonio, 2026-12-12)

| everyone | walk, trot, run, idle, rest, attack, bark (the call: bark, roar, hiss, caw), alert, talk, take hit, die |
|---|---|
| flyers add | take off, land, soar, flap, dive |
| swimmers add | a leap out of the water (dolphin), and their own locomotion in place of walk/trot/run |

Basic locomotion comes first: idle, walk, trot, run. The idle is two clips: `idle`, which
breathes, and `idle_look`, which looks round. Together they bring a standing creature to
life (Tonio).

**Bark, talk and the attack bite open the jaw, and Meshy's meshes are made with the mouth
closed:** there is nothing behind the lips. Give each creature a mouth before those clips:
cut the lip line, add a dark cavity, and a tongue and teeth on bigger animals.

## Lying down and getting up

`sleep` loops (curled up tight, breathing). `lie_down` (one circle walked round, then down
onto the chest still bent, onto a hip, curled up) and `get_up` (head first, uncurl, front
up into a sit, hind end last, as a dog gets up) play once; their GLB extras say `once: 1`.

## Attack, take hit, die

One-shot clips (`once: 1`): `attack` (a dog's lunge and bite; a cat's is a forepaw swipe,
baked as `attack` from `pose_attack_swipe`), `take_hit` (from ahead), `die` (ends lying on
its side: hold the last frame). Attack and take hit start and end standing. Lying down ends, and getting up
starts, on the sleep loop's first frame; lying down starts, and getting up ends, on the
standing key (the idle's first frame differs by its own sway, which a cross-fade covers).
Durations before `TEMPO`: lie down 4.4 s, get up 3.5 s, one sleep loop 6 s.

## Locomotion in place

Clips are made in place. The body stays put and the feet slide back at the gait's speed
while they're down. The engine moves the creature, at the speed stored on the action.
That lets one clip play at slightly different speeds and blend with turning.

## Gait numbers (four-legged)

Speed comes from the Froude number, Fr = v² / (g · leg length). Animals of different size
move alike at equal Fr (Alexander), so
- v = sqrt(Fr · g · leg);
- stride ≈ 2.3 · Fr^0.3 · leg.

| gait | Fr | duty (fraction down) | touch-down phases | dog (leg 0.39 m) |
|---|---|---|---|---|
| walk | 0.25 | 0.65 | HL 0, FL .25, HR .5, FR .75 (lateral sequence) | 1.0 m/s, 0.60 s |
| trot | 1.2 | 0.45 | HL+FR 0, HR+FL .5 (diagonal pairs) | 2.2 m/s, 0.43 s |
| run (rotary gallop) | 5.0 | 0.30 | HL 0, HR .1, FR .4, FL .5 | 4.4 m/s, 0.33 s |

The run as first built folds the front paws a little too much and doesn't reach far
enough forward at touch-down.

## References

`images/` holds the references Tonio supplied. They are other people's drawings, kept here
for study and not for publishing.

- **`dog-gallop-reitman.jpg`** (Reitman), a greyhound's gallop in 12 drawings:
  - **The back flexes hugely.** Stretched, the dog is nearly a straight line; gathered, it's
    a ball.
  - **The legs reach and cross.** In the extended flight the forelegs point nearly straight
    ahead and the hind legs straight back. In the gathered flight they cross under the body.
  - The tail streams out and rides with the back. The head stays fairly level and pushes
    forward with the stretch.
- **`dog-walk-skeleton.jpg`**, a walk in 9 drawings with the skeleton drawn in:
  - **Where the joints are:** shoulder and hip high, elbow at the chest line, stifle forward
    at the belly line.
  - **The front paw folds sharply** as it lifts, trailing behind the forearm, then swings
    forward and straightens to land.
  - The feet lift higher than you'd guess; the front paw rises to about the other wrist.
- **Eadweard Muybridge, *Animal Locomotion* (1887):** public domain photo sequences, scanned
  by USC, on Wikimedia Commons as `rbm-QP301M8-1887-NNN`:
  - dogs: 706 trotting, 707 and 710 galloping;
  - cats: 717–720.

  Copies go in `~/Downloads/muybridge/` once fetched. Commons slows clients that don't
  identify themselves, so fetch slowly. Tonio: use Muybridge whenever relevant.

What the gaits took from these:
- `reach` (a leg sweeps back as it lifts, then reaches past its landing and draws back);
- a much bigger gallop flex (26°);
- a back that bows with both ends level;
- a stretch shallower than the curl;
- an early, sharp front-paw fold (`fold_skew`);
- a higher lift;
- a faster run (Fr 10).
