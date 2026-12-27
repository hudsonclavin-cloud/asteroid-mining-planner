import { FRAME_HELIO_J2000_ECLIPTIC } from '../frames/ids.js';
export const ASTEROID_DEFAULT_ALBEDO = 0.14;
export const ASTEROID_PROPAGATION_CADENCE_SECONDS = 86_400;
export const ASTEROID_KEPLERIAN_ERROR_BAR_M = 100_000_000;
export const ASTEROID_PROPAGATION_INVARIANT_ID = 'INV-012';
export const ASTEROID_ORBIT_LINE_THRESHOLD_H = 10.98;
function assertFinitePositive(value, label) {
    if (!Number.isFinite(value) || value <= 0) {
        throw new Error(`${label} must be a finite positive number`);
    }
}
export function isAsteroidBodyId(bodyId) {
    return bodyId.startsWith('asteroid-') && bodyId.length > 'asteroid-'.length;
}
export function toAsteroidBodyId(designation) {
    if (typeof designation !== 'string' || designation.length === 0) {
        throw new Error('Asteroid designation must be a non-empty string');
    }
    return `asteroid-${designation}`;
}
export function deriveAsteroidDiameterKmFromAbsoluteMagnitude(absoluteMagnitude, albedo = ASTEROID_DEFAULT_ALBEDO) {
    assertFinitePositive(albedo, 'Asteroid albedo');
    if (!Number.isFinite(absoluteMagnitude)) {
        throw new Error('Asteroid absolute magnitude H must be finite');
    }
    return (1329 / Math.sqrt(albedo)) * 10 ** (-absoluteMagnitude / 5);
}
export function deriveAsteroidRadiusMFromAbsoluteMagnitude(absoluteMagnitude, albedo = ASTEROID_DEFAULT_ALBEDO) {
    return deriveAsteroidDiameterKmFromAbsoluteMagnitude(absoluteMagnitude, albedo) * 500;
}
export function eccentricityBandForBody(eccentricity) {
    if (!Number.isFinite(eccentricity) || eccentricity < 0) {
        throw new Error('Asteroid eccentricity must be a finite non-negative number');
    }
    if (eccentricity < 0.1) {
        return 'A';
    }
    if (eccentricity < 0.2) {
        return 'B';
    }
    if (eccentricity < 0.3) {
        return 'C';
    }
    return 'D';
}
export function hasOrbitLineForBody(absoluteMagnitude) {
    if (!Number.isFinite(absoluteMagnitude)) {
        throw new Error('Asteroid absolute magnitude H must be finite');
    }
    return absoluteMagnitude < ASTEROID_ORBIT_LINE_THRESHOLD_H;
}
export function createAsteroidCatalogIndex(asteroids) {
    const byBodyId = new Map();
    const byDesignation = new Map();
    const bySpkId = new Map();
    const curatedNeas = [];
    for (const asteroid of asteroids) {
        if (!isAsteroidBodyId(asteroid.bodyId)) {
            throw new Error(`Invalid asteroid body id "${asteroid.bodyId}"`);
        }
        if (asteroid.bodyId !== toAsteroidBodyId(asteroid.designation)) {
            throw new Error(`Asteroid body id "${asteroid.bodyId}" does not match designation "${asteroid.designation}"`);
        }
        if (asteroid.elementsFrame !== FRAME_HELIO_J2000_ECLIPTIC) {
            throw new Error(`Asteroid "${asteroid.bodyId}" must use ${FRAME_HELIO_J2000_ECLIPTIC}; received ${asteroid.elementsFrame}`);
        }
        assertFinitePositive(asteroid.estimatedRadiusM, `${asteroid.bodyId}.estimatedRadiusM`);
        const orbitalEccentricity = asteroid.elements?.e;
        if (typeof orbitalEccentricity === 'number') {
            const expectedBand = eccentricityBandForBody(orbitalEccentricity);
            if (typeof asteroid.eccentricityBand !== 'undefined' && asteroid.eccentricityBand !== expectedBand) {
                throw new Error(`Asteroid "${asteroid.bodyId}" eccentricityBand mismatch: expected ${expectedBand}, received ${asteroid.eccentricityBand}`);
            }
        }
        const expectedHasOrbitLine = hasOrbitLineForBody(asteroid.H);
        if (typeof asteroid.hasOrbitLine !== 'undefined' && asteroid.hasOrbitLine !== expectedHasOrbitLine) {
            throw new Error(`Asteroid "${asteroid.bodyId}" hasOrbitLine mismatch: expected ${expectedHasOrbitLine}, received ${asteroid.hasOrbitLine}`);
        }
        if (byBodyId.has(asteroid.bodyId)) {
            throw new Error(`Duplicate asteroid body id "${asteroid.bodyId}"`);
        }
        if (byDesignation.has(asteroid.designation)) {
            throw new Error(`Duplicate asteroid designation "${asteroid.designation}"`);
        }
        if (bySpkId.has(asteroid.spkId)) {
            throw new Error(`Duplicate asteroid SPK id "${asteroid.spkId}"`);
        }
        byBodyId.set(asteroid.bodyId, asteroid);
        byDesignation.set(asteroid.designation, asteroid);
        bySpkId.set(asteroid.spkId, asteroid);
        if (asteroid.isCuratedNea) {
            curatedNeas.push(asteroid);
        }
    }
    return {
        byBodyId,
        byDesignation,
        bySpkId,
        curatedNeas,
    };
}
export function getAsteroidByDesignation(index, designation) {
    return index.byDesignation.get(designation);
}
export function getAsteroidBySpkId(index, spkId) {
    return index.bySpkId.get(spkId);
}
