// Pure ?bodies= URL codec for the compare view (DEC-17-6: shareable URL
// ?bodies=<id,id,...> on /v2/compare/, cap 5). S-S17-A3PREP-2026-08-05-A.
// Zero imports from app/ or view code; the compare entry consumes this.

export const COMPARE_BODIES_PARAM = 'bodies';

/**
 * DEC-17-6 compare multi-select cap. Mirrored (necessarily — this pure
 * module cannot import app code) as SELECTED_BODY_SET_CAP in
 * src/v2/app/ui-store/store.ts; keep the two in step.
 */
export const COMPARE_BODIES_CAP = 5;

// Body ids in the catalog are short alphanumeric tokens, possibly with
// internal spaces, hyphens, or underscores (designation-derived). Anything
// else — empty, over-long, or carrying URL/HTML metacharacters — is junk
// and is dropped, not escaped.
const VALID_BODY_ID = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,31}$/;

function sanitize(rawIds: Iterable<string>): string[] {
  const out: string[] = [];
  for (const raw of rawIds) {
    const id = String(raw).trim();
    if (id.length === 0 || !VALID_BODY_ID.test(id)) {
      continue;
    }
    if (out.includes(id)) {
      continue;
    }
    out.push(id);
    if (out.length === COMPARE_BODIES_CAP) {
      break;
    }
  }
  return out;
}

/**
 * Parse a query string (with or without a leading '?', or a full URL) into
 * a deduped, capped, junk-free list of body ids. A missing or empty
 * `bodies` parameter yields [].
 */
export function parseCompareBodies(search: string): string[] {
  let query = search;
  const questionIdx = query.indexOf('?');
  if (questionIdx !== -1) {
    query = query.slice(questionIdx + 1);
  }
  const raw = new URLSearchParams(query).get(COMPARE_BODIES_PARAM);
  if (raw === null) {
    return [];
  }
  return sanitize(raw.split(','));
}

/**
 * Serialize body ids into a `bodies=a,b` query fragment (no leading '?'),
 * applying the same sanitize/dedupe/cap rules. Empty input (or all-junk
 * input) yields '' — callers omit the parameter entirely.
 */
export function serializeCompareBodies(bodyIds: readonly string[]): string {
  const ids = sanitize(bodyIds);
  if (ids.length === 0) {
    return '';
  }
  return `${COMPARE_BODIES_PARAM}=${ids.map(encodeURIComponent).join(',')}`;
}

// ---------------------------------------------------------------------------
// ?unsupported= (DEC-20-6, SLICE_20 SS9.11 item 6). One parameter on both the
// compare and porkchop pages: `unsupported=show` turns the supported-windows
// filter OFF; absent, or any other value, leaves it ON. Nothing is stored
// between visits. The parameter is read and written without touching any
// other parameter's bytes (URLSearchParams would re-encode `bodies=a,b`).
// ---------------------------------------------------------------------------

export const UNSUPPORTED_PARAM = 'unsupported';
export const UNSUPPORTED_SHOW_VALUE = 'show';

function queryOf(search: string): string {
  const questionIdx = search.indexOf('?');
  const query = questionIdx === -1 ? search : search.slice(questionIdx + 1);
  const hashIdx = query.indexOf('#');
  return hashIdx === -1 ? query : query.slice(0, hashIdx);
}

function isUnsupportedPair(pair: string): boolean {
  const eq = pair.indexOf('=');
  let key = eq === -1 ? pair : pair.slice(0, eq);
  try {
    key = decodeURIComponent(key);
  } catch {
    // A malformed escape cannot name our parameter; compare it as written.
  }
  return key === UNSUPPORTED_PARAM;
}

/** true = the filter is ON (the default); false only for exactly `unsupported=show`. */
export function parseHideUnsupported(search: string): boolean {
  const raw = new URLSearchParams(queryOf(search)).get(UNSUPPORTED_PARAM);
  return raw !== UNSUPPORTED_SHOW_VALUE;
}

/**
 * The query string (with a leading '?', or '' when empty) for the requested
 * filter state: every other pair is kept byte for byte, every existing
 * `unsupported` pair is dropped, and `unsupported=show` is appended only when
 * the filter is off.
 */
export function withHideUnsupported(search: string, hideUnsupported: boolean): string {
  const pairs = queryOf(search).split('&').filter((pair) => pair !== '' && !isUnsupportedPair(pair));
  if (!hideUnsupported) {
    pairs.push(`${UNSUPPORTED_PARAM}=${UNSUPPORTED_SHOW_VALUE}`);
  }
  return pairs.length === 0 ? '' : `?${pairs.join('&')}`;
}
