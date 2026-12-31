/** The About page's list of measured position errors, built from data/ephemeris-chunks/errors.json. */
const BODIES = [
  ['sun', 'Sun'], ['mercury', 'Mercury'], ['venus', 'Venus'], ['earth', 'Earth'], ['moon', 'Moon'],
  ['mars', 'Mars'], ['jupiter', 'Jupiter'], ['saturn', 'Saturn'], ['uranus', 'Uranus'], ['neptune', 'Neptune'],
] as const;

export interface PositionErrorDoc {
  readonly bodies: Readonly<Record<string, { readonly maxKm: number }>>;
}

/** Each number is rounded up to 0.01 km, never down; a value below 0.01 km prints "under 0.01". */
function formatKm(km: number): string {
  // The tolerance keeps a value that is already a whole number of hundredths from being rounded up by float noise.
  return km < 0.01 ? 'under 0.01' : (Math.ceil(km * 100 - 1e-9) / 100).toFixed(2);
}

/** null when the document does not hold a number for every body: the page then says nothing rather than part. */
export function positionErrorList(doc: PositionErrorDoc | null): string | null {
  const entries: string[] = [];
  for (const [id, name] of BODIES) {
    const km = doc?.bodies?.[id]?.maxKm;
    if (typeof km !== 'number' || !Number.isFinite(km)) {
      return null;
    }
    entries.push(`${name} ${formatKm(km)}`);
  }
  return entries.join(', ');
}
