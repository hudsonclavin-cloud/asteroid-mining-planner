# Carried-front measurements (S21 carried, 2026-12-21)

## hyp2f1b relative error (WS2-R12 option a, B1-F04)

The comment at `src/v2/core/lambert/lambert-multi-rev.ts:10` says "Dispatch 37.5 measured hyp2f1b relative error <= 1e-9 through x^2 = 0.95". No artifact for that claim existed. This measures it.

| | |
|---|---|
| Script | `tools/slice21-research/carried/measure-hyp2f1b-error.mjs` |
| Build (first) | `node node_modules/typescript/bin/tsc --outDir .tmp-tests/hyp2f1b-measure --rootDir src/v2 --module NodeNext --target ES2020 --moduleResolution NodeNext --isolatedModules true src/v2/core/lambert/hyp2f1b.ts` |
| Command | `node tools/slice21-research/carried/measure-hyp2f1b-error.mjs` |
| Artifact | `tools/slice21-research/carried/hyp2f1b-error.json` |
| Artifact sha256 | `7dfd89934318f03e07a4a500baf274bc7fbea9ee718ab69cb5396654b1197679` |
| Node | v24.24.0 |
| Host | Linux 6.18.44-fc-v3140 x86_64, hostname vm |
| Base | origin/main e574724 plus the s21-carried commits (no change to hyp2f1b.ts) |

**Result (read from the artifact).**
- Reference: the Euler integral `3 * int_0^1 u^2 (1 - s + s u^2)^-3 du` by Simpson, N = 4000 and 16000. The two agree to 1.6e-14 relative, which is the evaluator's own bound.
- Against S1 (the real argument, `tof.ts:66-69`), dense sweep over [-0.2, 0.9]: worst relative error 2.4e-14 (at S1 = 0.899). Inside production's probed range [-0.0863, 0.1073]: 7.5e-15.
- Against x^2, through production's branch (M = 0, 0.6 < x^2 < 1.4, lambda in [-1, 1]): worst 5.7e-15 for x^2 up to 0.95, 1.4e-14 over the whole branch. S1 spans [-0.399, 0.399] there, so negative arguments are in routine use although the file's docstring documents [0, 0.5].
- So the 1e-9 figure is true with about five orders of margin; the measured errors sit at the evaluator's resolution.
- [Certain] on the numbers (they are in the artifact). Not measured: M >= 1 behaviour, because hyp2f1b is never called there; the reason for the 0.90 cap is not established by this measurement.

The annotation and the comment replacement are protected edits and go to Part C (patch C-series, WS2-R11/R12).
