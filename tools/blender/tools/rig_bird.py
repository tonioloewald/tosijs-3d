# Rig, skin, animate and export a bird (birdkit's plan) from one mesh, standing with its
# wings spread (as Meshy makes ours from their reference sheets).
# usage: Blender -b -P rig_bird.py -- mesh.glb out_dir name height|length value
# writes <out_dir>/<name>-marks-<view>.png, <name>-rig-<view>.png, <name>-baked.blend and
# <name>-rigged.glb
#
# Environment:
#   STOP   skeleton: stop after the landmarks and the skeleton renders (to check the fit)
#   CLIPS  clip list (default idle,walk,flap,glide,fold,unfold,take_off,land; also run, attack, die)
#   NECK_BONES  neck bones (default by the neck's length against the trunk: 4 to 9), laid down the
#          neck's middle (rk.chain_centreline)
#   DINO   1: a two-legged dinosaur (T. rex, raptor): a six-bone tail, no head bob, longer
#          and faster strides
#   RINGS  1: three cuts at every joint the rig has, before skinning (rk.joint_rings): necks,
#          legs, tail and wings (across the whole wing, its fold lines)
#   ROOT_BLEND  the band (a share of the body's half width; default 0.5, 0 for none) either
#          side of the wing's root where the weights are blended, so the folded wing's root
#          stretches instead of tearing into sheets down the flank (bk.root_blend)
#   FOLD_FIX  smoothing passes for the folded wing's corrective shapes, fold.L and fold.R (morph
#          targets), each clip weighting them by how folded its wing is (bk.fold_corrective,
#          bk.key_fold, rk.glb_add_weights; the folded pose is idle's first frame). Default 20 for
#          winged arms (a bird's, a wyvern's, a raptor's), 0 for ARMS=small (a T. rex's)
#   PRIMARIES  how many primaries fan out from the hand (default 3, bk.PRIMARIES)
#   BODY_KEEP  0: leave bone heat's weights inside the body (default 1: the wing owns only the thin
#          sheet past the body's half width, and the body keeps its own skin, wing bones only near
#          the wing's own skin, bk.body_weights: heat gave a bird's breast to its upper arms)
#   BODY_REACH  how far into the body the wing's weight fades out, a share of the body's half width
#          (default 1.0: at 0.5 the wyvern's membrane tore along its flank, stretch 1.1% to 3.8%)
#   FOLD   perched (default): the folded wing as a perched bird holds it, the tips crossing over
#          the tail and the feathers closed into one blade (bk.fold_targets); old: the hand and
#          its feathers straight back beside the tail; bat: old, with the finger folded forward
#          again along the hand (a bat's Z, bk.BAT_FINGER)
#   ARMS   wings (default: arms spread like wings, a bird's or a raptor's feathered arms) or
#          small (a T. rex's: the front-most points beside the chest, traced back)
#   LEGS   down (default: a bird's, under the body) or back (a bat's: splayed out behind it in
#          the membrane, the feet the rearmost points beside the tail, bk.legs_behind; they
#          stay as they are in flight); adds the clip `crawl`, on the wrists and feet with the
#          wings folded (bk.pose_crawl)
#   LEG_X  with LEGS=back: how far to the side the trailing feet are looked for, shares of the span
#          (default 0.08,0.15, a bat's; a pteranodon's 0.03,0.08)
#   HEAD_CUT  y,z,y,z: the nape and the throat, metres on the mesh as built (the side marks picture shows
#          it): the head is all that is on the beak's side of the line between them, crest and all
#          (bk.cut_head), where the rings along the head do not show the skull (a pteranodon's)
#   REST   crawl, with LEGS=back: idle stands on the wrists and feet, wings folded, as a pterosaur
#          did, and unfold rears up from that on its hind feet to spread, fold comes back down
#          (bk.pose_crawl_rest, bk.pose_crawl_fold). CRAWL_CLEAR the
#          belly's height off the ground there, a share of the body's length (default 0.04, a bat's);
#          CRAWL_FRAMES the crawl's length (default 16)
#   FOLD_LAY  1: the wings fold flat by heading (bk._laid_fold), for wings whose parts stand in different planes
#   HANG   1: it rests hanging head down from its feet (a bat): idle, fold and unfold hang;
#          take_off drops from the perch into flight and land cartwheels up onto it. Their
#          extras carry `hang`, the grip's height above the origin (bk.hang_measure puts the
#          hanging head just off the ground), so a game hangs it from a perch at that height
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(HERE, '..'))
import bpy
from mathutils import Vector
import rigkit as rk
import birdkit as bk

a = sys.argv[sys.argv.index('--') + 1:]
src, out_dir, name, measure, value = a[0], a[1], a[2], a[3], float(a[4])
os.makedirs(out_dir, exist_ok=True)
CLIPS = os.environ.get('CLIPS', 'idle,walk,flap,glide,fold,unfold,take_off,land').split(',')

bpy.ops.wm.read_homefile(use_empty=True)
body = rk.prepare(src, **{measure: value})
body.name = 'Dog'  # the pipeline's name for the body, whatever the creature
print('ISLANDS dropped', rk.drop_islands(body))
lo, hi = rk.bounds(body)
print('SIZE', tuple(round(v, 3) for v in (hi - lo)), 'TOPOLOGY', rk.topology(body))
S = rk.Surface(body)
DINO = os.environ.get('DINO') == '1'
bk.PRIMARIES = int(os.environ.get('PRIMARIES', bk.PRIMARIES))
LEGS = os.environ.get('LEGS', 'down')
if os.environ.get('LEG_X'):
    bk.LEG_X = tuple(float(x) for x in os.environ['LEG_X'].split(','))
if os.environ.get('HEAD_CUT'):
    bk.HEAD_CUT = tuple(float(x) for x in os.environ['HEAD_CUT'].split(','))
P = bk.bird_landmarks(S, arms=os.environ.get('ARMS', 'wings'), legs=LEGS)
marks = [(v, (1, 0.2, 0.1) if k.endswith('.L') else (0.1, 0.4, 1) if k.endswith('.R') else (1, 0.9, 0))
         for k, v in P.items() if isinstance(v, Vector) and not k.startswith('_')]
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'{name}-marks-{view}.png'), view, size=640, marks=marks, xray=True)
# a long neck (a crane's) gets a chain down its own middle, as many bones as its length asks
# for against the trunk; a ring trace cut the corner of the crane's S-curve
neck_guide = [P['neck_base']] + list(reversed(P['_neck']))[1:-1] + [P['skull']]
neck_len = sum((b - a).length for a, b in zip(neck_guide, neck_guide[1:]))
trunk = (P['neck_base'] - P['pelvis']).length
bk.NECK_BONES = int(os.environ['NECK_BONES']) if os.environ.get('NECK_BONES') else max(4, min(9, round(4 + 4 * (neck_len / max(trunk, 1e-6) - 0.5) / 0.7)))
P['_neck'] = list(reversed(rk.chain_centreline(S.co, neck_guide, bk.NECK_BONES)))
print(f'NECK {neck_len:.3f} m ({neck_len / max(trunk, 1e-6):.2f} of the trunk): {bk.NECK_BONES} bones')
rig = bk.build_bird(P, tail_bones=6 if DINO else 2)
if DINO:
    rig['head_bob'] = 0
    rig['fold_arms'] = 1 if os.environ.get('ARMS', 'wings') == 'wings' else 0
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'{name}-rig-{view}.png'), view, size=640, xray=True, armature=rig)
bpy.context.scene.display.shading.show_xray = False
print('BONES', len(rig.data.bones))
if os.environ.get('STOP') == 'skeleton':
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}-skeleton.blend'))
    sys.exit(0)

if os.environ.get('RINGS') == '1':
    n0 = len(body.data.polygons)
    print('RINGS', rk.joint_rings(body, rig), 'planes at', len(rk.rig_joints(rig)), 'joints;', n0, '->', len(body.data.polygons), 'faces')
rep = rk.skin(body, rig)
print('SKIN unweighted', rep['unweighted'], 'max influences', rep['max_influences'])
print('HEAD rigid', bk.rigid_head(body, rig, P), 'vertices')
half = 0.9 * abs(P['shoulder.L'].x)
# the wing is the thin sheet past the body's half width; the body keeps the rest of its skin,
# wing bones only near the shoulder joint (bk.body_weights)
BODY_KEEP = os.environ.get('BODY_KEEP', '1') == '1'
thin = bk.sheet_thickness(body) if BODY_KEEP else None
print('WING weights', bk.wing_weights(body, rig, half, P['_trunk'][0], thin=thin), 'vertices given to the wings alone')
if BODY_KEEP:
    print('BODY kept', bk.body_weights(body, rig, half, P['_trunk'][0], thin, reach=float(os.environ.get('BODY_REACH', '1.0'))), 'vertices: wing weight off the body')
if float(os.environ.get('ROOT_BLEND', '0.5')) > 0:
    print('WING root blended', bk.root_blend(body, half, P['_trunk'][0], band=float(os.environ.get('ROOT_BLEND', '0.5'))), 'vertices')
if os.environ.get('FAN_BLEND', '0') == '1':
    print('WING fan blended', bk.fan_blend(body, rig), 'vertices')
if os.environ.get('FOLD', 'perched') == 'perched':
    # by the wing's own upper face (bk.wing_faces), its feathers on the feather bones, and the folded
    # pose fitted to this body (bk.fit_fold)
    print('WING pitched back', bk.wing_faces(rig, body), 'degrees at the arm, forearm and hand')
    print('WING feathers', bk.feather_weights(body, rig), 'vertices from the arm to the feather bones')
    print('FOLD perched', bk.fold_targets(body=body, rig=rig))
    print('FOLD fitted', bk.fit_fold(rig, body))
    if os.environ.get('FOLD_LAY') == '1':
        rig['fold_lay'] = 1
elif os.environ.get('FOLD') == 'bat':
    rig['fold_z'] = 1
C = rk.leg_controls(rig, bk.BIRD_LEGS)
if LEGS == 'back':
    # legs reaching back: the pole in front of the knee lay along the leg; put it on the side the
    # knee bends to, and keep the legs as they are in flight (they hold the membrane)
    rig['tail_still'] = 1  # the tail runs through the membrane between the legs
    for c in C.values():
        c['tuck'] = 0.0
        hip = rig.data.bones[c['bones'][0]].head_local
        knee, joint = c['rest']['knee'], c['rest']['joint']
        ax = (joint - hip).normalized()
        bend = (knee - hip) - ax * (knee - hip).dot(ax)
        size = (joint - knee).length
        c['rest']['pole'] = knee + (bend.normalized() if bend.length > 1e-9 else Vector((0, 0, 1))) * 2.5 * size
        c['pole'].location = c['rest']['pole']
    rk.fit_pole_angles(rig, C)
HANG = os.environ.get('HANG') == '1'
if HANG:
    G = bk.hang_grip(rig, C, body)
    print(f'HANG grip {tuple(round(v, 4) for v in G)}, lifted {bk.hang_measure(rig, C, body):.4f} m')
leg = sum(c['length'] for c in C.values()) / len(C)
span = P['_span']
beat = bk.flap_hz(span)
WT = bk.walk_timing(leg, fr=0.12, stride_k=1.3) if DINO else bk.walk_timing(leg)
RT = bk.walk_timing(leg, fr=0.5, stride_k=2.0)
print(f'LEG {leg:.3f} m  SPAN {span:.3f} m  FLAP {beat:.2f} Hz  WALK {WT["speed"]:.2f} m/s, {WT["frames"]} frames')
POSES = {
    'idle': (bk.pose_idle_bird, 120, True, {}),
    'walk': (lambda r, c, t: bk.pose_walk_bird(r, c, t, WT), WT['frames'], True, {'speed': round(WT['speed'], 3)}),
    'flap': (bk.pose_flap, max(6, round(30 / beat)), True, {'speed': round(math.sqrt(9.81 * span) * 1.6, 2)}),
    'glide': (bk.pose_glide, 180, True, {'speed': round(math.sqrt(9.81 * span) * 2.0, 2)}),
    'run': (lambda r, c, t: bk.pose_walk_bird(r, c, t, RT), RT['frames'], True, {'speed': round(RT['speed'], 3)}),
    'attack': (bk.pose_bite, 36, False, {}),
    'fold': (bk.pose_fold, 30, False, {}),
    'unfold': (bk.pose_unfold, 30, False, {}),
    'take_off': (bk.pose_take_off, 40, False, {}),
    'land': (bk.pose_land, 40, False, {}),
    'die': (bk.pose_fall_die, 50, False, {}),
}
if HANG:
    grip = {'hang': round(rig['hang_grip'][2] + rig['hang_lift'], 4)}
    POSES['idle'] = (bk.pose_hang_idle, 120, True, grip)
    POSES['fold'] = (bk.pose_hang_fold, 30, False, grip)
    POSES['unfold'] = (bk.pose_hang_unfold, 30, False, grip)
    POSES['take_off'] = (bk.pose_hang_take_off, 40, False, grip)
    POSES['land'] = (bk.pose_hang_land, 45, False, grip)
if LEGS == 'back':
    # a bat on the ground crawls on its wrists and feet, the wings folded (bk.pose_crawl)
    if os.environ.get('CRAWL_CLEAR'):
        rig['crawl_clear'] = float(os.environ['CRAWL_CLEAR'])
    CT = bk.crawl_timing(C, frames=int(os.environ.get('CRAWL_FRAMES', '16')))
    print(f'CRAWL belly {bk.crawl_measure(rig, body):.4f} m, stride {CT["stride"]:.4f} m, {CT["speed"]:.3f} m/s, {CT["frames"]} frames')
    POSES['crawl'] = (lambda r, c, t: bk.pose_crawl(r, c, t, CT), CT['frames'], True, {'speed': round(CT['speed'], 3)})
    if os.environ.get('REST') == 'crawl':
        # a pterosaur's stance rather than a bat's: feet nearer under it, wing fingers leaning out past the knees
        for k, v in bk.PTEROSAUR.items():
            e = os.environ.get(k)
            setattr(bk, k, v if not e else tuple(float(x) for x in e.split(',')) if isinstance(v, tuple) else float(e))
        rig['crawl_up'] = 1
        print('CRAWL set on the ground: feet, wrists', [round(z, 4) for z in bk.crawl_ground(rig, C, body)])
        POSES['idle'] = (bk.pose_crawl_rest, 120, True, {})
        POSES['walk'] = POSES['crawl']  # on its wrists is how it walks
        POSES['fold'] = (bk.pose_crawl_fold, 40, False, {})
        POSES['unfold'] = (bk.pose_crawl_unfold, 40, False, {})
actions = []
for clip in CLIPS:
    fn, n, loop, props = POSES[clip]
    actions.append(rk.bake_clip(rig, C, clip, n, fn, loop=loop, **props))
print('BAKED', [x.name for x in actions], [int(x.frame_range[1] - x.frame_range[0]) for x in actions])
rk.strip_controls(rig, C)
FOLD_FIX = int(os.environ.get('FOLD_FIX', '20' if os.environ.get('ARMS', 'wings') == 'wings' else '0'))
ref = next((x for x in actions if x.name == 'idle'), None)
if FOLD_FIX > 0 and ref is not None:
    print('FOLD corrective', bk.fold_corrective(body, rig, ref, iters=FOLD_FIX), 'vertices')
    FOLD_WEIGHTS = bk.key_fold(body, rig, ref, actions)
    print('FOLD keyed (left wing, min and max per clip)', {k: (round(min(f[0] for f in v), 2), round(max(f[0] for f in v), 2)) for k, v in FOLD_WEIGHTS.items()})
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}-baked.blend'))
path = rk.export_glb(os.path.join(out_dir, f'{name}-rigged.glb'), rig, [body], actions, jpeg=True)
if FOLD_FIX > 0 and ref is not None:
    rk.glb_add_weights(path, FOLD_WEIGHTS)
print('EXPORTED', path, rk.glb_summary(path))
print('MOTION', {k: round(v, 3) for k, v in rk.glb_motion(path).items()})
