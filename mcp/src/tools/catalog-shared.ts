import {
  createLambertScreenIndex,
  validateLambertScreenCache,
  type LambertScreenCache,
  type LambertScreenResult,
  type LambertScreenStatus
} from '../../../src/v2/boundary/lambert-screen-cache.js';
import {
  ingestSlice9Fixture,
  type Slice9CanonicalFixture,
  type Slice9Fixture,
  type Slice9NeaBody
} from '../../../src/v2/boundary/slice9-nea-catalog.js';
import {
  cachedC3GridFromMetadata,
  type CachedC3Grid
} from '../../../src/v2/boundary/c3-grid.js';
import { isNotAValidTarget } from '../../../src/v2/porkchop/eligibility.js';
import { quantity, type SourceRef } from '../envelope/index.js';
import { gitCommitForPath, readRepoJson } from '../resources/repo.js';
import { loadSupportData } from './eligibility-shared.js';
import type { BestWindowEligibility } from './best-window.js';
import { nearZeroC3EnvelopeField } from './near-zero-c3.js';

export const CATALOG_FIXTURE_PATH = 'tests/fixtures/v2/nea-catalog-slice9.json';
export const CATALOG_BOUNDARY_PATH = 'src/v2/boundary/slice9-nea-catalog.ts';
export const SCREEN_CACHE_PATH = 'tests/fixtures/v2/lambert-screen-cache.json';
export const SCREEN_BOUNDARY_PATH = 'src/v2/boundary/lambert-screen-cache.ts';

export const SCREENING_STATUS_VALUES = [
  'low_departure_c3',
  'high_departure_c3',
  'lambert_unconvergeable',
  'propagator_failed'
] as const satisfies readonly LambertScreenStatus[];

/**
 * Nova's V3 (S20_TAIL3 R2, audit A2-04): the assumption both catalog tools carry whenever an answer
 * includes an L0 body. The tools still list it (SS9.23 item 1); its cached screen row is not served.
 */
export const L0_SCREENING_ASSUMPTION =
  'An L0 body (destroyed, disintegrated or hyperbolic) is listed with its screening fields null: this server computes no transfer windows for it.';

/** Whether a designation is an L0 body (the tier the eligibility check refuses by name). */
export async function l0Designations(): Promise<ReadonlySet<string>> {
  l0Promise ??= loadSupportData().then(
    (support) => new Set([...support].filter(([, tier]) => isNotAValidTarget(tier)).map(([designation]) => designation))
  );
  return l0Promise;
}

/** Built once: the support data is loaded once and never changes while the server runs. */
let l0Promise: Promise<ReadonlySet<string>> | null = null;

export interface CatalogContext {
  catalog: Slice9CanonicalFixture;
  screenByBodyId: Map<string, LambertScreenResult>;
  screeningGrid: CachedC3Grid;
  provenance: SourceRef[];
}

export interface BodySummary {
  bodyId: string;
  spkId: string;
  designation: string;
  name: string | null;
  orbitClass: string;
  screeningStatus: LambertScreenStatus;
  inv014Tier: string;
  minC3: ReturnType<typeof quantity> | null;
  nearZeroC3: ReturnType<typeof nearZeroC3EnvelopeField>;
  grid: CachedC3Grid;
  /** Whether the cached best window passes orbitSupport (R1); null for an L0 body or a body with no window. */
  bestWindowEligibility: BestWindowEligibility | null;
}

/** An L0 body's summary: listed, with every screen-cache field null (V3). */
export type L0BodySummary = Omit<BodySummary, 'screeningStatus' | 'minC3' | 'nearZeroC3' | 'grid'> & {
  screeningStatus: null;
  minC3: null;
  nearZeroC3: null;
  grid: null;
};

let contextPromise: Promise<CatalogContext> | null = null;

export async function loadCatalogContext(): Promise<CatalogContext> {
  if (contextPromise !== null) {
    return contextPromise;
  }

  contextPromise = (async () => {
    const [catalogRaw, screenRaw] = await Promise.all([
      readRepoJson<Slice9Fixture>(CATALOG_FIXTURE_PATH),
      readRepoJson<LambertScreenCache>(SCREEN_CACHE_PATH)
    ]);
    const catalog = ingestSlice9Fixture(catalogRaw);
    const screenCache = validateLambertScreenCache(screenRaw);
    const screenIndex = createLambertScreenIndex(screenCache);

    return {
      catalog,
      screenByBodyId: screenIndex.byBodyId,
      screeningGrid: cachedC3GridFromMetadata(screenCache.metadata),
      provenance: [
        {
          id: 'catalog-boundary',
          kind: 'repo',
          path: CATALOG_BOUNDARY_PATH,
          commit: gitCommitForPath(CATALOG_BOUNDARY_PATH),
          confidence: 'derived',
          note: `Runtime validation of ${CATALOG_FIXTURE_PATH}`
        },
        {
          id: 'screen-cache-boundary',
          kind: 'repo',
          path: SCREEN_BOUNDARY_PATH,
          commit: gitCommitForPath(SCREEN_BOUNDARY_PATH),
          confidence: 'derived',
          note: `Runtime validation of ${SCREEN_CACHE_PATH}`
        }
      ]
    };
  })();

  return contextPromise;
}

export function bodySummary(body: Slice9NeaBody, screen: LambertScreenResult, grid: CachedC3Grid): BodySummary;
export function bodySummary(body: Slice9NeaBody, screen: LambertScreenResult, grid: CachedC3Grid, l0: boolean, windowEligibility?: BestWindowEligibility | null): BodySummary | L0BodySummary;
export function bodySummary(body: Slice9NeaBody, screen: LambertScreenResult, grid: CachedC3Grid, l0 = false, windowEligibility: BestWindowEligibility | null = null): BodySummary | L0BodySummary {
  if (l0) {
    return {
      bodyId: body.bodyId,
      spkId: String(body.spkId),
      designation: body.designation,
      name: body.name,
      orbitClass: body.orbitClass,
      screeningStatus: null,
      inv014Tier: body.inv014Tier,
      minC3: null,
      nearZeroC3: null,
      grid: null,
      bestWindowEligibility: null
    };
  }
  return {
    bodyId: body.bodyId,
    spkId: String(body.spkId),
    designation: body.designation,
    name: body.name,
    orbitClass: body.orbitClass,
    screeningStatus: screen.status,
    inv014Tier: body.inv014Tier,
    minC3: screen.minC3 === null
      ? null
      : quantity(screen.minC3, 'km^2/s^2', {
          confidence: 'derived',
          sourceIds: ['screen-cache-boundary']
        }),
    nearZeroC3: nearZeroC3EnvelopeField(screen.minC3),
    grid,
    bestWindowEligibility: windowEligibility
  };
}

export function fullBodyRecord(
  body: Slice9NeaBody,
  screen: LambertScreenResult | null,
  grid: CachedC3Grid,
  l0 = false,
  windowEligibility: BestWindowEligibility | null = null
): Record<string, unknown> {
  return {
    bodyId: body.bodyId,
    bodyClass: body.bodyClass,
    designation: body.designation,
    spkId: String(body.spkId),
    name: body.name,
    class: body.class,
    orbitClass: body.orbitClass,
    flags: {
      isCuratedNea: body.isCuratedNea,
      neo: body.neo,
      pha: body.pha,
      anchorSource: body.anchorSource
    },
    physical: {
      absoluteMagnitudeH: nullableQuantity(body.H, 'mag'),
      slopeParameterG: nullableQuantity(body.G, 'unitless'),
      estimatedRadius: nullableQuantity(body.estimatedRadiusM, 'm')
    },
    orbitQuality: {
      conditionCode: nullableQuantity(body.conditionCode, 'unitless'),
      dataArc: nullableQuantity(body.dataArcDays, 'days'),
      observationsUsed: nullableQuantity(body.nObsUsed, 'count'),
      sigmaA: nullableQuantity(body.sigmaA, 'au'),
      sigmaE: nullableQuantity(body.sigmaE, 'unitless'),
      qualityRank: quantity(body.qualityRank, 'unitless', {
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      }),
      inv014Tier: body.inv014Tier
    },
    elements: {
      frame: body.elementsFrame,
      eccentricityBand: body.eccentricityBand,
      semiMajorAxis: quantity(body.elements.aM, 'm', {
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      }),
      eccentricity: quantity(body.elements.e, 'unitless', {
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      }),
      inclination: quantity(body.elements.iRad, 'rad', {
        frame: body.elementsFrame,
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      }),
      longitudeAscendingNode: quantity(body.elements.omRad, 'rad', {
        frame: body.elementsFrame,
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      }),
      argumentOfPeriapsis: quantity(body.elements.wRad, 'rad', {
        frame: body.elementsFrame,
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      }),
      meanAnomaly: quantity(body.elements.maRad, 'rad', {
        frame: body.elementsFrame,
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      }),
      epochTdb: quantity(body.elements.epochTdbSeconds, 's since J2000 TDB', {
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      })
    },
    screening: screen === null ? null : l0 ? {
      screeningStatus: null,
      minC3: null,
      nearZeroC3: null,
      grid: null,
      minC3Date: null,
      minC3TofDays: null,
      isCoOrbital: null
    } : {
      screeningStatus: screen.status,
      minC3: screen.minC3 === null
        ? null
        : quantity(screen.minC3, 'km^2/s^2', {
            confidence: 'derived',
            sourceIds: ['screen-cache-boundary']
          }),
      nearZeroC3: nearZeroC3EnvelopeField(screen.minC3),
      grid,
      minC3Date: screen.minC3Date,
      minC3TofDays: screen.minC3TofDays === null
        ? null
        : quantity(screen.minC3TofDays, 'days', {
            confidence: 'derived',
            sourceIds: ['screen-cache-boundary']
          }),
      isCoOrbital: screen.isCoOrbital
    },
    bestWindowEligibility: windowEligibility
  };
}

function nullableQuantity(value: number | null, units: string): ReturnType<typeof quantity> | null {
  return value === null
    ? null
    : quantity(value, units, {
        confidence: 'assumed',
        sourceIds: ['catalog-boundary']
      });
}
