/**
 * The page-side source of ephemeris chunks: one fetch per manifest and per chunk file per page load (loadOnce),
 * and the Earth series the porkchop, Compare and mission-overlay code read.
 */
import {
  createEphemerisChunkLoader,
  type EphemerisChunkLoader,
  type EphemerisChunkManifest,
} from '../../boundary/ephemeris-chunks.js';
import { loadOnce } from '../../boundary/resource-once.js';
import type { CanonicalState } from '../../core/index.js';

const manifestUrl = new URL('../../data/ephemeris-chunks/manifest.json', import.meta.url);

function chunkUrl(file: string): URL {
  const name = file.endsWith('.bin') ? file.slice(0, -4) : file;
  return new URL(`../../data/ephemeris-chunks/${name}.bin`, import.meta.url);
}

async function fetchOk(url: URL, label: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${label}: ${response.status} ${response.statusText}`);
  }
  return response;
}

const browserLoader: EphemerisChunkLoader = createEphemerisChunkLoader({
  loadManifest: () =>
    loadOnce(String(manifestUrl), async () =>
      (await (await fetchOk(manifestUrl, 'ephemeris chunk manifest')).json()) as EphemerisChunkManifest),
  loadChunk: (file) => {
    const url = chunkUrl(file);
    return loadOnce(String(url), async () =>
      new Uint8Array(await (await fetchOk(url, `ephemeris chunk ${file}`)).arrayBuffer()));
  },
});

/**
 * The span the porkchop, Compare and mission-overlay code read Earth over: 2026-01-01 to 2040-12-31 TDB, the span
 * of the six-body fixture those pages used to download whole. Asking for exactly this span keeps every number
 * those pages show unchanged; a later slice widens it once the pages are meant to use more of the data.
 */
export const EARTH_LONG_WINDOW_JD = Object.freeze({ startJd: 2461041.5, endJd: 2466519.5 });

/** Earth's heliocentric states over EARTH_LONG_WINDOW_JD, from the Earth chunks only. */
export function loadEarthLongWindowStates(): Promise<CanonicalState[]> {
  return browserLoader.loadBodyStates('earth', EARTH_LONG_WINDOW_JD.startJd, EARTH_LONG_WINDOW_JD.endJd);
}

export function browserEphemerisLoader(): EphemerisChunkLoader {
  return browserLoader;
}
