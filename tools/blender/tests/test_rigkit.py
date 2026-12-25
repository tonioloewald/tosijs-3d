"""Run: blender -b --factory-startup --python-exit-code 1 --python tests/test_rigkit.py [-- mesh.glb]

The whole four-legged pipeline on a Meshy dog: prepare, landmarks, skeleton, weights,
leg controls, gait timing, bake, export, read back. Skips if the mesh is not there.
"""
import os
import sys
import tempfile

sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy  # noqa: E402
import rigkit as rk  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
MESH = args[0] if args else os.environ.get('RIGKIT_TEST_MESH', 'german-shepherd-10k.glb')
failed = []


def check(ok, what):
    print(('✅' if ok else '❌'), what)
    if not ok:
        failed.append(what)


if not os.path.exists(MESH):
    print('⏭  no test mesh at', MESH)
    sys.exit(0)

rk.clear()
dog = rk.prepare(MESH, height=0.82, name='Dog')
topo = rk.topology(dog)
lo, hi = rk.bounds(dog)
check(topo['open_edges'] == 0 and len(topo['pieces']) == 1, f'welded into one closed piece ({len(topo["pieces"])} pieces, {topo["open_edges"]} open edges)')
check(abs((hi - lo).z - 0.82) < 1e-4 and abs(lo.z) < 1e-6 and abs(lo.x + hi.x) < 1e-3, 'stands on z = 0 at 0.82 m, centred on x')

check(rk.unfuse_midline(dog) == 0, 'unfuse_midline cuts nothing on a mesh whose feet stand apart')
P = rk.quadruped_landmarks(rk.Surface(dog))
check(all(abs(P[k + '.L'].x + P[k + '.R'].x) < 1e-6 for k in ('elbow', 'hock', 'shoulder', 'hip', 'ear_tip')), 'paired landmarks mirror each other')
check(P['nose'].y < P['skull'].y < P['chest'].y < P['pelvis'].y < P['tail_tip'].y, 'nose, skull, chest, pelvis and tail tip in order from front to back')
check(P['hock.L'].y > P['paw.H.L'].y and P['stifle.L'].y < P['hock.L'].y, 'the hock behind the paw and the stifle in front of the hock')
check(P['elbow.L'].z < P['shoulder.L'].z < P['scapula.L'].z, 'elbow, shoulder joint and shoulder-blade top rise in order')

# a leg read by level slices: every joint down the middle of its leg, both sides alike
_S = rk.Surface(dog)
_paws = rk.find_paws(_S, lo, hi)
_mark = {(e, s): rk.slice_landmarks(_S, rk.leg_slices(_S, _paws[e, s], 0.5 * hi.z), e == 'front') for e in ('front', 'hind') for s in 'LR'}
_off = max(abs(abs(a[k].x) - abs(b[k].x)) + abs(a[k].y - b[k].y) * 0.5 + abs(a[k].z - b[k].z) * 0.5
           for e in ('front', 'hind') for a, b in [(_mark[e, 'L'], _mark[e, 'R'])] for k in ('ball', 'low', 'mid'))
check(_off < 0.12 * hi.z, f'slices find the same joints in both legs of a pair (at most {_off:.3f} m apart)')
def _side(p):
    d = min((d for d in rk.slice_loops(_S, p.z) if d['c'].x * p.x > 0), key=lambda d: (d['c'] - p).length)
    return abs(p.x - (d['x0'] + d['x1']) / 2) / ((d['x1'] - d['x0']) / 2)
check(all(_side(m['low']) < 0.5 for m in _mark.values()), f'and put each wrist and hock in the middle of its leg ({[round(_side(m["low"]), 2) for m in _mark.values()]} half widths off)')
check(all(m['toe'].y < m['ball'].y < m['low'].y and m['ball'].z < m['low'].z < m['mid'].z for m in _mark.values()), 'toe, ball, wrist or hock, elbow or stifle in order')

rig = rk.build_quadruped(P)
check(len(rig.data.bones) == 38, f'38 bones ({len(rig.data.bones)})')
# the tail chain runs down the tail's middle: no bone turns sharply against its neighbours
# (a ring trace resampled as it came gave the cat a zigzag, 65 degrees down then 29 up)
import math as _m
_tb = sorted([b for b in rig.data.bones if b.name.startswith('tail.')], key=lambda b: int(b.name.split('.')[1]))
_turns = [_m.degrees((a.tail_local - a.head_local).angle(b.tail_local - b.head_local)) for a, b in zip(_tb, _tb[1:])]
check(max(_turns) < 30, f'the tail chain bends smoothly (turns between bones {[round(t) for t in _turns]})')
rep = rk.skin(dog, rig)
check(rep['unweighted'] == 0 and rep['max_influences'] <= 4, f'every vertex weighted, at most 4 ({rep["unweighted"]} unweighted, max {rep["max_influences"]})')
rep = rk.torso_skin(dog, rig)
check(rep['unweighted'] == 0 and rep['max_influences'] <= 4, f'torso_skin keeps every vertex weighted, at most 4 ({rep["unweighted"]}, {rep["max_influences"]})')
# one foot's outer toe handed to the hand bone (the dragon's right foot): toe_skin gives it back
_vg, _ball, _tip = dog.vertex_groups, rig.data.bones['finger.R'].head_local, rig.data.bones['finger.R'].tail_local
_len = (_tip - _ball).length
_w = lambda i, n: next((g.weight for g in dog.data.vertices[i].groups if g.group == _vg[n].index), 0.0)
_toes = [v.index for v in dog.data.vertices if _w(v.index, 'finger.R') > 0.5 and _ball.y - v.co.y > 0.35 * _len]
_foot = {i: _w(i, 'hand.R') + _w(i, 'finger.R') for i in _toes}
for i in _toes:
    _vg['hand.R'].add([i], _foot[i], 'REPLACE'); _vg['finger.R'].remove([i])
rk.toe_skin(dog, rig)
check(_toes and all(_w(i, 'finger.R') > 0.95 * _foot[i] for i in _toes), f'toe_skin gives a toe left on the foot bone back to the toe bone ({len(_toes)} vertices)')
check(all(abs(_w(i, 'hand.R') + _w(i, 'finger.R') - _foot[i]) < 1e-3 for i in _toes), 'and keeps the foot\'s whole weight')
check(not any(rk.toe_skin(dog, rig).values()), 'and changes nothing the second time')
# a toe held by the body (the dragon's outer right hind one, on the pelvis): body_islands finds it
_limb = {n for n in _vg.keys() if rk.part_of(n) != 'body'}
_isles = lambda: [p for p in rk.body_islands(dog) if any(_vg[g.group].name in _limb for i in p for g in dog.data.vertices[i].groups)]
check(not _isles(), f'torso_skin leaves no patch of a leg on the torso ({[len(p) for p in _isles()]})')
_was = {i: [(g.group, g.weight) for g in dog.data.vertices[i].groups] for i in _toes}
for i in _toes:
    for g, w in _was[i]:
        _vg[g].add([i], 0.4 * w, 'REPLACE')
    _vg['pelvis'].add([i], 0.6, 'REPLACE')
check({i for p in _isles() for i in p} >= set(_toes), 'and body_islands finds a toe hung on the pelvis')
for i in _toes:
    _vg['pelvis'].remove([i])
    for g, w in _was[i]:
        _vg[g].add([i], w, 'REPLACE')
bn = rig.data.bones
y_front, y_back = bn['upper_arm.L'].tail_local.y, bn['thigh.L'].tail_local.y
half = abs(bn['thigh.L'].head_local.x)
names = {g.index: g.name for g in dog.vertex_groups}
belly = [v for v in dog.data.vertices if y_front + 0.1 < v.co.y < y_back - 0.1 and abs(v.co.x) < 0.5 * half and v.co.z < bn['thigh.L'].tail_local.z + 0.05]
legw = sum(sum(g.weight for g in v.groups if names[g.group].startswith(rk.FRONT_LEG + rk.HIND_LEG)) for v in belly) / max(1, len(belly))
check(belly and legw < 0.15, f'the belly between the legs follows the spine, not the legs (leg weight {legw:.2f} over {len(belly)} vertices)')
made = rk.add_helpers(rig, dog)
rep = rk.weight_report(dog)
check(len(made) == 4 and all(rep['groups'].get(n, 0) > 20 for n in made) and rep['max_influences'] <= 4, f'half-turn helpers at the hips and shoulders take the skin across those joints ({ {n: rep["groups"].get(n, 0) for n in made} })')
idle = [b.name for b in rig.data.bones if b.use_deform and b.name not in rep['groups']]
check(not idle, f'every deforming bone moves some vertices ({idle})')

C = rk.leg_controls(rig)
check(all(c['pole_error'] < 0.005 for c in C.values()), 'with the targets at rest, each knee stays within 5 mm')

leg = sum(c['length'] for c in C.values()) / 4
walk, trot, run = (rk.gait_timing(k, leg) for k in ('walk', 'trot', 'run'))
check(walk['speed'] < trot['speed'] < run['speed'] and walk['cycle'] > trot['cycle'] > run['cycle'], 'faster gaits are faster with shorter cycles')
big = rk.gait_timing('walk', leg * 4)
check(abs(big['speed'] / walk['speed'] - 2) < 0.15, 'four times the leg walks about twice as fast (Froude scaling)')

# while a foot is down it stays on the ground and slides back at the gait's speed
rk.pose_gait(rig, C, 'walk', 0.1, walk)
z1, y1 = C['HL']['paw'].location.z, C['HL']['paw'].location.y
rk.pose_gait(rig, C, 'walk', 0.2, walk)
z2, y2 = C['HL']['paw'].location.z, C['HL']['paw'].location.y
check(abs(z1 - z2) < 1e-6 and abs((y2 - y1) / (0.1 * walk['cycle']) - walk['speed']) < 0.02 * walk['speed'],
      'a planted paw stays down and slides back at the walking speed')

# a foot that is down stays flat from side to side, though the legs come in under the body (in the
# air the wrist swings a little less far out than its paw, on purpose)
def _tilt():
    worst = 0.0
    for t in (0.0, 0.2, 0.4, 0.6, 0.8):
        rk.pose_gait(rig, C, 'walk', t, walk)
        bpy.context.view_layer.update()
        for n in (n for l, c in C.items() if (t - rk.GAITS['walk']['phases'][l]) % 1.0 < rk.GAITS['walk']['duty'] for n in c['bones'][2:]):
            R = rig.pose.bones[n].matrix.to_3x3() @ bn[n].matrix_local.to_3x3().inverted()
            worst = max(worst, abs(_m.degrees(_m.asin(max(-1, min(1, R.col[0].z))))))
    return worst
_level = _tilt()
rk.LEVEL_FEET = False
_loose = _tilt()
rk.LEVEL_FEET = True
check(_level < 3 < _loose, f'the feet that are down stay level through a walk ({_level:.1f} degrees at most; {_loose:.1f} left to the shins)')

actions = [rk.bake_clip(rig, C, k, t['frames'], lambda r, c, x, k=k, t=t: rk.pose_gait(r, c, k, x, t), speed=t['speed'])
           for k, t in (('walk', walk), ('trot', trot))]
actions.append(rk.bake_clip(rig, C, 'idle', 60, rk.pose_idle))
# lying down: the curl lies on the ground, and the transitions meet the clips at both ends
K = rk.lying_keys(rig, C)
rk.pose_curl(rig, C, 0.0)
low_torso, low_head = rk.lowest_of(rig, rk.TORSO), rk.lowest_of(rig, ('head', 'jaw'))
sink = rk.sink_depth(rig)
check(abs(low_torso + sink) < 0.006 and low_head < 0.05, f'curled up, the body settles {sink * 100:.1f} cm into the floor and the head rests on it or on the forepaws (torso {low_torso:.3f}, head {low_head:.3f} m)')
check(rk.head_in_body(rig) < 0.03, f'curled up, the head lies against the body, not inside it ({rk.head_in_body(rig):.1%} inside)')
chain = [b.name for b in rig.data.bones if b.use_deform]
def posed():
    bpy.context.view_layer.update()
    return [rig.pose.bones[n].matrix.copy() for n in chain]
def apart(a, b):
    return max(max(abs(x - y) for x, y in zip(ra, rb)) for ma, mb in zip(a, b) for ra, rb in zip(ma, mb))
rk.pose_curl(rig, C, 0.0); asleep = posed()
rk.pose_lie_down(rig, C, 1.0); lay = posed()
rk.pose_get_up(rig, C, 0.0); rise = posed()
check(apart(asleep, lay) < 2e-3 and apart(asleep, rise) < 2e-3, f'lying down ends, and getting up starts, on the sleep loop\'s first frame ({apart(asleep, lay):.4f}, {apart(asleep, rise):.4f})')
rk.reset_pose(rig); rk.pose_through(rig, C, K, [(0.0, 'stand')], 0.0); standing = posed()
rk.pose_lie_down(rig, C, 0.0); start = posed()
rk.pose_get_up(rig, C, 1.0); end = posed()
check(apart(standing, start) < 0.01 and apart(standing, end) < 0.01, f'lying down starts, and getting up ends, standing ({apart(standing, start):.4f}, {apart(standing, end):.4f})')

ends = {}
for name, fn in (('attack', rk.pose_attack), ('swipe', rk.pose_attack_swipe), ('take_hit', rk.pose_take_hit)):
    fn(rig, C, 0.0); a = posed()
    fn(rig, C, 1.0); z = posed()
    ends[name] = max(apart(standing, a), apart(standing, z))
rk.pose_die(rig, C, 0.0); ends['die'] = apart(standing, posed())
check(all(v < 0.01 for v in ends.values()), f'attacks and a hit start and end standing, and death starts standing ({", ".join(f"{k} {v:.4f}" for k, v in ends.items())})')

rk.strip_controls(rig, C)
path = os.path.join(tempfile.mkdtemp(), 'dog.glb')
rk.export_glb(path, rig, [dog], actions)
s = rk.glb_summary(path)
names = [a[0] for a in s['animations']]
check(s['joints'] == 41, f'41 joints in the GLB, the helpers included ({s["joints"]})')
check(names == ['walk', 'trot', 'idle'], f'one animation per clip ({names})')
check(abs(s['animations'][0][1] - walk['cycle']) < 0.04, 'the walk lasts one cycle')
motion = rk.glb_motion(path)
frozen = [k for k, v in motion.items() if v < 1e-3]
check(not frozen, f'every clip moves, the ones baked after others too (frozen: {frozen})')
check(all(abs(a[3].get('speed', -1) - t['speed']) < 1e-3 for a, t in zip(s['animations'][:2], (walk, trot))), 'each gait carries its speed in the GLB')

print('FAILED' if failed else 'ALL PASSED', failed)
sys.exit(1 if failed else 0)
