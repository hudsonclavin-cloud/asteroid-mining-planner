import { h, type ComponentChildren } from 'preact';
import { formatJdC3GridLabel } from '../../boundary/c3-grid.js';
import { BUILD_ID } from '../../porkchop/build-id.js';
import type { Slice9AnchorSource } from '../../boundary/slice9-nea-catalog.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../../core/units.js';
import type { GridDescriptor } from '../design/components/C3Value.js';
import { formatVInfKmps, VInfValue } from '../design/components/VInfValue.js';
import { returnEpochAge } from '../../porkchop/epoch-age.js';
import { formatJdTdb, formatJdTdbIsoDate, formatTdbSecondsIsoMinute } from '../../porkchop/format-jd.js';
import type {
  ComputedPairedReturnState,
  PairedReturnGridMeta,
  PairedReturnState,
} from '../../porkchop/paired-return-controller.js';
import type { PairedReturnDerivation } from '../../porkchop/paired-return-view.js';
import { buildReturnGridExport } from '../../porkchop/return-grid-export.js';
import { countReturnCells, type ReturnCellCounts } from '../../porkchop/return-cell-counts.js';
import {
  ANCHOR_SOURCE_SBDB,
  ANCHOR_SOURCE_STALE_UNANCHORED,
  anchorSourceReanchoredText,
  arrivalDeclinationText,
  asteroidDepartureVInfText,
  earthArrivalText,
  earthSpanRefusedText,
  entryControlDvText,
  entrySpeedAboveText,
  entrySpeedWithinText,
  epochAgeText,
  hiddenReturnCellsNotice,
  noSupportedReturnNotice,
  orbitElementsText,
  RETURN_LEG_COMPUTING,
  RETURN_LEG_DOWNLOAD,
  RETURN_LEG_EMPTY,
  RETURN_LEG_NO_OUTBOUND,
  RETURN_LEG_NOT_EVALUATED,
  RETURN_LEG_TITLE,
  RETURN_LEG_VECTOR_LABELS,
  RETURN_LEG_VECTOR_UNIT_FRAME,
  RETURN_LEG_VECTORS_SUMMARY,
  RETURN_NONE_CONVERGED,
  returnAllEarthSpanText,
  returnDatesText,
  returnLegErrorText,
  returnNotPropagatableText,
  returnSearchWindowText,
  revolutionsText,
  shownReturnCellsNotice,
  throughSunRefusedText,
  vInfNotComputedText,
  type ReturnLegNotice,
} from '../../porkchop/return-leg-copy.js';
import type { SupportBoundary } from '../../porkchop/support-boundary.js';

// The Return leg panel (S20 Front D, dispatch 2, step 2): renders the porkchop page's paired
// return for the pinned cell (D1's pairedReturnState and its memoised derivation). Copy comes
// from return-leg-copy.ts; numbers follow SS9.14 item 5 and SS9.15 item 2.7:
//   v-infinity, entry speed, control delta-v: VInfValue's 'readout-3dp' (3 decimals, km/s).
//     The number in the sentence is formatVInfKmps (VInfValue's own formatter); the full
//     VInfValue string (epoch and grid) is the line's title (SS9.17 item 4). A null or
//     non-finite value shows the refusal "{quantity} not computed ({grid label})" as both line
//     and title (SS9.17 item 5.3), with the RETURN grid's label: VInfValue's own grid text
//     (formatGridDescriptor) reads "requested grid" for any grid whose counts are known, so the
//     panel builds the refusal from the copy module instead.
//   arrival C3: D-7 with its grid suffix (SS9.17 item 3), the pinned readout's 6-decimal path,
//     "{c3} km^2/s^2 ({grid label})", the label built from the RETURN grid (gridMeta), never the
//     outbound GRID_PARAMS.
//   declination 0.1 degree; durations 3 decimals of a day (SS9.20 item 5.3); vectors 6 decimals;
//   mu as stored.

const PANEL_STYLE =
  'border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:14px;background:rgba(255,255,255,0.03);margin-top:16px;';
const TITLE_STYLE = 'font-size:15px;font-weight:600;color:#fff;margin-bottom:8px;';
const MUTED_STYLE = 'font-size:12px;color:#93a4bf;line-height:1.6;';
/**
 * The label and value columns of the sidebar's grids (\u00a79.27 item 2.1). A label wraps at half
 * the grid, so a long one cannot push the values past their panel's edge.
 */
export const SIDEBAR_GRID_COLUMNS = 'grid-template-columns:fit-content(50%) minmax(0,1fr);overflow-wrap:anywhere;';

const LINE_STYLE = 'font-size:12px;color:#d8e1f1;line-height:1.6;margin-bottom:4px;';
const NOTE_STYLE = 'font-size:11px;color:#9fb0c8;line-height:1.55;margin-top:6px;';
const CONTROL_STYLE =
  'display:inline;margin:0 0 0 2px;padding:0;border:0;background:transparent;color:#7dd3fc;font:inherit;text-decoration:underline;cursor:pointer;';
const LINK_BUTTON_STYLE =
  'display:inline-block;margin-top:10px;padding:0;border:0;background:transparent;color:#7dd3fc;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer;';
const DETAILS_STYLE =
  'margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;line-height:1.55;color:#9fb0c8;';

/** The absent-value token (U+2014), as compare and the pinned readout use it. */
const ABSENT = '\u2014';

export interface ReturnLegPanelProps {
  readonly state: PairedReturnState;
  /** resolvePairedReturn(state, hideUnsupported) when the state is computed, else null. */
  readonly derivation: PairedReturnDerivation<PairedReturnGridMeta> | null;
  readonly hideUnsupported: boolean;
  /** The page's one filter setter (Front C's): the panel's controls flip the same state. */
  readonly onHideUnsupportedChange: (hideUnsupported: boolean) => void;
  readonly supportBoundary: SupportBoundary | undefined;
  readonly bodyId: string;
  readonly bodyLabel: string;
  /** TDB seconds since J2000: the epoch of the body's osculating elements (SS9.15 item 2.5). */
  readonly elementsEpochTdbSeconds: number;
  readonly anchorSource: Slice9AnchorSource;
  readonly reanchorEpochTdbJd: number | null;
  /** The tier letter, or null when the body is not in the tier artifact. */
  readonly tier: string | null;
}

function tdbSecondsToJd(tdbSeconds: number): number {
  return J2000_TDB_JULIAN_DATE + tdbSeconds / SECONDS_PER_DAY;
}

/** A date in the pinned readout's format, or the absent token when the epoch is not finite. */
function formatDate(jdTdb: number): string {
  return Number.isFinite(jdTdb) ? formatJdTdb(jdTdb) : ABSENT;
}

/** D-5's durations: 3 decimals of a day, as the pinned readout's TOF (SS9.20 item 5.3). */
function durationDays(days: number): string {
  return Number.isFinite(days) ? days.toFixed(3) : ABSENT;
}

function isoDateFromJd(jd: number): string {
  return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);
}

/** The return grid's descriptor, from gridMeta (span and steps), on PORKCHOP_C3_GRID_DESCRIPTOR's pattern. */
export function returnGridDescriptor(meta: PairedReturnGridMeta): GridDescriptor {
  return {
    spanStartUtc: isoDateFromJd(meta.depStartJD),
    spanEndUtc: isoDateFromJd(meta.depEndJD),
    nDep: meta.nDep,
    nTof: meta.nTof,
    departureStepLabel: `${(meta.depEndJD - meta.depStartJD) / (meta.nDep - 1)} d`,
    tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) / (meta.nTof - 1)} d`,
  };
}

/** The return grid's dimensions and steps, as the pinned readout labels its C3. */
export function returnGridLabel(meta: PairedReturnGridMeta): string {
  return formatJdC3GridLabel(meta);
}

/** D-13's provenance (D-13a, D-13b, D-13c), from the catalog's per-body anchorSource. */
export function anchorProvenanceText(anchorSource: Slice9AnchorSource, reanchorEpochTdbJd: number | null): string {
  switch (anchorSource) {
    case 'sbdb':
      return ANCHOR_SOURCE_SBDB;
    case 'horizons-reanchor':
      // The catalog parser refuses a horizons-reanchor record without reanchorEpochTdbJd.
      return anchorSourceReanchoredText(reanchorEpochTdbJd === null ? ABSENT : formatJdTdb(reanchorEpochTdbJd));
    case 'stale-unanchored':
      return ANCHOR_SOURCE_STALE_UNANCHORED;
  }
}

/** File-system-safe: anything outside [A-Za-z0-9._-] becomes "_". */
export function returnGridDownloadFilename(bodyId: string, pinnedArrivalJd: number): string {
  const safeBodyId = bodyId.replace(/[^A-Za-z0-9._-]/g, '_');
  return `aster-return-${safeBodyId}-${formatJdTdbIsoDate(pinnedArrivalJd)}.json`;
}

/** D-18, D-19/D-20 and D-21's n over both families (SS9.17 items 1 and 2): distinct cells, refused transfers. */
export function returnLegCounts(state: ComputedPairedReturnState, boundary: SupportBoundary | undefined): ReturnCellCounts {
  return countReturnCells([state.grids.m0, state.grids.m1], boundary);
}

/** D-21's n (SS9.17 item 1): refused return transfers over both families, per DEC-20-14 (per branch, not per cell). */
export function throughSunTransferCount(state: ComputedPairedReturnState): number {
  return returnLegCounts(state, undefined).refusedThroughSunTransfers;
}

/** Hand a JSON text to the browser as a download and keep nothing: the URL is revoked, the anchor removed. */
function downloadJson(filename: string, json: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderNotice(notice: ReturnLegNotice, onClick: () => void, key: string) {
  return h(
    'div',
    { key, style: NOTE_STYLE },
    notice.text,
    h('button', { type: 'button', style: CONTROL_STYLE, onClick }, notice.control),
  );
}

function vectorText(vector: readonly number[] | undefined): string {
  if (!Array.isArray(vector) || vector.length !== 3 || !vector.every((component) => Number.isFinite(component))) {
    return ABSENT;
  }
  return `[${vector.map((component) => component.toFixed(6)).join(', ')}] ${RETURN_LEG_VECTOR_UNIT_FRAME}`;
}

/**
 * One v-infinity line: the approved sentence with VInfValue's number and VInfValue's full string
 * as its title; or, for a null or non-finite value, the SS9.17 item 5.3 refusal with the return
 * grid's label as both line and title.
 */
function vInfLine(
  key: string,
  value: number,
  epochLabel: string,
  grid: GridDescriptor,
  gridLabel: string,
  noun: string,
  sentence: (formatted: string) => string,
) {
  const formatted = formatVInfKmps(value, 'readout-3dp');
  if (formatted === null) {
    const refusal = vInfNotComputedText(noun, gridLabel);
    return h('div', { key, style: LINE_STYLE, title: refusal }, refusal);
  }
  const full = VInfValue({
    value,
    unit: 'km/s',
    epochLabel,
    grid,
    refusal: vInfNotComputedText(noun, gridLabel),
    precision: 'readout-3dp',
  });
  return h('div', { key, style: LINE_STYLE, title: full }, sentence(formatted));
}

export function ReturnLegPanel(props: ReturnLegPanelProps) {
  const { state } = props;
  const toggleFilter = () => props.onHideUnsupportedChange(props.hideUnsupported !== true);
  const body: ComponentChildren[] = [];

  if (state.kind === 'empty') {
    body.push(h('div', { key: 'empty', style: MUTED_STYLE }, RETURN_LEG_EMPTY));
  } else if (state.kind === 'no-outbound') {
    body.push(h('div', { key: 'no-outbound', style: MUTED_STYLE }, RETURN_LEG_NO_OUTBOUND));
  } else if (state.kind === 'computing') {
    body.push(h('div', { key: 'computing', style: MUTED_STYLE }, RETURN_LEG_COMPUTING));
  } else if (state.kind === 'error') {
    body.push(h('div', { key: 'error', style: 'font-size:12px;color:#fca5a5;line-height:1.6;' }, returnLegErrorText(state.message)));
  } else if (props.derivation !== null) {
    const derivation = props.derivation;
    const selection = derivation.selection;
    const meta = derivation.grid;
    const boundary = props.supportBoundary;
    // SS9.19 item 1: {earthEnd}, the last Earth sample the return kernel was given (D1's gridMeta).
    const earthEnd = formatTdbSecondsIsoMinute(meta.earthMaxTdbSeconds);

    if (selection.kind === 'selected' && derivation.cell !== null && derivation.branch !== null && derivation.entry !== null) {
      const cell = derivation.cell;
      const branch = derivation.branch;
      const entry = derivation.entry;
      const grid = returnGridDescriptor(meta);
      const gridLabel = returnGridLabel(meta);
      const departureLabel = formatDate(tdbSecondsToJd(cell.asteroidDepartureTdbSeconds));
      const arrivalLabel = formatDate(tdbSecondsToJd(cell.earthArrivalTdbSeconds));
      const age = returnEpochAge(props.elementsEpochTdbSeconds, cell.asteroidDepartureTdbSeconds);
      const declination = branch.arrivalDeclinationDeg;

      body.push(
        h('div', { key: 'window', style: NOTE_STYLE }, returnSearchWindowText(String(meta.stayMinDays), String(meta.stayMaxDays))),
        h(
          'div',
          { key: 'dates', style: `${LINE_STYLE}margin-top:8px;` },
          returnDatesText(departureLabel, arrivalLabel, durationDays(cell.tofDays), durationDays(cell.depJD - state.arrivalJD)),
        ),
        vInfLine('vinf-dep', branch.vInfAsteroidDepartureKmps, departureLabel, grid, gridLabel, 'Asteroid-departure v\u221E', asteroidDepartureVInfText),
        vInfLine('vinf-arr', branch.vInfEKmps, arrivalLabel, grid, gridLabel, 'Earth-arrival v\u221E', (formatted) =>
          earthArrivalText(formatted, Number.isFinite(branch.arrivalC3) ? branch.arrivalC3.toFixed(6) : ABSENT, gridLabel),
        ),
        h(
          'div',
          { key: 'declination', style: LINE_STYLE },
          arrivalDeclinationText(declination === null || !Number.isFinite(declination) ? ABSENT : declination.toFixed(1)),
        ),
        vInfLine(
          'entry-speed',
          entry.screen.naturalEntrySpeedKmps,
          arrivalLabel,
          grid,
          gridLabel,
          'Natural entry speed',
          entry.screen.exceedsLimit ? entrySpeedAboveText : entrySpeedWithinText,
        ),
        entry.screen.exceedsLimit
          ? vInfLine('entry-control', entry.controlDvModelBKmps, arrivalLabel, grid, gridLabel, 'Entry-control \u0394v', entryControlDvText)
          : null,
        h('div', { key: 'revolutions', style: LINE_STYLE }, revolutionsText(String(branch.M), branch.branch)),
        h(
          'div',
          { key: 'elements', style: LINE_STYLE },
          orbitElementsText(anchorProvenanceText(props.anchorSource, props.reanchorEpochTdbJd), props.tier ?? ABSENT),
        ),
        h('div', { key: 'epoch-age', style: LINE_STYLE }, epochAgeText(age.yearsText, age.epochLabel)),
        h('div', { key: 'not-evaluated', style: NOTE_STYLE }, RETURN_LEG_NOT_EVALUATED),
        h(
          'details',
          { key: 'vectors', style: DETAILS_STYLE },
          h('summary', { style: 'cursor:pointer;color:#a5b4cf;' }, RETURN_LEG_VECTORS_SUMMARY),
          h(
            'div',
            { style: `margin-top:6px;display:grid;${SIDEBAR_GRID_COLUMNS}gap:4px 10px;word-break:break-all;` },
            h('span', null, RETURN_LEG_VECTOR_LABELS.vInfE),
            h('span', null, vectorText(branch.vInfE)),
            h('span', null, RETURN_LEG_VECTOR_LABELS.vInfAsteroidDeparture),
            h('span', null, vectorText(branch.vInfAsteroidDeparture)),
            h('span', null, RETURN_LEG_VECTOR_LABELS.v1),
            h('span', null, vectorText(branch.v1)),
            h('span', null, RETURN_LEG_VECTOR_LABELS.v2),
            h('span', null, vectorText(branch.v2)),
            h('span', null, RETURN_LEG_VECTOR_LABELS.mu),
            h('span', null, Number.isFinite(branch.muKm3S2) ? `${branch.muKm3S2} km\u00B3/s\u00B2` : ABSENT),
          ),
        ),
        h(
          'button',
          {
            key: 'download',
            type: 'button',
            style: LINK_BUTTON_STYLE,
            onClick: () => {
              // Built on click from the stored grids (D1's builder); nothing is kept afterwards.
              const exported = buildReturnGridExport({
                body: {
                  bodyId: props.bodyId,
                  label: props.bodyLabel,
                  elementProvenance: anchorProvenanceText(props.anchorSource, props.reanchorEpochTdbJd),
                  tier: props.tier,
                },
                supportBoundary: props.supportBoundary,
                pinnedOutbound: {
                  depJD: state.pin.depJD,
                  tofDays: state.pin.tofDays,
                  M: state.pin.M,
                  branch: state.pin.selectedBranchLabel,
                },
                grid: {
                  nDep: meta.nDep,
                  nTof: meta.nTof,
                  depStartJD: meta.depStartJD,
                  depEndJD: meta.depEndJD,
                  tofMinDays: meta.tofMinDays,
                  tofMaxDays: meta.tofMaxDays,
                  stayMinDays: meta.stayMinDays,
                  stayMaxDays: meta.stayMaxDays,
                  earthMaxTdbSeconds: meta.earthMaxTdbSeconds,
                },
                families: [
                  { M: 0, cells: state.grids.m0.cells, earthSpanRefusedCount: state.grids.m0.earthSpanRefusedCount },
                  { M: 1, cells: state.grids.m1.cells, earthSpanRefusedCount: state.grids.m1.earthSpanRefusedCount },
                ],
                selection,
                hideUnsupported: props.hideUnsupported,
                generatedAtUtc: new Date().toISOString(),
                buildId: BUILD_ID,
              });
              downloadJson(returnGridDownloadFilename(props.bodyId, state.arrivalJD), JSON.stringify(exported));
            },
          },
          RETURN_LEG_DOWNLOAD,
        ),
      );
    } else if (selection.kind === 'no-supported') {
      body.push(
        boundary === undefined
          ? null
          : renderNotice(noSupportedReturnNotice(boundary.encounterDateLabel, boundary.encounterBody), toggleFilter, 'no-supported'),
      );
    } else if (selection.kind === 'all-earth-span') {
      body.push(h('div', { key: 'all-earth-span', style: MUTED_STYLE }, returnAllEarthSpanText(earthEnd)));
    } else if (selection.kind === 'none-converged') {
      body.push(h('div', { key: 'none-converged', style: MUTED_STYLE }, RETURN_NONE_CONVERGED));
    } else if (selection.kind === 'not-propagatable') {
      body.push(h('div', { key: 'not-propagatable', style: MUTED_STYLE }, returnNotPropagatableText(selection.message)));
    }

    // The counts (D-18, D-19 or D-20, D-21), each only when non-zero, in every computed state.
    // Distinct cells over both families and refused transfers (SS9.17 items 1 and 2), never the
    // selection's counts, which sum over the families. The hidden count does not depend on the filter.
    const counts = returnLegCounts(state, boundary);
    const earthSpan = counts.earthSpanCells;
    const hidden = counts.hiddenCells;
    const throughSun = counts.refusedThroughSunTransfers;
    if (Number.isFinite(earthSpan) && earthSpan > 0) {
      body.push(h('div', { key: 'earth-span-count', style: NOTE_STYLE }, earthSpanRefusedText(earthSpan, earthEnd)));
    }
    if (boundary !== undefined && hidden > 0) {
      const notice = props.hideUnsupported
        ? hiddenReturnCellsNotice(hidden, boundary.encounterDateLabel, boundary.encounterBody)
        : shownReturnCellsNotice(hidden, boundary.encounterDateLabel, boundary.encounterBody);
      body.push(renderNotice(notice, toggleFilter, 'hidden-count'));
    }
    if (throughSun > 0) {
      body.push(h('div', { key: 'through-sun-count', style: NOTE_STYLE }, throughSunRefusedText(throughSun)));
    }
  }

  return h(
    'section',
    { class: 'porkchop-return-leg', style: PANEL_STYLE },
    h('div', { style: TITLE_STYLE }, RETURN_LEG_TITLE),
    body,
  );
}
