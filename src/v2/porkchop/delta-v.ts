import { GM_EARTH_M3_S2 } from '../core/constants/physical.js';
import type { MissionMode } from './launch-vehicles.js';

export const EARTH_MU_KM3_PER_S2 = GM_EARTH_M3_S2 / 1_000_000_000;
export const LEO_PARKING_RADIUS_KM = 6_578.137;
export const STATIONKEEPING_DV_KMPS = 0.150;
export const DV_MARGIN_FRACTION = 0.10;

export interface DeltaVStackBreakdown {
  readonly injectionKmps: number;
  readonly rendezvousKmps: number;
  readonly departureKmps: number;
  readonly entryControlKmps: number;
  readonly stationkeepingKmps: number;
  readonly subtotalKmps: number;
  readonly marginKmps: number;
  readonly totalKmps: number;
}

export function injectionDvFromC3(
  c3Km2PerS2: number,
  muKm3PerS2 = EARTH_MU_KM3_PER_S2,
  parkingRadiusKm = LEO_PARKING_RADIUS_KM,
): number {
  const circularVelocityKmps = Math.sqrt(muKm3PerS2 / parkingRadiusKm);
  const hyperbolicPerigeeVelocityKmps = Math.sqrt(c3Km2PerS2 + (2 * muKm3PerS2) / parkingRadiusKm);
  return hyperbolicPerigeeVelocityKmps - circularVelocityKmps;
}

export function rendezvousDvFromVInf(vInfArrKmps: number): number {
  return vInfArrKmps;
}

/** The paired return's two sample-return burns, km/s (porkchop/sample-return.ts). */
export interface PairedReturnBurnsKmps {
  readonly departureKmps: number;
  readonly entryControlKmps: number;
}

/**
 * A one-way rendezvous ends at the target. Sample return also pays the paired return's
 * asteroid-departure burn and any entry control (SS9.21 E-R2, E-R3), so it cannot be built
 * without a paired return: there is no symmetric stand-in.
 */
export function buildDeltaVStack(
  c3Km2PerS2: number,
  vInfArrKmps: number,
  missionMode: MissionMode,
  pairedReturn?: PairedReturnBurnsKmps,
): DeltaVStackBreakdown {
  const returnBurns = missionMode === 'sample-return' ? pairedReturn : { departureKmps: 0, entryControlKmps: 0 };
  if (returnBurns === undefined) {
    throw new Error('A sample-return \u0394V stack needs the paired return');
  }
  const injectionKmps = injectionDvFromC3(c3Km2PerS2);
  const rendezvousKmps = rendezvousDvFromVInf(vInfArrKmps);
  const { departureKmps, entryControlKmps } = returnBurns;
  const stationkeepingKmps = STATIONKEEPING_DV_KMPS;
  const subtotalKmps = injectionKmps + rendezvousKmps + departureKmps + entryControlKmps + stationkeepingKmps;
  const marginKmps = subtotalKmps * DV_MARGIN_FRACTION;
  return {
    injectionKmps,
    rendezvousKmps,
    departureKmps,
    entryControlKmps,
    stationkeepingKmps,
    subtotalKmps,
    marginKmps,
    totalKmps: subtotalKmps + marginKmps,
  };
}
