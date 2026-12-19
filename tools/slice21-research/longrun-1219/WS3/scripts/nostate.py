# Compare the cloud in each LIVE frame with the two references by green-dot masks (Jaccard overlap).
import sys, json, glob, os
import numpy as np
from PIL import Image
outdir, label = sys.argv[1], sys.argv[2]
def mask(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (g > 60) & (g > r + 20) & (g > b + 10)
    m[:140, :] = False; m[-160:, :] = False; m[:, :380] = False; m[:, -380:] = False  # keep the central sky, away from panels
    return m
def jac(a, b):
    u = (a | b).sum(); return float((a & b).sum() / u) if u else None
now0 = mask(os.path.join(outdir, f'{label}-now0.png')); end = mask(os.path.join(outdir, f'{label}-end.png'))
rows = {'label': label, 'pixels_now0': int(now0.sum()), 'pixels_end': int(end.sum()), 'jaccard_now0_vs_end': jac(now0, end), 'live': []}
for p in sorted(glob.glob(os.path.join(outdir, f'{label}-live*.png'))):
    m = mask(p); s = int(os.path.basename(p).split('live')[1][:3])
    rows['live'].append({'t_s': s, 'jaccard_vs_now0': jac(m, now0), 'jaccard_vs_end': jac(m, end), 'pixels': int(m.sum())})
print(json.dumps(rows, indent=1))
