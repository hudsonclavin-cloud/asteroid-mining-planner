# Assemble WS3/live-lag.tsv from the live-lag.cjs JSON outputs. lag = HUD date - asteroid positions epoch, in simulated
# seconds (negative: the positions are ahead of the HUD, e.g. still at the window end after returning to LIVE).
import json, sys, os
runs = [('base-1440', 'today (e574724)', 'normal'), ('fix-1440', 'UI-R1 prototype', 'normal'), ('base-480', 'today (e574724)', 'normal'), ('fix-480', 'UI-R1 prototype', 'normal'),
        ('base-1440-slow300', 'today (e574724)', '+300 ms busy-wait per pass (TEMP DIAGNOSTIC, both copies)'), ('fix-1440-slow300', 'UI-R1 prototype', '+300 ms busy-wait per pass (TEMP DIAGNOSTIC, both copies)')]
hdr = ['run', 'code', 'worker', 'viewport_css_px', 'scenario', 'frames', 'frame_ms_p50', 'frame_ms_p95', 'lag_s_min', 'lag_s_p50', 'lag_s_p95', 'lag_s_max', 'first_lag_s', 'last_lag_s', 'replies_accepted',
       'ms_to_lag_under_5s', 'lag_s_p50_after_convergence', 'lag_s_max_after_convergence', 'ms_to_catch_up_after_release', 'single_pass_ms_nonzero']
out = ['\t'.join(hdr)]
fmt = lambda x: '' if x is None else (f'{x:.6g}' if isinstance(x, float) else str(x))
for label, code, worker in runs:
    d = json.load(open(os.path.join(sys.argv[1], f'lag-{label}.json')))
    jobs = ','.join(f'{x:.0f}' for x in d['singleJobMs'] if x and x > 1 and x < 60000)
    for sc, name in [('live60', 'LIVE 60 s from a fresh load'), ('returnFromEnd', 'End, settle, N (LIVE), 30 s'), ('fastScrub', 'paused at Home, ArrowRight (30 min) every 5 ms for 10 s')]:
        s = d[sc]; conv = s.get('lagAfterConvergence') or {}
        out.append('\t'.join(fmt(x) for x in [label, code, worker, 'x'.join(map(str, d['viewport'])), name, s['frames'], s['frameMs']['p50'], s['frameMs']['p95'], s['lagSimSeconds']['min'], s['lagSimSeconds']['p50'], s['lagSimSeconds']['p95'], s['lagSimSeconds']['max'],
            s['firstLag'], s['lastLag'], s['repliesAccepted'], s.get('msToLagUnder5s'), conv.get('p50'), conv.get('max'), s.get('msToCatchUpAfterRelease'), jobs]))
open(sys.argv[2], 'w', newline='\n').write('\n'.join(out) + '\n')
print('\n'.join(out))
