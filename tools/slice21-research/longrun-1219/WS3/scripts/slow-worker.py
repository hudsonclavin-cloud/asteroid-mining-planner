# TEMP DIAGNOSTIC (WS3, throwaway only): make each worker pass at least DELAY ms longer by a busy-wait, so a pass takes
# longer than a frame on this software renderer, as it does on the laptop the recon measured (16.7 ms frames, ~260-300 ms
# passes). Applied identically to the baseline and the prototype copies.  usage: slow-worker.py <root> <delay_ms|off>
import sys, os
root, delay = sys.argv[1], sys.argv[2]
p = os.path.join(root, 'src/v2/app/solar-system/asteroid-propagation-worker.ts'); s = open(p).read()
MARK = '    // TEMP DIAGNOSTIC WS3 slow worker\n'
if MARK in s:
    i = s.index(MARK); j = s.index('\n', s.index('while', i)) + 1; s = s[:i] + s[j:]
if delay != 'off':
    a = "    const targetTdbSeconds = Number(message.targetTdbSeconds);\n"
    assert s.count(a) == 1
    s = s.replace(a, a + MARK + f"    {{ const until = performance.now() + {int(delay)}; while (performance.now() < until) {{ /* busy */ }} }}\n")
open(p, 'w').write(s); print(p, 'delay', delay)
