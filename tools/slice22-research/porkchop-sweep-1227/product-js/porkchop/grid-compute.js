import { FRAME_HELIO_J2000_ICRF } from '../core/frames/ids.js';
import { GM_SUN_M3_S2 } from '../core/propagators/keplerian.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';
import { dlaDegFromVInf } from '../core/lambert/dla.js';
import { lambertMultiRev } from '../core/lambert/lambert-multi-rev.js';
import { assessSunArc } from './sun-arc.js';
import { isReturnDepartureAfterSupport, selectReturnBranch } from './return-selection.js';
const METERS_PER_KILOMETER = 1000;
const MU_SUN_KM3_S2 = GM_SUN_M3_S2 / (METERS_PER_KILOMETER ** 3);
export const RETURN_GRID_METADATA = {
    units: {
        velocities: 'km/s',
        vInf: 'km/s',
        C3: 'km^2/s^2',
        epochs: 'TDB seconds',
    },
    vectorFrame: FRAME_HELIO_J2000_ICRF,
};
function buildLinspace(start, end, count) {
    if (count <= 1) {
        return [start];
    }
    const step = (end - start) / (count - 1);
    return Array.from({ length: count }, (_, index) => start + step * index);
}
function jdTdbToSecondsSinceJ2000(jdTdb) {
    return (jdTdb - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
}
function writeKmFromMeters(target, positionM) {
    target[0] = positionM.x / METERS_PER_KILOMETER;
    target[1] = positionM.y / METERS_PER_KILOMETER;
    target[2] = positionM.z / METERS_PER_KILOMETER;
    return target;
}
function writeKmpsFromMps(target, velocityMps) {
    target[0] = velocityMps.x / METERS_PER_KILOMETER;
    target[1] = velocityMps.y / METERS_PER_KILOMETER;
    target[2] = velocityMps.z / METERS_PER_KILOMETER;
    return target;
}
function magnitude3(x, y, z) {
    return Math.hypot(x, y, z);
}
function mapBranches(result, earthPositionKm, earthVelocityKmps, asteroidPositionKm, asteroidVelocityKmps, muKm3S2, M) {
    const branches = new Array(result.branches.length);
    for (let index = 0; index < result.branches.length; index += 1) {
        const branch = result.branches[index];
        const vInfDepX = branch.v1[0] - earthVelocityKmps[0];
        const vInfDepY = branch.v1[1] - earthVelocityKmps[1];
        const vInfDepZ = branch.v1[2] - earthVelocityKmps[2];
        const vInfArrX = branch.v2[0] - asteroidVelocityKmps[0];
        const vInfArrY = branch.v2[1] - asteroidVelocityKmps[1];
        const vInfArrZ = branch.v2[2] - asteroidVelocityKmps[2];
        const vInfDep = magnitude3(vInfDepX, vInfDepY, vInfDepZ);
        const vInfArr = magnitude3(vInfArrX, vInfArrY, vInfArrZ);
        const dlaDeg = branch.converged ? dlaDegFromVInf(vInfDepX, vInfDepY, vInfDepZ) : null;
        const sunArc = branch.converged
            ? assessSunArc(earthPositionKm, branch.v1, asteroidPositionKm, muKm3S2, M)
            : undefined;
        branches[index] = {
            branch: branch.branch,
            converged: branch.converged,
            c3: vInfDep * vInfDep,
            vInfDep,
            vInfArr,
            dlaDeg,
            x: branch.x,
            v1: branch.v1,
            v2: branch.v2,
            ...(sunArc?.refusalReason === undefined ? {} : { refusalReason: sunArc.refusalReason }),
        };
    }
    return branches;
}
/**
 * Status of a cell with no selected branch (DEC-20-14, SLICE_20 SS9.11 item 9a):
 * 'through-sun' when at least one branch converged and every converged branch
 * is refused through the Sun; otherwise 'stall'.
 */
export function statusWithoutSelection(branches) {
    let anyConverged = false;
    for (const branch of branches) {
        if (!branch.converged)
            continue;
        anyConverged = true;
        if (branch.refusalReason !== 'through-sun')
            return 'stall';
    }
    return anyConverged ? 'through-sun' : 'stall';
}
function resolveSelectedBranch(branches) {
    let selectedIndex = null;
    let selectedC3 = Number.POSITIVE_INFINITY;
    for (let index = 0; index < branches.length; index += 1) {
        const branch = branches[index];
        if (!branch.converged || branch.refusalReason !== undefined) {
            continue;
        }
        if (branch.c3 < selectedC3) {
            selectedC3 = branch.c3;
            selectedIndex = index;
        }
    }
    return selectedIndex;
}
function arrivalDeclinationDeg(vector) {
    // Return declination follows OQ-20-6's +Z-north convention in the same
    // heliocentric ICRF (equatorial-aligned J2000) frame used directly by dla.ts.
    const magnitude = magnitude3(vector[0], vector[1], vector[2]);
    return magnitude > 0 && Number.isFinite(magnitude)
        ? Math.atan2(vector[2], Math.hypot(vector[0], vector[1])) * 180 / Math.PI
        : null;
}
function notEvaluatedReturnFields() {
    return {
        bPlane: null,
        entryFlightPathAngle: null,
        entryLocation: null,
        atmosphereRelativeEntrySpeed: null,
        earthMoonCapture: null,
        catchFeasibility: null,
    };
}
function notSuppliedReturnMetadata(bodyMetadata) {
    return [
        ...(bodyMetadata?.elementProvenance === undefined ? ['elementProvenance'] : []),
        ...(bodyMetadata?.tier === undefined ? ['tier'] : []),
    ];
}
function mapReturnBranches(result, asteroidPositionKm, asteroidVelocityKmps, earthPositionKm, earthVelocityKmps, asteroidDepartureTdbSeconds, earthArrivalTdbSeconds, asteroidDepartureJd, muKm3S2, M, supportBoundary, bodyMetadata) {
    const notSupplied = notSuppliedReturnMetadata(bodyMetadata);
    return result.branches.map((branch) => {
        const vInfEX = branch.v2[0] - earthVelocityKmps[0];
        const vInfEY = branch.v2[1] - earthVelocityKmps[1];
        const vInfEZ = branch.v2[2] - earthVelocityKmps[2];
        const vInfAsteroidDepartureX = branch.v1[0] - asteroidVelocityKmps[0];
        const vInfAsteroidDepartureY = branch.v1[1] - asteroidVelocityKmps[1];
        const vInfAsteroidDepartureZ = branch.v1[2] - asteroidVelocityKmps[2];
        const vInfE = [vInfEX, vInfEY, vInfEZ];
        const vInfAsteroidDeparture = [
            vInfAsteroidDepartureX,
            vInfAsteroidDepartureY,
            vInfAsteroidDepartureZ,
        ];
        const sunArc = branch.converged
            ? assessSunArc(asteroidPositionKm, branch.v1, earthPositionKm, muKm3S2, M)
            : undefined;
        return {
            branch: branch.branch,
            converged: branch.converged,
            asteroidDepartureTdbSeconds,
            earthArrivalTdbSeconds,
            vInfE,
            vInfEKmps: magnitude3(vInfEX, vInfEY, vInfEZ),
            arrivalC3: vInfEX * vInfEX + vInfEY * vInfEY + vInfEZ * vInfEZ,
            vInfAsteroidDeparture,
            vInfAsteroidDepartureKmps: magnitude3(vInfAsteroidDepartureX, vInfAsteroidDepartureY, vInfAsteroidDepartureZ),
            v1: branch.v1,
            v2: branch.v2,
            M,
            muKm3S2,
            arrivalDeclinationDeg: arrivalDeclinationDeg(vInfE),
            ...(sunArc?.refusalReason === undefined ? {} : { refusalReason: sunArc.refusalReason }),
            elementProvenance: bodyMetadata?.elementProvenance ?? null,
            tier: bodyMetadata?.tier ?? null,
            notSupplied,
            departureAfterSupport: isReturnDepartureAfterSupport(asteroidDepartureJd, supportBoundary),
            notEvaluated: notEvaluatedReturnFields(),
        };
    });
}
export function computePorkchopGrid(bodyElements, gridParams, M, deps) {
    const solveLambert = deps.solveLambert ?? lambertMultiRev;
    const depGridJd = buildLinspace(gridParams.depStartJD, gridParams.depEndJD, gridParams.nDep);
    const tofGridDays = buildLinspace(gridParams.tofMinDays, gridParams.tofMaxDays, gridParams.nTof);
    const startedAtMs = deps.nowMs?.();
    const totalCellCount = depGridJd.length * tofGridDays.length;
    const cells = new Array(totalCellCount);
    const earthPositionKm = [0, 0, 0];
    const earthVelocityKmps = [0, 0, 0];
    const asteroidPositionKm = [0, 0, 0];
    const asteroidVelocityKmps = [0, 0, 0];
    let cellIndex = 0;
    for (const depJD of depGridJd) {
        const departureTdbSeconds = jdTdbToSecondsSinceJ2000(depJD);
        const earthState = deps.getEarthStateAtTdbSeconds(departureTdbSeconds);
        writeKmFromMeters(earthPositionKm, earthState.positionM);
        writeKmpsFromMps(earthVelocityKmps, earthState.velocityMps);
        for (const tofDays of tofGridDays) {
            const tofSeconds = tofDays * SECONDS_PER_DAY;
            const arrivalTdbSeconds = departureTdbSeconds + tofSeconds;
            const asteroidState = deps.propagateTargetStateAtTdbSeconds(bodyElements, arrivalTdbSeconds);
            writeKmFromMeters(asteroidPositionKm, asteroidState.positionM);
            writeKmpsFromMps(asteroidVelocityKmps, asteroidState.velocityMps);
            const lambertResult = solveLambert(earthPositionKm, asteroidPositionKm, tofSeconds, MU_SUN_KM3_S2, M, true);
            if (lambertResult === null) {
                cells[cellIndex] = {
                    depJD,
                    tofDays,
                    status: 'no_solution',
                    M,
                    branches: [],
                    selectedBranch: null,
                };
                cellIndex += 1;
                continue;
            }
            const branches = mapBranches(lambertResult, earthPositionKm, earthVelocityKmps, asteroidPositionKm, asteroidVelocityKmps, MU_SUN_KM3_S2, M);
            const selectedBranch = resolveSelectedBranch(branches);
            cells[cellIndex] = {
                depJD,
                tofDays,
                status: selectedBranch === null ? statusWithoutSelection(branches) : 'ok',
                M,
                branches,
                selectedBranch,
            };
            cellIndex += 1;
        }
    }
    const endedAtMs = deps.nowMs?.();
    return {
        cells,
        compute_ms: typeof startedAtMs === 'number' && typeof endedAtMs === 'number'
            ? endedAtMs - startedAtMs
            : 0,
    };
}
/**
 * Sibling K1 return kernel (DEC-20-1/3). The endpoint roles are deliberately
 * explicit: r1 is the asteroid at departure and r2 is Earth at arrival. The
 * Lambert call uses the same injected solver and arguments as outbound:
 * (r1, r2, tofSeconds, MU_SUN_KM3_S2, M, true).
 */
export function computeReturnPorkchopGrid(bodyElements, gridParams, M, deps, earthMaxTdbSeconds, bodyMetadata) {
    const solveLambert = deps.solveLambert ?? lambertMultiRev;
    const depGridJd = buildLinspace(gridParams.depStartJD, gridParams.depEndJD, gridParams.nDep);
    const tofGridDays = buildLinspace(gridParams.tofMinDays, gridParams.tofMaxDays, gridParams.nTof);
    const startedAtMs = deps.nowMs?.();
    const totalCellCount = depGridJd.length * tofGridDays.length;
    const cells = new Array(totalCellCount);
    const asteroidPositionKm = [0, 0, 0];
    const asteroidVelocityKmps = [0, 0, 0];
    const earthPositionKm = [0, 0, 0];
    const earthVelocityKmps = [0, 0, 0];
    let earthSpanRefusedCount = 0;
    let cellIndex = 0;
    for (const depJD of depGridJd) {
        const asteroidDepartureTdbSeconds = jdTdbToSecondsSinceJ2000(depJD);
        const asteroidState = deps.propagateTargetStateAtTdbSeconds(bodyElements, asteroidDepartureTdbSeconds);
        writeKmFromMeters(asteroidPositionKm, asteroidState.positionM);
        writeKmpsFromMps(asteroidVelocityKmps, asteroidState.velocityMps);
        for (const tofDays of tofGridDays) {
            const tofSeconds = tofDays * SECONDS_PER_DAY;
            const earthArrivalTdbSeconds = asteroidDepartureTdbSeconds + tofSeconds;
            if (earthArrivalTdbSeconds > earthMaxTdbSeconds) {
                earthSpanRefusedCount += 1;
                cells[cellIndex] = {
                    depJD,
                    tofDays,
                    status: 'earth-span',
                    M,
                    asteroidDepartureTdbSeconds,
                    earthArrivalTdbSeconds,
                    earthLastSampleTdbSeconds: earthMaxTdbSeconds,
                    refusalReason: 'earth-span',
                    branches: [],
                    selectedBranch: null,
                };
                cellIndex += 1;
                continue;
            }
            const earthState = deps.getEarthStateAtTdbSeconds(earthArrivalTdbSeconds);
            writeKmFromMeters(earthPositionKm, earthState.positionM);
            writeKmpsFromMps(earthVelocityKmps, earthState.velocityMps);
            const lambertResult = solveLambert(asteroidPositionKm, earthPositionKm, tofSeconds, MU_SUN_KM3_S2, M, true);
            if (lambertResult === null) {
                cells[cellIndex] = {
                    depJD,
                    tofDays,
                    status: 'no_solution',
                    M,
                    asteroidDepartureTdbSeconds,
                    earthArrivalTdbSeconds,
                    branches: [],
                    selectedBranch: null,
                };
                cellIndex += 1;
                continue;
            }
            const branches = mapReturnBranches(lambertResult, asteroidPositionKm, asteroidVelocityKmps, earthPositionKm, earthVelocityKmps, asteroidDepartureTdbSeconds, earthArrivalTdbSeconds, depJD, MU_SUN_KM3_S2, M, gridParams.supportBoundary, bodyMetadata);
            const selectedBranch = selectReturnBranch(branches);
            cells[cellIndex] = {
                depJD,
                tofDays,
                status: selectedBranch === null ? statusWithoutSelection(branches) : 'ok',
                M,
                asteroidDepartureTdbSeconds,
                earthArrivalTdbSeconds,
                branches,
                selectedBranch,
            };
            cellIndex += 1;
        }
    }
    const endedAtMs = deps.nowMs?.();
    return {
        cells,
        earthSpanRefusedCount,
        metadata: RETURN_GRID_METADATA,
        compute_ms: typeof startedAtMs === 'number' && typeof endedAtMs === 'number'
            ? endedAtMs - startedAtMs
            : 0,
    };
}
