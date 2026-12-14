# the 3k and full-detail versions: placed like the 10k, weights copied from it, same skeleton and clips
import sys, os
sys.path.insert(0, os.environ.get('RIGKIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rigkit as rk, bpy
out, name, version, folder, stem, measure, value = sys.argv[sys.argv.index('--') + 1:][:7]
scale, centre = rk.placement(os.path.join(folder, f'{stem}-10k.glb'), **{measure: float(value)})
full = f'{stem}-full.glb' if os.path.exists(os.path.join(folder, f'{stem}-full.glb')) else f'{stem}.glb'  # (tonio/creatures names it -full)
for lod, fname in (('3k', f'{stem}-3k.glb'), ('full', full)):
    bpy.ops.wm.open_mainfile(filepath=f'{out}/{name}-baked-{version}.blend')
    rig = bpy.data.objects['Rig']; src = bpy.data.objects['Dog']
    body = rk.import_mesh(os.path.join(folder, fname), 'Body')
    rk.weld(body)
    rk.place(body, scale, centre)
    fused = rk.unfuse_midline(body)   # a reduction can join feet that stand almost touching
    rep = rk.transfer_skin(src, body, rig)
    print('LODFIX', lod, 'faces cut between the feet', fused)
    actions = [t.strips[0].action for t in rig.animation_data.nla_tracks] if rig.animation_data else []
    bpy.data.objects.remove(src, do_unlink=True)
    for tr in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(tr)
    path = rk.export_glb(f'{out}/{name}-rigged-{lod}-{version}.glb', rig, [body], actions)
    print('LOD', name, lod, 'unweighted', rep['unweighted'], 'MB', round(os.path.getsize(path) / 1e6, 1), 'clips', [a[0] for a in rk.glb_summary(path)['animations']], 'frozen', [k for k, v in rk.glb_motion(path).items() if v < 1e-3])
