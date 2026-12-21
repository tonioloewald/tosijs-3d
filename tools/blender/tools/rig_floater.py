# Rig, skin, animate and export a floater (floatkit's plan): a jellyfish, a beholder or a
# ghost.
# usage: Blender -b -P rig_floater.py -- mesh.glb out_dir name height value
# writes <out_dir>/<name>-rig-<view>.png, <name>-baked.blend and <name>-rigged.glb
#
# Environment:
#   KIND   jellyfish (a bell over hanging tentacles), beholder (a ball with eye stalks and
#          a mouth), ghost (a figure with its arms out over hanging tatters) or octopus
#          (a mantle over eight arms spread on the ground; idle, crawl, swim, attack, die)
#   N      how many tentacles, stalks or tatters (defaults 8, 10, 6)
#   STOP   skeleton: stop after the skeleton renders
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(HERE, '..'))
import bpy
from mathutils import Vector
import rigkit as rk
import floatkit as fk

a = sys.argv[sys.argv.index('--') + 1:]
src, out_dir, name, measure, value = a[0], a[1], a[2], a[3], float(a[4])
os.makedirs(out_dir, exist_ok=True)
KIND = os.environ.get('KIND', 'jellyfish')
N = int(os.environ.get('N', {'jellyfish': 8, 'beholder': 10, 'ghost': 6, 'octopus': 8}[KIND]))

bpy.ops.wm.read_homefile(use_empty=True)
body = rk.prepare(src, **{measure: value})
body.name = 'Dog'
print('ISLANDS dropped', rk.drop_islands(body))
S = rk.Surface(body)
co = S.co
lo = Vector((min(p.x for p in co), min(p.y for p in co), min(p.z for p in co)))
hi = Vector((max(p.x for p in co), max(p.y for p in co), max(p.z for p in co)))
H = hi.z - lo.z
my = sum(p.y for p in co) / len(co)
head = jaw = None
if KIND == 'jellyfish':
    C = Vector((0, my, hi.z - 0.2 * H))
    top = Vector((0, my, hi.z))
    chains = {'tentacle': fk.floater_landmarks(S, 'hanging', N, centre=C)}
    clips = [('idle', fk.pose_drift, 120, True, {}), ('swim', fk.pose_pulse, 40, True, {'speed': round(0.15 * H, 3)}),
             ('die', fk.pose_die, 60, False, {})]
elif KIND == 'beholder':
    # the ball's centre: the middle of the vertices near the box's centre, refined
    C = (lo + hi) / 2
    for _ in range(4):
        near = [p for p in co if (p - C).length < 0.42 * H]
        C = sum(near, Vector()) / len(near)
    r = sorted((p - C).length for p in co)[len(co) // 2]
    C = Vector((0, C.y, C.z))
    top = C + Vector((0, 0, 0.8 * r))
    jaw = (C + Vector((0, -0.35 * r, -0.15 * r)), C + Vector((0, -0.95 * r, -0.45 * r)))
    # stalks by prominence, on the top half (the teeth below stand out too)
    chains = {'stalk': fk.floater_landmarks(S, 'peaks', N, chain_bones=4, centre=C,
                                            where=lambda p: p.z > C.z)}
    clips = [('idle', fk.pose_drift, 120, True, {}), ('attack', fk.pose_attack, 36, False, {}),
             ('die', fk.pose_die, 60, False, {})]
elif KIND == 'octopus':
    # the arms meet under the head: the low vertices' middle, at a third of the height;
    # the mantle rises back and up from there to the highest point
    lowv = [p for p in co if p.z < lo.z + 0.25 * H]
    C = Vector((0, sum(p.y for p in lowv) / len(lowv), lo.z + 0.3 * H))
    t = max(co, key=lambda p: p.z)
    top = Vector((0, t.y, t.z))
    chains = {'arm': fk.floater_landmarks(S, 'radial', N, chain_bones=6, centre=C)}
    clips = [('idle', fk.pose_drift, 120, True, {}), ('crawl', fk.pose_crawl, 60, True, {'speed': round(0.25 * H, 3)}),
             ('swim', fk.pose_pulse, 40, True, {'speed': round(0.6 * H, 3)}),
             ('attack', fk.pose_attack, 36, False, {}), ('die', fk.pose_die, 60, False, {})]
else:  # ghost
    C = Vector((0, my, lo.z + 0.72 * H))
    top = Vector((0, my, lo.z + 0.86 * H))
    head = Vector((0, my, hi.z))
    chains = {'arm': fk.floater_landmarks(S, 'arms', 2, chain_bones=3, centre=C),
              'tatter': fk.floater_landmarks(S, 'hanging', N, chain_bones=5, centre=C)}
    clips = [('idle', fk.pose_drift, 120, True, {}), ('attack', fk.pose_attack, 36, False, {}),
             ('die', fk.pose_die, 60, False, {})]
print('CHAINS', {k: len(v) for k, v in chains.items()})
rig = fk.build_floater(C, top, chains, head=head, jaw=jaw)
for view in ('front', 'side', 'top'):
    rk.look(os.path.join(out_dir, f'{name}-rig-{view}.png'), view, size=640, xray=True, armature=rig)
bpy.context.scene.display.shading.show_xray = False
print('BONES', len(rig.data.bones))
if os.environ.get('STOP') == 'skeleton':
    sys.exit(0)
rep = rk.skin(body, rig)
print('SKIN unweighted', rep['unweighted'], 'max influences', rep['max_influences'])
if rep['unweighted']:
    import arthrokit as ak
    rep = ak.rigid_weights(body, rig, blur=2)
    print('SKIN nearest-bone (bone heat failed): unweighted', rep['unweighted'])
actions = [rk.bake_clip(rig, {}, n, f, fn, loop=lp, **props) for n, fn, f, lp, props in clips]
print('BAKED', [x.name for x in actions])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}-baked.blend'))
path = rk.export_glb(os.path.join(out_dir, f'{name}-rigged.glb'), rig, [body], actions, jpeg=True)
print('EXPORTED', rk.glb_summary(path))
print('MOTION', {k: round(v, 3) for k, v in rk.glb_motion(path).items()})
