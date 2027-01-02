import {
  ingestSlice3Fixture,
  ingestSlice4Fixture,
  ingestSlice6Fixture,
} from '../../boundary/horizons.js';
import type { CanonicalStateSample, HorizonsFixture } from '../../boundary/horizons.js';
export { loadSlice9NeaCatalogFixture } from '../../boundary/slice9-nea-catalog.js';
import type { BodyId } from '../../core/constants/bodies.js';
import { browserEphemerisLoader } from '../ephemeris/browser-ephemeris.js';

const slice3FixtureUrl = new URL(
  '../../data/horizons-jupiter-system-rolling.json',
  import.meta.url,
);

const slice4FixtureUrl = new URL(
  '../../data/horizons-saturn-system-rolling.json',
  import.meta.url,
);

const slice6FixtureUrl = new URL(
  '../../data/horizons-mars-system-rolling.json',
  import.meta.url,
);

async function fetchFixture(fixtureUrl: URL, label: string): Promise<HorizonsFixture> {
  const response = await fetch(fixtureUrl);
  if (!response.ok) {
    throw new Error(`Failed to load ${label}: ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as HorizonsFixture;
}

const CHUNK_BODY_IDS = ['mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn'] as const;

export async function loadSolarSystemStatesBrowser(): Promise<Record<BodyId, CanonicalStateSample[]>> {
  const [slice3Fixture, slice4Fixture, slice6Fixture] = await Promise.all([
    fetchFixture(slice3FixtureUrl, 'Slice 3 Jupiter-system fixture'),
    fetchFixture(slice4FixtureUrl, 'Slice 4 Saturn-system fixture'),
    fetchFixture(slice6FixtureUrl, 'Slice 6 Mars-system fixture'),
  ]);
  const system = {
    ...(ingestSlice3Fixture(slice3Fixture) as Record<BodyId, CanonicalStateSample[]>),
    ...(ingestSlice4Fixture(slice4Fixture) as Record<BodyId, CanonicalStateSample[]>),
    ...(ingestSlice6Fixture(slice6Fixture) as Record<BodyId, CanonicalStateSample[]>),
  };
  // The moons of Mars, Jupiter and Saturn set the page's dates; the planets and our Moon are read over exactly
  // those dates, from the files whose errors the About page states. The Sun is the scene's origin: no series.
  let startJd = Number.NEGATIVE_INFINITY;
  let endJd = Number.POSITIVE_INFINITY;
  for (const fixture of [slice3Fixture, slice4Fixture, slice6Fixture]) {
    for (const target of Object.values(fixture.targets)) {
      startJd = Math.max(startJd, target.records[0][0]);
      endJd = Math.min(endJd, target.records[target.records.length - 1][0]);
    }
  }
  const loader = browserEphemerisLoader();
  const planets = await Promise.all(CHUNK_BODY_IDS.map(async (bodyId) => {
    const states = await loader.loadBodyStates(bodyId, startJd, endJd);
    return [bodyId, states.map((state) => ({ bodyId, state }))] as const;
  }));
  return { ...system, ...Object.fromEntries(planets) } as Record<BodyId, CanonicalStateSample[]>;
}
