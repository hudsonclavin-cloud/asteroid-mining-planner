/**
 * Compute the Gauss hypergeometric function 2F1(3, 1; 5/2; x) via series expansion.
 *
 * DOMAIN: x ∈ [0, 0.5]. The function 2F1(3, 1; 5/2; x) is mathematically defined
 * for x ∈ [0, 1), but this implementation uses a raw truncated series (MAX_ITER = 1000)
 * with no near-1 transformation. The series converges slowly as x → 1, and outside
 * the documented domain its precision degrades materially before becoming severe near 1.
 *
 * USAGE: This helper is called by the Izzo Lambert iteration (src/v2/core/lambert/tof.ts)
 * with arguments in the range x ≈ S_1 ∈ [0, ~0.4], well within the safe domain.
 *
 * If a future caller needs accurate evaluation near x → 1, this helper will need to
 * be extended with a Pfaff or Euler transformation. Do not use this helper outside
 * the documented [0, 0.5] domain without that work.
 *
 * MEASURED (S21 carried, WS2-R11 / B1-F05 doc half and B1-F04, 2026-12-21; tools/slice21-research/carried/README.md):
 * production does call this with negative arguments. In tof_equation's M = 0 branch (sqrt(0.6) < x < sqrt(1.4)) the
 * argument S_1 spans about [-0.399, 0.399], not only [0, ~0.4] as stated above. Against an independent Euler-integral
 * evaluation the worst relative error is 2.4e-14 over S_1 in [-0.2, 0.9] and 5.7e-15 through x^2 = 0.95. The
 * [0, 0.5] domain above is the documented contract; the negative range is covered by tests/v2-lambert/hyp2f1b.test.mjs.
 *
 * Reference: NIST DLMF §15.2.1 for the series definition.
 */

const MAX_ITER = 1000;
const RTOL = 1e-15;

export function hyp2f1b(x: number): number {
    if (x >= 1) {
        return Infinity;
    }
    let result = 1.0;
    let term = 1.0;
    for (let n = 0; n < MAX_ITER; n++) {
        term = term * ((n + 3) / (n + 2.5)) * x;
        const newResult = result + term;
        if (Math.abs(newResult - result) < RTOL * Math.abs(newResult)) {
            return newResult;
        }
        result = newResult;
    }
    return result;
}
