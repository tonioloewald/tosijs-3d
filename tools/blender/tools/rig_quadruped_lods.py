# Rig, skin, animate and export a four-legged creature whose levels of detail came from
# remesh_bake.py (`Dog` ~10k, `Body3k` ~3k): landmarks on the 10k, the skeleton, bone heat
# plus torso weights and helper bones, the 3k's weights copied at rest, springs marked as
# bone custom properties (exported as node extras, which tosijs-3d reads), the clips baked,
# and both levels exported.
# usage: Blender -b -P rig_quadruped_lods.py -- lods.blend out_dir name
# writes <out_dir>/<name>-rig-<view>.png, <name>-baked.blend, <name>-rigged-10k.glb and one GLB
# per smaller level (<name>-rigged-3k.glb, or -5k and -1.5k, ...)
#
# The landmarks are rigkit's four-legged ones with two fixes for a stocky body and a raised
# tail (from Antigravity's cat rebuild, Dec 2026, run_cat_ab_clean.py): leg traces capped
# below the brisket and flank so short thick legs never wander into a round belly, and the
# tail tip found as the highest point behind the rump. Its sizes were tuned on a cat 0.335 m
# to the ear; they are scaled by the creature's own head height.
#
# Environment:
#   CLIPS        clip list (default the cat's: walk,trot,run,sneak=sneak_cat,idle,idle_look,
#                attack=attack_swipe,take_hit,die)
#   TAIL_SPRING  stiffness,damping on tail.1 (whole chain) (default 0.97,0.97: on cat v2 0.9,0.93
#                read as floppy and 0.95,0.95 a little springy at the tip)
#   EAR_SPRING   stiffness,damping on each ear (default 0.97,0.93)
#   WHISKERS     1 adds thin whisker rows to both levels (experiments/add_whiskers.py)
#   TAIL_TIP     highest (default: a raised tail), straight (a straight chain from the rump to the lowest
#                point behind the hind legs: a giraffe's tail hanging to its tuft), rearmost (a hanging tail curling up at the end)
#                or lowest (a tail hanging straight down behind the hind legs, a giraffe's: the
#                lowest point on the midline behind the stifles), or short (a stub from the rump:
#                a tail too small to trace, or one fused to the hind legs in the mesh; the red
#                deer stag's and the giraffe's)
#   HIND_TRACE   how far up a hind leg its trace may run, as a share of the ear height (default
#                0.45: a stocky body's thick legs then stop short of its belly); a long-legged
#                animal's hock is higher than that reaches (the stag and giraffe take 0.65; at
#                0.45 their hocks sat at the fetlock and the walk bent the cannon bone)
#   PRIMARIES    with WINGS: how many primaries fan out from the hand (default 3)
#   ROOT_BLEND   with WINGS: the band either side of the wing's root where weights are blended
#                (bk.root_blend; default 0.5 of the body's half width, 0 for none)
#   FOLD         with WINGS: perched (default): the wings fold by their own measured face, fitted to
#                this body (as rig_bird's); old: every bone aimed along bk.FOLD_DIRS
#   FOLD_OPEN    with WINGS: how open the folded wing hangs (bk.FLANK_FIT): 1 (default) as Tonio posed the
#                manticore's, 0 tight along the side; what the fit starts from
#   FOLD_TRIALS  with WINGS: extra tries, moving a few of the fold's settings together, after the search
#                that moves them one by one (default 0; the dragon takes 1200)
#   FOLD_POSES   with WINGS: how many moments of each gait the folded wing is fitted clear of the legs in (4)
#   FOLD_RISE    with WINGS: degrees the wing is held up at the back while it folds (default 40), so it
#                passes over the haunch
#   FOLD_FIX     with WINGS: smoothing passes for the folded wing's corrective shapes (rig_bird's), one
#                pair a level (default 0, none: laid flat along a flank the feathers keep their own
#                shape, and 20 passes shrank them, the pegasus's crushed skin 11% to 31%)
#   WING_THIN    with WINGS: 0 to give the wings everything past the elbows' width, thick or thin
#                (default 1: only where the mesh is a thin sheet, bk.sheet_thickness)
#   WINGS        1: a four-legged body with wings (a pegasus, a dragon, a manticore): wing chains
#                wing.0 (shoulder blade to where the wing leaves the body) … wing.4 (birdkit's
#                leading-edge fit); ground clips keep them folded by WING_FOLD (1 a feathered
#                wing's Z, about 0.5 for a bat's membrane) and WING_DROOP; clips flap and glide
#                tuck the legs; fold and unfold (once) stage the wings in and out (feather or finger
#                fans close the blade, birdkit)
#   HOCK         top: the hock is the end of the hind leg's trace (where the leg widens above it);
#                upper: the hock is the rearmost point of the upper half of the hind leg's trace
#                (a horse's or deer's fetlock sticks out behind the cannon bone, and the default,
#                the rearmost point of the leg, put the hock there)
#   HIND_FOLD    scales every gait's hind fold and lift (a hoofed hind leg swings with its hoof low
#                under the hock; the dog's kicked the horse's cannon bone back level: 0.4)
#   FRONT_FOLD   elbow,wrist: scales how far the forelegs' elbow, and wrist and toes, fold in every
#                gait's swing; FRONT_FOLD_RUN (_WALK, _TROT) for one gait. The dragon's forearm came
#                up level in the run with the paw held out ahead of it (elbow less, wrist more)
#   LEG_TRACE    rings (default): each leg's joints from rings climbing it from a claw or hoof (S.limb);
#                slices: from level slices of the leg (rk.leg_slices), for wide feet with many toes,
#                where the rings follow one toe (the dragon)
#   WRIST        with LEG_TRACE=slices: the wrist's height as a share of the elbow's, for hoofed forelegs,
#                whose knee is half way up (0.55 for the stag); default: where the leg is thinnest
#   WING_HALF    with WINGS: the body's half width at the wings, in metres of the mesh (default: 1.25 of
#                the elbows', or the trunk's own when that is wider; with LEG_TRACE=slices, whose elbows
#                are in the middle of the arms and not beside the ribs, the trunk's own)
#   SPINE_HEIGHT where the spine runs between the belly and the back on the midline (default 0.72; a
#                bear's belly and the ridge behind its shoulders bent better higher, 0.82)
#   TAIL_SWAY    scales every gait's tail sway (a rat's long tail thrashed at 1; 0.4)
#   TAIL_LEVEL   share of the hips' pitch a gait keeps out of the tail (default 0): a long tail held out
#                behind (a dragon's, a manticore's: 0.85) swung with the hips and dived under the ground at a run
#   LOOK         head: idle_look turns only the upper neck and the head (a short neck's lower bones
#                sit in the shoulders: the elephant's look swung its shoulders and twisted the
#                planted forelegs)
#   NECK_BONES   neck bones (default 2, or by length when the neck is over 40% of the body: a
#                giraffe's or a sauropod's), laid down the neck's middle (rk.chain_centreline); every
#                clip's neck turn is then shared along them (rk.spread_neck)
#   WALK_FR      the walk's Froude number (default 0.25, a horse's own walk; its stride 2.3 Fr^0.3 leg
#                lengths): 0.1 for an elephant, which keeps its weight over its feet
#   WALK_DUTY    the share of the walk's cycle a foot is down (default 0.5; 0.6 for a heavy animal)
#   WALK_PHASES  when each foot lands in the walk (HL:0,FL:0.25,HR:0.5,FR:0.75 is the dog's lateral walk;
#                a giraffe's nearly a pace, HL:0,FL:0.12,HR:0.5,FR:0.62)
#   PARTS        1: the rig guides the mesh: each vertex labelled by its nearest bone's part (body, a
#                leg, a wing, the tail, an ear), faces joining two limbs cut (rk.unfuse_parts: a
#                remesh fuses parts standing close), and each vertex weighted only by its own
#                part's bones and the body's (rk.part_weights)
#   LEG_OWN      0: mirror the legs below the girdles too (default 1: each leg's wrist or hock, ball and
#                toe from its own trace, its elbow or stifle its own place fore and aft, so a mesh
#                made mid-stride has every foot bone in its own hoof)
#   SQUARE       0: the clips start from the mesh's own stance (default 1: each pair of legs stood
#                square, the mirror average of the two, rk.square_stance)
#   SQUARE_BIND  0: the skin stays bound to the legs where the mesh stood (default 1: each pair of
#                legs turned to the mirror average of the two before the clips, the mesh with them,
#                and that made the rest pose, rk.square_bind; a giraffe made mid-stride had its
#                right foreleg bound swept back, and the trot's reach pulled it out of shape)
#   GROIN        share of the knee's distance from the middle within which the skin between a pair of
#                legs hangs from the body, by a smoothstep (rk.groin_skin; default 0.7, 0 for none):
#                the giraffe's fused inner thighs stretched 22 times their length in the walk
#   RUMP         cap on a thigh's weight behind the hip and above the knee, the rest to the pelvis
#                (rk.rump_skin; 0.35): the buttock dragged into a sheet when a hind leg swung back
#   TOE_SKIN     0: the toes keep bone heat's weights (default 1: everything ahead of the ball bends with
#                the toe bone, rk.toe_skin; the dragon's two outer right toes stayed flat)
#   EAR_ZMAX     metres: the ears are looked for below this height, and the creature's size
#                measured below it (antlers: the red deer stag's ears end at 1.62 m); with it,
#                everything above it in front of the neck is weighted to the head alone
#   TRACK_HIND   no gait sets the hind feet narrower than this share of their width
#   TRACK_FRONT  the same for the forefeet (a plump body: the walk's 0.6 behind drove the far
#                thigh into the cat's belly)
#   SMOOTH_CLIPS clips whose collapsing skin gets its weights smoothed after baking
#                (rigkit.smooth_collapses; default walk,trot,run; empty for none)
#   SMOOTH       rings,passes of that smoothing (default 2,8): how far round a collapse it reaches
#   RIGKIT_TAIL_CARRIAGE / _CURVE / _SPREAD / _ROOT as in rigkit (the tail's carriage and sway)
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(HERE, '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'experiments'))
import bpy
from mathutils import Matrix, Vector
import rigkit as rk
import birdkit as bk

a = sys.argv[sys.argv.index('--') + 1:]
src, out_dir, name = a[0], a[1], a[2]
os.makedirs(out_dir, exist_ok=True)
pair = lambda k, d: tuple(float(x) for x in os.environ.get(k, d).split(','))
TAIL_SPRING, EAR_SPRING = pair('TAIL_SPRING', '0.97,0.97'), pair('EAR_SPRING', '0.97,0.93')
CLIPS = os.environ.get('CLIPS', 'walk,trot,run,sneak=sneak_cat,idle,idle_look,attack=attack_swipe,take_hit,die')
WINGS = os.environ.get('WINGS') == '1'
WING_FOLD = float(os.environ.get('WING_FOLD', '1.0'))
WING_DROOP = float(os.environ.get('WING_DROOP', '65'))
if os.environ.get('WALK_PHASES'):
    # when each foot lands in the walk, as a share of the cycle: a giraffe walks nearly as a
    # pace (each hind foot lands just before the front foot on its side lifts); the dog's
    # lateral walk sent its long hind legs into its front legs (Tonio: rear legs too far forward)
    rk.GAITS['walk']['phases'] = {k: float(v) for k, v in (kv.split(':') for kv in os.environ['WALK_PHASES'].split(','))}
    print('WALK phases', rk.GAITS['walk']['phases'])
if os.environ.get('WALK_FR') or os.environ.get('WALK_DUTY'):
    # a heavy animal walks slower for its size, with shorter strides and more of its feet down
    # (Tonio on the elephant: they keep their weight over their feet; the brachiosaurus would
    # collapse under its weight): the walk's Froude number (stride 2.3 Fr^0.3 legs) and duty
    rk.GAITS['walk'] = dict(rk.GAITS['walk'], fr=float(os.environ.get('WALK_FR', rk.GAITS['walk']['fr'])),
                            duty=float(os.environ.get('WALK_DUTY', rk.GAITS['walk']['duty'])))
    print('WALK fr', rk.GAITS['walk']['fr'], 'duty', rk.GAITS['walk']['duty'])
if os.environ.get('TAIL_SWAY'):
    # a long thin tail (a rat's) thrashed at the dog's sway
    for g in rk.GAITS.values():
        if 'tail' in g:
            g['tail'] = g['tail'] * float(os.environ['TAIL_SWAY'])
if os.environ.get('HIND_FOLD'):
    # a hoofed hind leg swings with its hoof low under the hock (Muybridge's walking horse);
    # the dog's fold and lift kicked the cannon bone back level
    hf = float(os.environ['HIND_FOLD'])
    for g in rk.GAITS.values():
        if 'fold' in g:
            g['fold'] = (g['fold'][0], g['fold'][1] * hf)
        if 'lift' in g:
            g['lift'] = (g['lift'][0], g['lift'][1] * hf)
    print('HIND_FOLD', hf)
for gait, g in rk.GAITS.items():
    # the same for the forelegs' key poses: how far the elbow, and the wrist and toes, fold in the swing
    ff = os.environ.get(f'FRONT_FOLD_{gait.upper()}', os.environ.get('FRONT_FOLD'))
    if ff and g.get('front_keys'):
        fe, fw = (float(x) for x in (ff.split(',') if ',' in ff else (ff, ff)))
        fk = g['front_keys']
        g['front_keys'] = dict(fk, elbow=fk['elbow'] * fe, fold=fk['fold'] * fw, digit=fk['digit'] * fw)
        print('FRONT_FOLD', gait, fe, fw)
for key, which in (('TRACK_HIND', 'track_hind'), ('TRACK_FRONT', 'track')):
    if os.environ.get(key):
        floor = float(os.environ[key])
        for g in rk.GAITS.values():
            if which == 'track_hind':
                g['track_hind'] = max(g.get('track_hind', g.get('track', 1.0)), floor)
            else:
                g['track'] = max(g.get('track', 1.0), floor)
        print('TRACK floor', which, floor)

bpy.ops.wm.open_mainfile(filepath=src)
low = bpy.data.objects['Dog']
# the smaller levels remesh_bake made (Body3k, or Body5k and Body1.5k, ...), largest first
smaller = sorted((o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Body')), key=lambda o: -len(o.data.polygons))
for o in smaller:
    o.hide_viewport = True; o.hide_render = True
for o in [low] + smaller:
    gone = rk.drop_islands(o)
    if gone:
        print('ISLANDS dropped', o.name, gone, 'vertices')

# ---- landmarks (rigkit's four-legged, with the stocky-body and raised-tail fixes)
S = rk.Surface(low)
EAR_ZMAX = float(os.environ['EAR_ZMAX']) if os.environ.get('EAR_ZMAX') else float('inf')
HIND_TRACE = float(os.environ.get('HIND_TRACE', '0.45'))
HOCK = os.environ.get('HOCK', 'rearmost')
SPINE_HEIGHT = float(os.environ.get('SPINE_HEIGHT', '0.72'))
lo = Vector((min(p.x for p in S.co), min(p.y for p in S.co), 0))
hi = Vector((max(p.x for p in S.co), max(p.y for p in S.co), max(p.z for p in S.co)))
k = max(p.z for p in S.co if p.y < (lo.y + hi.y) / 2 and p.z < EAR_ZMAX) / 0.335   # 1 for a cat 0.335 m to the ear
body_hi_z = max(p.z for p in S.co if p.y < 0.12 * k and p.z < EAR_ZMAX)              # ear-top height, the tail left out
rump_y = max(p.y for p in S.co if abs(p.x) < 0.04 * k and 0.10 * k < p.z < 0.22 * k)
paws = rk.find_paws(S, lo, Vector((hi.x, hi.y, body_hi_z)))
if rump_y > hi.y - 0.05 * (hi.y - lo.y):
    # a tail held straight out behind lies at the rump's own height, and its tip was taken for the
    # rump: the manticore's pelvis bone ran the length of its tail, which then never moved. The
    # rump is where the body narrows to a tail: the rearmost slab over half as wide as the hips
    at_y = lambda y: [abs(p.x) for p in S.co if abs(p.y - y) < 0.02 * k and 0.10 * k < p.z < 0.24 * k]
    hind = (paws['hind', 'L'], paws['hind', 'R'])
    y0 = sum((S.co[i] if isinstance(i, int) else i).y for i in hind) / 2
    hips = max(at_y(y0) or [0.04 * k])
    step = 0.02 * k
    y = y0
    while y < hi.y and max(at_y(y + step) or [0]) > 0.5 * hips:
        y += step
    print(f'RUMP the tail reached it: {rump_y:.3f} -> {y:.3f} (hips {hips:.3f} m either side)')
    rump_y = y
nose_pt = S.co[S.extreme(1, -1)]
L_body = rump_y - nose_pt.y
print(f'size k={k:.3f} body_hi_z={body_hi_z:.4f} nose_y={nose_pt.y:.4f} rump_y={rump_y:.4f} L_body={L_body:.4f}')
P = {}
for side in 'LR':
    for end in ('front', 'hind'):
        tip = paws[end, side]
        cap = HIND_TRACE if end == 'hind' else 0.45
        line, _stop = S.limb(tip, max_len=cap * body_hi_z, stop_growth=1.6)   # capped: stop at the elbow/stifle, not the belly
        pts = [c for c, r in line]
        paw = pts[0]
        toe = S.co[S.extreme(1, -1, lambda p: (p - paw).length < 0.12 * body_hi_z and p.z < 0.04 * body_hi_z)]
        ball = next((c for c in pts if c.z > 0.035 * body_hi_z), pts[1])
        top = pts[-1]
        if end == 'front':
            P[f'toe_tip.F.{side}'] = toe
            P[f'paw.F.{side}'] = ball
            P[f'wrist.{side}'] = next((c for c in pts if c.z > 0.30 * top.z), pts[min(2, len(pts) - 1)])
            P[f'elbow.{side}'] = Vector((top.x, min(top.y, paw.y + 0.035 * k), top.z))
        else:
            low_pts = [c for c in pts if 0.12 * top.z < c.z < 0.85 * top.z] or pts
            if HOCK == 'upper':
                # a hoofed leg's fetlock sticks out behind the cannon bone: look for the hock
                # (the leg's rearmost bend) only in the upper half of the trace
                low_pts = [c for c in pts if c.z > 0.45 * top.z] or low_pts
            P[f'toe_tip.H.{side}'] = toe
            P[f'paw.H.{side}'] = ball
            P[f'hock.{side}'] = max(low_pts, key=lambda c: c.y)
            P[f'_htrace.{side}'] = pts
            if HOCK == 'top':
                # the trace stopped where the leg widens above the hock: its end is the hock
                P[f'hock.{side}'] = pts[-1]
            print(f'HIND {side}: trace {len(pts)} rings to z {top.z:.3f} (stop {_stop}), hock z {P[f"hock.{side}"].z:.3f}, paw z {paw.z:.3f}')
            P[f'stifle.{side}'] = Vector((top.x, max(top.y, paw.y - 0.045 * k), top.z))
SLICES = os.environ.get('LEG_TRACE', 'rings') == 'slices'
WRIST = float(os.environ.get('WRIST', '0'))
if SLICES:
    # a wide foot with many toes: the joints from level slices of the leg (rk.leg_slices), not from
    # rings climbing it from one claw tip
    for side in 'LR':
        for end, F, jlow, jmid in (('front', 'F', 'wrist', 'elbow'), ('hind', 'H', 'hock', 'stifle')):
            sl = rk.leg_slices(S, paws[end, side], 0.6 * body_hi_z)
            m = rk.slice_landmarks(S, sl, end == 'front')
            P[f'toe_tip.{F}.{side}'], P[f'paw.{F}.{side}'], P[f'{jlow}.{side}'], P[f'{jmid}.{side}'] = m['toe'], m['ball'], m['low'], m['mid']
            if end == 'front' and WRIST:
                # a hoofed foreleg is thinnest just above its fetlock, which is where the slices put
                # the wrist; its knee is half way up, and that is what folds
                P[f'wrist.{side}'] = min(sl, key=lambda d: abs(d['z'] - WRIST * m['mid'].z))['c'].copy()
            if end == 'hind':
                # the leg's middle all the way up, so a leg whose hock was missed can be given the
                # other's, at the same share of its length (just the ball and the hock found here put
                # it back where it was: the stag's left hock, taken for its fetlock mid-stride, came
                # out behind its rump and the haunch tore open)
                P[f'_htrace.{side}'] = [m['ball']] + [d['c'] for d in sl if d['z'] > m['ball'].z]
            print(f'SLICES {end} {side}: {len(sl)} to z {sl[-1]["z"]:.3f}', {n: tuple(round(x, 3) for x in v) for n, v in m.items()})
front_y = (P['elbow.L'].y + P['elbow.R'].y) / 2
hind_y = (P['stifle.L'].y + P['stifle.R'].y) / 2


def spine_at(y):
    tb = rk.midline_profile(S, y)
    return Vector((0, y, tb[0] + SPINE_HEIGHT * (tb[1] - tb[0]))) if tb else None


withers = rk.midline_profile(S, front_y)
croup = rk.midline_profile(S, hind_y)
W = withers[1]
brisket = rk.midline_profile(S, front_y - 0.02 * L_body)[0]
flank = rk.midline_profile(S, hind_y - 0.10 * L_body)[0]
for side in 'LR':
    e0, s0 = P[f'elbow.{side}'], P[f'stifle.{side}']
    e = Vector((e0.x, e0.y, max(e0.z, brisket + 0.05 * W)))
    s = Vector((s0.x, s0.y - 0.02 * L_body, max(s0.z, flank + 0.06 * W)))
    P[f'elbow.{side}'], P[f'stifle.{side}'] = e, s
    P[f'shoulder.{side}'] = Vector((e.x * 0.90, e.y - 0.07 * L_body, e.z + 0.55 * (W - e.z)))
    P[f'scapula.{side}'] = Vector((e.x * 0.48, e.y + 0.04 * L_body, 0.94 * W))
    P[f'hip.{side}'] = Vector((s.x * 0.82, s.y + 0.09 * L_body, s.z + 0.78 * (croup[1] - s.z)))
# a hind leg rested or cocked in the mesh (one side unlike the other) put that side's
# "rearmost point" elsewhere (the saddled horse's left on its fetlock, 0.23 m against the
# right's 0.49; the elephant's and brachiosaurus's left hocks lower than their right), and
# mirroring then fitted neither leg: the mirrored bones missed the cocked leg's own mesh
# (Tonio: "left rear foot rig issue"). When the two disagree, the higher hock is taken as
# the anatomy (a fetlock is lower than a hock), placed the same share up the other leg's own
# trace, and the hind feet are NOT mirrored, so each leg's bones follow its own mesh
ASYM_HIND = False
hl, hr = P['hock.L'], P['hock.R']
if abs(hl.z - hr.z) > 0.25 * max(hl.z, hr.z):
    good = 'L' if hl.z > hr.z else 'R'
    other = 'R' if good == 'L' else 'L'
    gp, op = P[f'_htrace.{good}'], P[f'_htrace.{other}']
    seg = lambda q: sum((q[i + 1] - q[i]).length for i in range(len(q) - 1))
    gi = min(range(len(gp)), key=lambda i: (gp[i] - P[f'hock.{good}']).length)
    share = seg(gp[:gi + 1]) / max(seg(gp), 1e-9)
    P[f'hock.{other}'] = rk.along(op, share)
    ASYM_HIND = True
    print(f'HOCK sides disagreed ({hl.z:.3f}, {hr.z:.3f}): {good} taken, {share:.2f} up each leg\'s own trace; hind feet not mirrored')
# the hind ball of the foot just above the sole: 12% of the way up to the hock. A share of the
# body's height put the brachiosaurus's left ball a metre off the ground (its sparse trace's
# first point above 0.035 of 12 m), and its toe bone ran diagonally down to the ground
for side in 'LR':
    pts = P[f'_htrace.{side}']
    hz, pz = P[f'hock.{side}'].z, pts[0].z
    want_z = pz + 0.12 * (hz - pz)
    below = [c for c in pts if c.z < hz] or pts
    if not SLICES:
        P[f'paw.H.{side}'] = min(below, key=lambda c: abs(c.z - want_z)).copy()
P['pelvis'] = spine_at(hind_y + 0.04 * L_body)
P['chest'] = spine_at(front_y + 0.08 * L_body)
# the tail: its tip is the highest point behind the rump (a raised tail, the cat v2's), or with
# TAIL_TIP=rearmost the rearmost point near the midline (a hanging tail that curls up at the end,
# a tiger's: the highest point behind the rump is then its root), traced down the tube
if os.environ.get('TAIL_TIP') == 'rearmost':
    tail_tip_idx = S.extreme(1, 1, lambda p: abs(p.x) < 0.25 * (hi.x - lo.x))
elif os.environ.get('TAIL_TIP') == 'lowest':
    # on the midline (well inside the hind legs) behind the stifles, off the ground
    sx = 0.35 * min(abs(P['stifle.L'].x), abs(P['stifle.R'].x))
    tail_tip_idx = S.lowest(lambda p: abs(p.x) < sx and p.y > hind_y and p.z > 0.05 * body_hi_z)
else:
    tail_tip_idx = S.highest(lambda p: abs(p.x) < 0.04 * k and p.y > rump_y - 0.02 * k)
tline, _ = S.limb(tail_tip_idx, stop_growth=2.2, max_len=0.45 * k)
tline = [c for c, r in tline]
tail_root_target = Vector((0, rump_y - 0.02 * k, croup[1] * 0.92))
if os.environ.get('TAIL_TIP') == 'straight':
    # a tail that hangs straight to a tuft by the hocks (a giraffe's): a straight chain from
    # the rump to the lowest point behind the hind legs, not traced (the fused mesh led a trace
    # into the legs); with PARTS the tuft is then the tail's, cut free of the legs
    sx = 0.35 * min(abs(P['stifle.L'].x), abs(P['stifle.R'].x))
    tip_i = S.lowest(lambda p: abs(p.x) < sx and p.y > hind_y and p.z > 0.05 * body_hi_z)
    tline = [S.co[tip_i].copy(), tail_root_target]
elif os.environ.get('TAIL_TIP') == 'short':
    # a short stub down and back from the rump, for a tail too small to trace (a deer's) or
    # one that touches the hind legs in the mesh (a giraffe's): a traced chain wandered into
    # the legs and the walk tore sheets of skin between them; what hangs below the stub
    # follows the legs instead
    stub = 0.10 * L_body
    tline = [tail_root_target + Vector((0, 0.7 * stub, -0.7 * stub)), tail_root_target]
if tline:
    j = min(range(len(tline)), key=lambda i: (tline[i] - tail_root_target).length)
    tline = tline[:j + 1]
if len(tline) > 3:
    root = tline[-1].copy()
    tline = list(reversed(rk.tube_centreline(S.co, list(reversed(tline)), 24, fix_root=False, normals=S.no)))
    # past the tail's root the fit has no tube to follow and wanders: the giant zombie rat's went on
    # down between its hind legs, so its first tail bone started at knee height, held the skin there
    # and swung the tail 60 cm into the ground. Straying from where the trace ended, it is cut there
    astray = (tline[-1] - root).length
    if astray > 0.08 * L_body:
        j = min(range(3, len(tline)), key=lambda i: (tline[i] - root).length)
        print(f'TAIL the fit strayed {astray:.3f} m from the traced root: {len(tline) - j - 1} points cut')
        tline = tline[:j + 1]
P['tail_tip'] = tline[0] if tline else S.co[tail_tip_idx]
P['tail_base'] = tline[-1] if tline else tail_root_target
P['_tail'] = tline
for side, sx in (('L', 1), ('R', -1)):
    # with wings, the ears are well ahead of the shoulders, where a raised wing is not
    ear_y = front_y - (0.1 * L_body if WINGS else 0.0)
    tip = S.highest(lambda p: p.x * sx > 0.005 * k and p.y < ear_y and p.z < EAR_ZMAX)
    eline, _ = S.limb(tip, max_len=0.3 * body_hi_z)
    P[f'ear_tip.{side}'] = S.co[tip]
    P[f'ear_base.{side}'] = eline[-1][0]
P['nose'] = nose_pt
ear_mid = (P['ear_base.L'] + P['ear_base.R']) / 2
hl = ear_mid.y - P['nose'].y
P['skull'] = Vector((0, ear_mid.y + 0.15 * hl, ear_mid.z - 0.45 * hl))
chin = S.lowest(lambda p: abs(p.x) < 0.25 * hl and p.y < P['nose'].y + 0.5 * hl and p.z > P['nose'].z - 0.65 * hl)
P['chin'] = S.co[chin]
P['jaw_hinge'] = Vector((0, ear_mid.y - 0.1 * hl, P['chin'].z + 0.35 * (P['nose'].z - P['chin'].z)))
P['neck_base'] = Vector((0, front_y - 0.03 * L_body, spine_at(front_y).z + 0.04 * W))
P['neck_mid'] = (P['neck_base'] + P['skull']) / 2
# a hind leg posed unlike the other keeps its whole chain (stifle, hock, ball, toe) from its own
# trace; only the hips are shared. Mirroring the stifle while keeping the foot left the
# elephant's left shin running back from a mirrored knee to its own hock, fitting neither
HIND_OWN = {k: P[k].copy() for k in P if ASYM_HIND and isinstance(P[k], Vector) and k.split('.')[0] in ('hock', 'stifle', 'toe_tip') and (k.startswith('toe_tip.H.') or not k.startswith('toe_tip'))}
HIND_OWN.update({k: P[k].copy() for k in P if ASYM_HIND and k.startswith('paw.H.')})
# every leg keeps its own chain below the girdle (wrist or hock, ball, toe), and its elbow or
# stifle its own place fore and aft: a mesh made mid-stride had its front legs mirrored into
# one place between the two, and the right front foot bone stood 27 cm from its hoof on the
# giraffe, 13 on the stag, 15 on the horse, 1.35 m on the brachiosaurus (Tonio: the right
# front hoof not attached). The shoulders, shoulder blades and hips stay mirrored (symmetry
# first; the feet are contacts, taken from the mesh). LEG_OWN=0 mirrors as before.
LEG_OWN = os.environ.get('LEG_OWN', '1') == '1'
OWN_LOW = {k: P[k].copy() for k in P if LEG_OWN and isinstance(P[k], Vector) and k.rsplit('.', 1)[0] in ('wrist', 'hock', 'paw.F', 'paw.H', 'toe_tip.F', 'toe_tip.H')}
OWN_Y = {k: P[k].y for k in P if LEG_OWN and isinstance(P[k], Vector) and k.rsplit('.', 1)[0] in ('elbow', 'stifle')}
P = rk.symmetrise(P)
if tline:
    # a tail made curving to one side ends where it ends: its tip put back on the middle, the
    # dragon's last two tail bones doubled back 1.6 m to the centre line and carried no skin
    P['tail_tip'] = tline[0].copy()
P.update(OWN_LOW)
for k, y in OWN_Y.items():
    P[k] = Vector((P[k].x, y, P[k].z))
P.update(HIND_OWN)
# one set of bone lengths a pair, each leg on its own hoof (rk.even_legs); the hind lengths from
# the leg whose hock was found, when the two disagreed
if LEG_OWN:
    print('EVEN legs: lengths', rk.even_legs(P, {'H': good} if ASYM_HIND else None))

# a long neck (a giraffe's, a sauropod's) gets a chain down its own middle: NECK_BONES, or by its
# length when it is over 40% of the body; two bones bent it at two hinges
neck_len = (P['skull'] - P['neck_base']).length
ratio = neck_len / max(L_body, 1e-6)
NECK_N = int(os.environ['NECK_BONES']) if os.environ.get('NECK_BONES') else (2 if ratio < 0.4 else max(4, min(10, round(16 * ratio))))
if NECK_N > 2:
    P['_neck_pts'] = rk.chain_centreline(S.co, [P['neck_base'], P['neck_mid'], P['skull']], NECK_N)
print(f'NECK {neck_len:.3f} m ({ratio:.2f} of the body): {NECK_N} bones')
rig = rk.build_quadruped(P)
if WINGS:
    bk.PRIMARIES = int(os.environ.get('PRIMARIES', bk.PRIMARIES))
    WINGP = bk.quad_wing_points(S, P, front_y, W, brisket, L_body, half=float(os.environ.get('WING_HALF', '0')) or (bk.trunk_half(S, front_y, hind_y, brisket, W) if SLICES else None))
    print(f'WING half width {WINGP["half"]:.3f} (trunk {bk.trunk_half(S, front_y, hind_y, brisket, W):.3f}, elbows {abs(P["elbow.L"].x):.3f})')
    print('WINGS', bk.add_wing_bones(rig, WINGP, P))
tb = [rig.data.bones[f'tail.{i}'] for i in range(1, 7)]
turns = [round(math.degrees((x.tail_local - x.head_local).angle(y.tail_local - y.head_local)), 1) for x, y in zip(tb, tb[1:])]
print('TAIL turns between bones (deg):', turns)
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'{name}-rig-{view}.png'), view=view, size=720, xray=True, armature=rig)
bpy.context.scene.display.shading.show_xray = False

# ---- parts from the rig (PARTS=1): faces joining two limbs cut, so the skin is not conjoined
PARTS = os.environ.get('PARTS') == '1'
if PARTS:
    for o in [low] + smaller:
        o.hide_viewport = False
        print('PARTS unfused', o.name, rk.unfuse_parts(o, rig), 'faces')
        if o is not low:
            o.hide_viewport = True
# ---- skin the 10k (the 3k copies it after the clips and the smoothing)
rep = rk.skin(low, rig)
rk.torso_skin(low, rig)
if EAR_ZMAX < float('inf'):
    # antlers (or anything else above the ears, in front of the neck) ride on the head alone:
    # bone heat hands them to the ears and the neck, and they flop with an ear's twitch
    vg = low.vertex_groups
    head = vg['head']
    high = {v.index for v in low.data.vertices if (low.matrix_world @ v.co).z > EAR_ZMAX}
    rigid = {i for i in high if (low.matrix_world @ low.data.vertices[i].co).y < P['neck_base'].y}
    if not WINGS:
        # and what is joined to them up there: the stag's antlers sweep back over the neck, and their
        # hindmost tines stayed with the ears and flopped at every step
        link = {}
        for e in low.data.edges:
            i, j = e.vertices
            if i in high and j in high:
                link.setdefault(i, []).append(j); link.setdefault(j, []).append(i)
        todo = list(rigid)
        while todo:
            for j in link.get(todo.pop(), ()):
                if j not in rigid:
                    rigid.add(j); todo.append(j)
    rigid = sorted(rigid)
    for g in vg:
        if g.name != 'head':
            g.remove(rigid)
    head.add(rigid, 1.0, 'REPLACE')
    print('RIGID head above', EAR_ZMAX, len(rigid), 'vertices')
if WINGS:
    # the body's half width as bk.quad_wing_points found it
    wing_half = WINGP['half']
    # only where the mesh is a thin sheet (bk.sheet_thickness, as for birds): a lion's shoulders
    # bulge past the elbows' width, went to the tertial fan bone alone, and tore from the foreleg
    # 42 times (the manticore, once its elbows were evened in)
    thin = bk.sheet_thickness(low) if os.environ.get('WING_THIN', '1') == '1' else None
    print('WING weights', bk.wing_weights(low, rig, wing_half, brisket, chain=('wing.0',) + bk.QUAD_WING, thin=thin), 'vertices given to the wings alone (half width', round(wing_half, 3), ')')
    if float(os.environ.get('ROOT_BLEND', '0.5')) > 0:
        print('WING root blended', bk.root_blend(low, wing_half, brisket, band=float(os.environ.get('ROOT_BLEND', '0.5')), wing=('wing',)), 'vertices')
    if os.environ.get('FOLD', 'perched') == 'perched':
        # as rig_bird: the fold goes by the wing's own upper face, its feathers on the feather bones
        print('WING pitched back', bk.wing_faces(rig, low, groups=bk.QUAD_FACES), 'degrees at the arm, forearm and hand')
        print('WING feathers', bk.feather_weights(low, rig, arms=(('wing.2', 'sec'), ('wing.3', 'pri'))), 'vertices from the arm to the feather bones')
        print('FOLD perched', bk.fold_targets(body=low, rig=rig, wing=bk.QUAD_WING))
if PARTS:
    print('PARTS weights', rk.part_weights(low, rig), 'vertices kept to their own part')
# the skin between each pair of legs, near the middle, hangs from the body (rk.groin_skin);
# GROIN=0 for none, GROIN_FRONT the forelegs' own share
GROIN_FRONT = float(os.environ['GROIN_FRONT']) if os.environ.get('GROIN_FRONT') else None
if float(os.environ.get('GROIN', '0.7')) > 0:
    print('GROIN', rk.groin_skin(low, rig, share=float(os.environ.get('GROIN', '0.7')), front=GROIN_FRONT), 'vertices between the legs eased onto the body')
if os.environ.get('RUMP'):
    print('RUMP', rk.rump_skin(low, rig, cap=float(os.environ['RUMP'])), 'vertices behind the hips eased onto the pelvis')
if os.environ.get('TOE_SKIN', '1') == '1':
    print('TOES', rk.toe_skin(low, rig), 'vertices ahead of the ball given to the toe bone')
# each pair of legs bound in one mirrored pose, the mesh turned with it (rk.square_bind): a mesh
# made mid-stride bound one leg swept back and its twin forward, and the same reach then pulled
# the swept-back one out of shape; SQUARE_BIND=0 keeps the mesh's own
if os.environ.get('SQUARE_BIND', '1') == '1':
    print('SQUARE bind: bones turned (deg)', rk.square_bind(rig, low, smaller))
    # turned, the legs reach a little lower than the mesh stood (the dragon's feet 9 cm under the
    # ground): the new rest pose is set down on it again
    sunk = -min((low.matrix_world @ v.co).z for v in low.data.vertices)
    if abs(sunk) > 1e-4:
        up = Matrix.Translation((0, 0, sunk))
        rig.data.transform(up)
        for o in [low] + smaller:
            o.data.transform(up)
        bpy.context.view_layer.update()
        print(f'GROUND the bind raised {sunk:.4f} m')
rk.add_helpers(rig, low)
C = rk.leg_controls(rig)
# every clip starts from and steps about a square stance, the pairs' mirror average, not a
# mesh's mid-stride pose (rk.square_stance); SQUARE=0 keeps the mesh's own
if os.environ.get('SQUARE', '1') == '1':
    print('SQUARE stance: the left legs moved', rk.square_stance(C, rig))
    print('POLES angle, knee error:', {k: (c['pole_angle'], round(c['pole_error'], 3)) for k, c in C.items()})
print('SKIN 10k: unweighted', rep['unweighted'], 'max influences', rep['max_influences'])

# ---- clips
leg = sum(c['length'] for c in C.values()) / 4
if WINGS and rig.get('fold_tip') is not None:
    # on the skin and the stance as they end up, and clear of the hind legs as they walk and run
    def _gait(kind, t, T):
        return lambda: rk.pose_gait(rig, C, kind, t, T)
    FOLD_POSES = int(os.environ.get('FOLD_POSES', '4'))  # moments of each gait the wings must clear the legs in
    bk.FOLD_OPEN = float(os.environ.get('FOLD_OPEN', bk.FOLD_OPEN))
    steps = [_gait(kind, t, rk.gait_timing(kind, leg)) for kind in ('walk', 'trot', 'run') if kind in CLIPS.split(',') for t in (i / FOLD_POSES for i in range(FOLD_POSES))]
    if 'attack' in CLIPS.split(','):
        steps += [lambda t=t: rk.pose_attack(rig, C, t) for t in (0.2, 0.32)]
    print('FOLD fitted', bk.fit_flank(rig, low, bk.QUAD_WING, poses=steps, trials=int(os.environ.get('FOLD_TRIALS', '0'))))
    rig['fold_lay'] = 1  # laid flat on the way down (bk._laid_fold), held up at the back over the haunch
    rig['fold_rise'] = float(os.environ.get('FOLD_RISE', '40'))
    rk.reset_pose(rig)
    rk.stand_still(C)
POSES = {
    'idle': (rk.pose_idle, round(120 * rk.TEMPO), True),
    'idle_look': ((lambda r, c, t: (rk.pose_idle(r, c, (t * 1.5) % 1.0), rk.layer_look(r, t, size=1.0)))
                  if os.environ.get('LOOK') == 'head' else rk.pose_idle_look, round(180 * rk.TEMPO), True),
    'attack_swipe': (rk.pose_attack_swipe, round(rk.ATTACK_SECONDS['swipe'] * 30 * rk.TEMPO), False),
    'attack': (rk.pose_attack, round(rk.ATTACK_SECONDS['bite'] * 30 * rk.TEMPO), False),
    'take_hit': (rk.pose_take_hit, round(rk.TAKE_HIT_SECONDS * 30 * rk.TEMPO), False),
    'die': (rk.pose_die, round(rk.DIE_SECONDS * 30 * rk.TEMPO), False),
}
actions = []
WING_NAMES = [f'wing.{i}.{s}' for i in range(5) for s in 'LR'] if WINGS else []


def folded(fn):
    """On the ground a winged body keeps its wings folded (WING_FOLD: 1 a feathered wing's
    Z against the side, less for a bat's membrane, which crumples folded flat)."""
    if not WINGS:
        return fn
    def f(r, c, t):
        fn(r, c, t)
        for nm in WING_NAMES:
            r.pose.bones[nm].rotation_mode = 'QUATERNION'
            r.pose.bones[nm].rotation_quaternion = (1, 0, 0, 0)
        bk.fold_wings(r, WING_FOLD, WING_DROOP, bones=bk.QUAD_WING)
    return f


span = (max(p.x for p in S.co) - min(p.x for p in S.co))
_bake = rk.bake_clip


TAIL_LEVEL = float(os.environ.get('TAIL_LEVEL', '0'))
GAIT_NAMES = [c.split('=')[0] for c in CLIPS.split(',') if c.split('=')[-1] in rk.GAITS]


def level_tail(r):
    """A long tail held out behind stays near level while the hips pitch under it (TAIL_LEVEL)"""
    bpy.context.view_layer.update()
    p = r.pose.bones['tail.1']
    pitch = lambda d: math.degrees(math.atan2(d.z, math.hypot(d.x, d.y)))
    rk.world_rotation(p, (1, 0, 0), -TAIL_LEVEL * (pitch(p.tail - p.head) - pitch(p.bone.tail_local - p.bone.head_local)), add=True)


def _spread_bake(rig_, C_, name_, n_, fn_, **kw):
    """every clip's neck turn shared down a long neck (rk.spread_neck) after its pose, and a gait's
    long tail kept near level"""
    level = TAIL_LEVEL > 0 and name_ in GAIT_NAMES
    return _bake(rig_, C_, name_, n_, lambda r, c, t: (fn_(r, c, t), rk.spread_neck(r), level and level_tail(r)), **kw)


rk.bake_clip = _spread_bake
for clip in CLIPS.split(','):
    cname, kind = clip.split('=')[0], clip.split('=')[-1]
    if kind in ('fold', 'unfold') and WINGS:
        fn = bk.pose_fold if kind == 'fold' else bk.pose_unfold
        actions.append(rk.bake_clip(rig, C, cname, 30, lambda r, c, t, fn=fn: fn(r, c, t, bones=bk.QUAD_WING), loop=False, speed=0.0))
    elif kind == 'flap':
        beat = bk.flap_hz(span)
        actions.append(rk.bake_clip(rig, C, cname, max(8, round(30 / beat)), bk.pose_quad_flap, speed=round(1.6 * math.sqrt(9.81 * span), 2)))
    elif kind == 'glide':
        actions.append(rk.bake_clip(rig, C, cname, 180, bk.pose_quad_glide, speed=round(2.0 * math.sqrt(9.81 * span), 2)))
    elif kind in POSES:
        fn, n, loop = POSES[kind]
        actions.append(rk.bake_clip(rig, C, cname, n, folded(fn), loop=loop, speed=0.0))
    else:
        T = rk.gait_timing(kind, leg)
        actions.append(rk.bake_clip(rig, C, cname, T['frames'], folded(lambda r, c, t, kind=kind, T=T: rk.pose_gait(r, c, kind, t, T)), speed=round(T['speed'], 3)))
print('BAKED', [x.name for x in actions])
rk.strip_controls(rig, C)

# ---- weights smoothed where the gaits collapse the skin (weights do not change the clips),
# then the 3k's copied from the 10k at rest, then whiskers and springs
SMOOTH = tuple(int(x) for x in os.environ.get('SMOOTH', '2,8').split(','))
smooth = [x for x in actions if x.name in os.environ.get('SMOOTH_CLIPS', 'walk,trot,run').split(',')]
if smooth:
    print('SMOOTHED', rk.smooth_collapses(low, rig, smooth, rings=SMOOTH[0], repeat=SMOOTH[1]), 'vertices, from', [x.name for x in smooth])
    if PARTS:
        # smoothing blurs weights across the crotch from one leg to the other: the stag's 10k came
        # out with 122 vertices weighted to both hind legs (rig_audit CROSS), the sheet between
        # its hooves; the parts are kept again after it, as the smaller levels' already were
        print('PARTS weights after smoothing', rk.part_weights(low, rig))
    if float(os.environ.get('GROIN', '0.7')) > 0:
        print('GROIN after smoothing', rk.groin_skin(low, rig, share=float(os.environ.get('GROIN', '0.7')), front=GROIN_FRONT))
for o in smaller:
    o.hide_viewport = False
    print('SKIN', o.name, 'unweighted', rk.transfer_skin(low, o, rig)['unweighted'])
    if PARTS:
        print('PARTS weights', o.name, rk.part_weights(o, rig))
    o.hide_viewport = True
if os.environ.get('WHISKERS') == '1':
    from add_whiskers import add_whiskers
    for m in [low] + smaller:
        m.hide_viewport = False
        print('WHISKERS', m.name, add_whiskers(rig, m))
    for o in smaller:
        o.hide_viewport = True
# the folded wings' skin smoothed by corrective shapes, each level its own (as rig_bird's FOLD_FIX)
FOLD_FIX = int(os.environ.get('FOLD_FIX', '0')) if WINGS and rig.get('fold_tip') is not None else 0
ref = next((x for x in actions if x.name == 'idle'), None)
FOLD_WEIGHTS = {}
if FOLD_FIX > 0 and ref is not None:
    for o in [low] + smaller:
        o.hide_viewport = False
        print('FOLD corrective', o.name, bk.fold_corrective(o, rig, ref, iters=FOLD_FIX, wing=bk.QUAD_WING), 'vertices')
        FOLD_WEIGHTS[o.name] = bk.key_fold(o, rig, ref, actions, bones=bk.QUAD_WING[:3])
        o.hide_viewport = o is not low
rig.data.bones['tail.1']['spring'], rig.data.bones['tail.1']['springDamping'] = TAIL_SPRING
for s in 'LR':
    rig.data.bones[f'ear.{s}.1']['spring'], rig.data.bones[f'ear.{s}.1']['springDamping'] = EAR_SPRING
print('SPRINGS tail', TAIL_SPRING, 'ears', EAR_SPRING)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}-baked.blend'))


def export(mesh_obj, filename):
    path = os.path.join(out_dir, filename)
    if rig.animation_data is None:
        rig.animation_data_create()
    rig.animation_data.action = None
    for tr in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(tr)
    for x in actions:
        tr = rig.animation_data.nla_tracks.new(); tr.name = x.name
        tr.strips.new(x.name, int(x.frame_range[0]), x); tr.mute = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in [low] + smaller:
        o.hide_set(o != mesh_obj); o.hide_viewport = (o != mesh_obj)
    if any(len(p.vertices) > 3 for p in mesh_obj.data.polygons):
        bpy.context.view_layer.objects.active = mesh_obj; mesh_obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.quads_convert_to_tris(quad_method='FIXED', ngon_method='BEAUTY')
        bpy.ops.object.mode_set(mode='OBJECT'); mesh_obj.select_set(False)
    rig.hide_set(False); rig.hide_viewport = False
    rig.select_set(True); mesh_obj.select_set(True)
    rk.mark_minor(rig, [x.name for x in actions])  # the feathers and half-turn helpers, faint in the pose editor
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True,
        export_animations=True, export_animation_mode='NLA_TRACKS',
        export_def_bones=True, export_skins=True, export_extras=True,
        export_force_sampling=True, export_optimize_animation_size=False,
        export_tangents=True, export_image_format='JPEG', export_jpeg_quality=88,
    )
    extras = {x.name: {kk: (float(x[kk]) if isinstance(x[kk], (int, float)) else str(x[kk])) for kk in x.keys() if not kk.startswith('_')} for x in actions}
    rk.glb_set_extras(path, {kk: v for kk, v in extras.items() if v})
    if mesh_obj.name in FOLD_WEIGHTS:
        rk.glb_add_weights(path, FOLD_WEIGHTS[mesh_obj.name])
    print(f'EXPORTED {filename} ({os.path.getsize(path) / 1e6:.2f} MB) frozen', [kk for kk, v in rk.glb_motion(path).items() if v < 1e-3])


export(low, f'{name}-rigged-10k.glb')
for o in smaller:
    export(o, f'{name}-rigged-{o.name[4:]}.glb')
