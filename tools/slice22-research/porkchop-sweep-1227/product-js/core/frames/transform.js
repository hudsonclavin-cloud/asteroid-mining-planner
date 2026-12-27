import { FRAME_GCRS_EARTH, FRAME_HELIO_J2000_ICRF, FRAME_JUPITER_J2000_ICRF, FRAME_MARS_J2000_ICRF, FRAME_SATURN_J2000_ICRF, } from './ids.js';
import { assertCanonicalState } from '../invariants/assertions.js';
import { failInvariant } from '../invariants/runtime.js';
let earthHeliocentricStateProvider = null;
let jupiterHeliocentricStateProvider = null;
let marsHeliocentricStateProvider = null;
let saturnHeliocentricStateProvider = null;
function subtractVec3(left, right) {
    return {
        x: left.x - right.x,
        y: left.y - right.y,
        z: left.z - right.z,
    };
}
function addVec3(left, right) {
    return {
        x: left.x + right.x,
        y: left.y + right.y,
        z: left.z + right.z,
    };
}
function resolveHeliocentricAnchorState(label, frame, tdbSeconds, provider) {
    if (!provider) {
        failInvariant('INV-004', `${label} heliocentric anchor provider is not configured for frame transforms`, { tdbSeconds, frame });
        throw new Error('unreachable');
    }
    const anchorState = provider(tdbSeconds);
    assertCanonicalState(anchorState);
    if (anchorState.frame !== FRAME_HELIO_J2000_ICRF) {
        failInvariant('INV-004', `${label} anchor state must be tagged as FRAME_HELIO_J2000_ICRF`, {
            frame: anchorState.frame,
        });
    }
    return anchorState;
}
function resolveEarthHeliocentricState(tdbSeconds) {
    return resolveHeliocentricAnchorState('Earth', FRAME_GCRS_EARTH, tdbSeconds, earthHeliocentricStateProvider);
}
function resolveJupiterHeliocentricState(tdbSeconds) {
    return resolveHeliocentricAnchorState('Jupiter', FRAME_JUPITER_J2000_ICRF, tdbSeconds, jupiterHeliocentricStateProvider);
}
function resolveMarsHeliocentricState(tdbSeconds) {
    return resolveHeliocentricAnchorState('Mars', FRAME_MARS_J2000_ICRF, tdbSeconds, marsHeliocentricStateProvider);
}
function resolveSaturnHeliocentricState(tdbSeconds) {
    return resolveHeliocentricAnchorState('Saturn', FRAME_SATURN_J2000_ICRF, tdbSeconds, saturnHeliocentricStateProvider);
}
function assertSupportedTransform(from, to) {
    const supported = (from === FRAME_HELIO_J2000_ICRF && to === FRAME_GCRS_EARTH) ||
        (from === FRAME_GCRS_EARTH && to === FRAME_HELIO_J2000_ICRF) ||
        (from === FRAME_HELIO_J2000_ICRF && to === FRAME_JUPITER_J2000_ICRF) ||
        (from === FRAME_JUPITER_J2000_ICRF && to === FRAME_HELIO_J2000_ICRF) ||
        (from === FRAME_HELIO_J2000_ICRF && to === FRAME_MARS_J2000_ICRF) ||
        (from === FRAME_MARS_J2000_ICRF && to === FRAME_HELIO_J2000_ICRF) ||
        (from === FRAME_HELIO_J2000_ICRF && to === FRAME_SATURN_J2000_ICRF) ||
        (from === FRAME_SATURN_J2000_ICRF && to === FRAME_HELIO_J2000_ICRF);
    if (!supported) {
        failInvariant('INV-004', 'Unsupported frame transform pair', { from, to });
    }
}
export function configureFrameTransformHooks(hooks) {
    if (hooks.earthHeliocentricStateProvider) {
        earthHeliocentricStateProvider = hooks.earthHeliocentricStateProvider;
    }
    if (hooks.jupiterHeliocentricStateProvider) {
        jupiterHeliocentricStateProvider = hooks.jupiterHeliocentricStateProvider;
    }
    if (hooks.marsHeliocentricStateProvider) {
        marsHeliocentricStateProvider = hooks.marsHeliocentricStateProvider;
    }
    if (hooks.saturnHeliocentricStateProvider) {
        saturnHeliocentricStateProvider = hooks.saturnHeliocentricStateProvider;
    }
}
export function resetFrameTransformHooks() {
    earthHeliocentricStateProvider = null;
    jupiterHeliocentricStateProvider = null;
    marsHeliocentricStateProvider = null;
    saturnHeliocentricStateProvider = null;
}
export function getEarthHeliocentricStateProvider() {
    return earthHeliocentricStateProvider;
}
export function getJupiterHeliocentricStateProvider() {
    return jupiterHeliocentricStateProvider;
}
export function getMarsHeliocentricStateProvider() {
    return marsHeliocentricStateProvider;
}
export function getSaturnHeliocentricStateProvider() {
    return saturnHeliocentricStateProvider;
}
export function transformCanonicalState(state, fromFrame, toFrame, tdbSeconds) {
    assertCanonicalState(state);
    if (state.frame !== fromFrame) {
        failInvariant('INV-004', 'State frame does not match requested transform source frame', {
            stateFrame: state.frame,
            fromFrame,
            toFrame,
        });
    }
    if (!Number.isFinite(tdbSeconds)) {
        failInvariant('INV-004', 'Frame transform requires a finite explicit TDB seconds value', {
            tdbSeconds,
        });
    }
    if (fromFrame === toFrame) {
        return {
            ...state,
            frame: toFrame,
        };
    }
    assertSupportedTransform(fromFrame, toFrame);
    const earthState = fromFrame === FRAME_GCRS_EARTH || toFrame === FRAME_GCRS_EARTH
        ? resolveEarthHeliocentricState(tdbSeconds)
        : null;
    const jupiterState = fromFrame === FRAME_JUPITER_J2000_ICRF || toFrame === FRAME_JUPITER_J2000_ICRF
        ? resolveJupiterHeliocentricState(tdbSeconds)
        : null;
    const marsState = fromFrame === FRAME_MARS_J2000_ICRF || toFrame === FRAME_MARS_J2000_ICRF
        ? resolveMarsHeliocentricState(tdbSeconds)
        : null;
    const saturnState = fromFrame === FRAME_SATURN_J2000_ICRF || toFrame === FRAME_SATURN_J2000_ICRF
        ? resolveSaturnHeliocentricState(tdbSeconds)
        : null;
    if (fromFrame === FRAME_HELIO_J2000_ICRF && toFrame === FRAME_GCRS_EARTH) {
        return {
            ...state,
            positionM: subtractVec3(state.positionM, earthState.positionM),
            velocityMps: subtractVec3(state.velocityMps, earthState.velocityMps),
            frame: FRAME_GCRS_EARTH,
        };
    }
    if (fromFrame === FRAME_GCRS_EARTH && toFrame === FRAME_HELIO_J2000_ICRF) {
        return {
            ...state,
            positionM: addVec3(state.positionM, earthState.positionM),
            velocityMps: addVec3(state.velocityMps, earthState.velocityMps),
            frame: FRAME_HELIO_J2000_ICRF,
        };
    }
    if (fromFrame === FRAME_HELIO_J2000_ICRF && toFrame === FRAME_JUPITER_J2000_ICRF) {
        return {
            ...state,
            positionM: subtractVec3(state.positionM, jupiterState.positionM),
            velocityMps: subtractVec3(state.velocityMps, jupiterState.velocityMps),
            frame: FRAME_JUPITER_J2000_ICRF,
        };
    }
    if (fromFrame === FRAME_HELIO_J2000_ICRF && toFrame === FRAME_MARS_J2000_ICRF) {
        return {
            ...state,
            positionM: subtractVec3(state.positionM, marsState.positionM),
            velocityMps: subtractVec3(state.velocityMps, marsState.velocityMps),
            frame: FRAME_MARS_J2000_ICRF,
        };
    }
    if (fromFrame === FRAME_MARS_J2000_ICRF && toFrame === FRAME_HELIO_J2000_ICRF) {
        return {
            ...state,
            positionM: addVec3(state.positionM, marsState.positionM),
            velocityMps: addVec3(state.velocityMps, marsState.velocityMps),
            frame: FRAME_HELIO_J2000_ICRF,
        };
    }
    if (fromFrame === FRAME_HELIO_J2000_ICRF && toFrame === FRAME_SATURN_J2000_ICRF) {
        return {
            ...state,
            positionM: subtractVec3(state.positionM, saturnState.positionM),
            velocityMps: subtractVec3(state.velocityMps, saturnState.velocityMps),
            frame: FRAME_SATURN_J2000_ICRF,
        };
    }
    if (fromFrame === FRAME_SATURN_J2000_ICRF && toFrame === FRAME_HELIO_J2000_ICRF) {
        return {
            ...state,
            positionM: addVec3(state.positionM, saturnState.positionM),
            velocityMps: addVec3(state.velocityMps, saturnState.velocityMps),
            frame: FRAME_HELIO_J2000_ICRF,
        };
    }
    return {
        ...state,
        positionM: addVec3(state.positionM, jupiterState.positionM),
        velocityMps: addVec3(state.velocityMps, jupiterState.velocityMps),
        frame: FRAME_HELIO_J2000_ICRF,
    };
}
