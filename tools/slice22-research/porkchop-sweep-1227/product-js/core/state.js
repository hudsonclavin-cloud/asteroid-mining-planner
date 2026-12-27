import { assertCanonicalState } from './invariants/index.js';
export function createCanonicalState(init) {
    const state = {
        positionM: { ...init.positionM },
        velocityMps: { ...init.velocityMps },
        frame: init.frame,
        tdbSeconds: init.tdbSeconds,
        ...(typeof init.radiusM === 'number' ? { radiusM: init.radiusM } : {}),
    };
    assertCanonicalState(state);
    return state;
}
