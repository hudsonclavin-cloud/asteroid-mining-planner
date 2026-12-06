import { h } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';
import { formatJdC3GridLabel } from '../boundary/c3-grid.js';
import {
  isNearZeroC3Degenerate,
  nearZeroC3HiddenNotice,
} from './near-zero-c3.js';
import type { AsteroidOrbitalElements } from '../core/constants/asteroids.js';
import {
  CAPE_CANAVERAL,
  classifyFeasibility,
  type FeasibilityClass,
  type LaunchSite,
} from '../core/lambert/feasibility.js';
import type { PorkchopGridParams } from './grid-compute.js';
import type { PorkchopClient } from './porkchop-client.js';
import type { PorkchopWorkerCell } from './porkchop.worker.js';
import { C3_COLOR_MAX, C3_COLOR_MIN, colorForPorkchopCell } from './colormap.js';
import { NearZeroC3Badge } from '../app/design/components/NearZeroC3Badge.js';
import { FeasibilityBadge } from '../app/design/components/FeasibilityBadge.js';
import { computeDualFamilyGrids, type DualFamilyGrids } from './dual-m-compute.js';
import { compositeGrids, gridExtremes } from './composite-grid.js';
import { assessPropagation } from './propagation-guard.js';
import {
  hiddenCellsNotice,
  highestSupportedExtremeLabel,
  lowestSupportedExtremeLabel,
  noSupportedCellNotice,
  noPreDateSolutionNotice,
  shownUnsupportedCellsNotice,
  supportedExtremesFactsSentence,
  THROUGH_SUN_REFUSAL_COPY,
  THROUGH_SUN_STATUS_TOKEN,
  type FilterNotice,
} from './supported-filter-copy.js';
import { filterCellsForReadouts } from './supported-filter.js';
import {
  boundaryCaptionKind,
  boundaryCurveRuns,
  isArrivalAfterEncounter,
  unsupportedCellMessage,
  type SupportBoundary,
} from './support-boundary.js';

/**
 * DEC-5 (`src/v2/SLICE_11_FOUNDING.md:105`) display families for the dedicated view.
 * Default is "both" so the M=0/M=1 gap is visible immediately, as DEC-5 states.
 */
export type PorkchopFamilyMode = 'both' | 'm0' | 'm1';

const FAMILY_MODE_OPTIONS: readonly (readonly [PorkchopFamilyMode, string])[] = [
  ['both', 'Both (M=0 + M=1)'],
  ['m0', 'M=0 only'],
  ['m1', 'M=1 only'],
];

const HEATMAP_PIXEL_WIDTH = 200;
const HEATMAP_PIXEL_HEIGHT = 100;
const DISPLAY_WIDTH = 1000;
const DISPLAY_HEIGHT = 500;
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const FRAME_STYLE = [
  'display:flex',
  'flex-direction:column',
  'gap:16px',
  'padding:20px',
  'color:#eef2ff',
  'font-family:"SF Mono","Roboto Mono",monospace',
  'background:#05070d',
  'min-height:100%',
  'box-sizing:border-box',
].join(';');

const PANEL_STYLE = [
  'border:1px solid rgba(255,255,255,0.14)',
  'border-radius:12px',
  'background:rgba(255,255,255,0.03)',
  'padding:16px',
].join(';');

const CANVAS_STYLE = [
  'display:block',
  `width:${DISPLAY_WIDTH}px`,
  'height:auto',
  `aspect-ratio:${DISPLAY_WIDTH}/${DISPLAY_HEIGHT}`,
  'max-width:100%',
  'background:#0a0d14',
  'border:1px solid rgba(255,255,255,0.16)',
  'cursor:crosshair',
  'image-rendering:pixelated',
].join(';');

const LABEL_ROW_STYLE = [
  'display:flex',
  'justify-content:space-between',
  'gap:16px',
  'font-size:12px',
  'opacity:0.8',
].join(';');

const LEGEND_STACK_STYLE = [
  'display:flex',
  'flex-direction:column',
  'align-items:flex-end',
  'gap:6px',
  'min-width:280px',
].join(';');

const LEGEND_BAR_STYLE = [
  'width:280px',
  'height:14px',
  'border-radius:999px',
  'border:1px solid rgba(255,255,255,0.16)',
  'overflow:hidden',
].join(';');

const LEGEND_TICKS_STYLE = [
  'display:flex',
  'justify-content:space-between',
  'gap:12px',
  'width:280px',
  'font-size:11px',
  'opacity:0.84',
].join(';');

const CANVAS_STAGE_STYLE = [
  'position:relative',
  `width:${DISPLAY_WIDTH}px`,
  'max-width:100%',
].join(';');

const TOOLTIP_STYLE = [
  'position:absolute',
  'pointer-events:none',
  'min-width:180px',
  'padding:10px 12px',
  'border-radius:10px',
  'border:1px solid rgba(255,255,255,0.14)',
  'background:rgba(5,7,13,0.94)',
  'box-shadow:0 14px 30px rgba(0,0,0,0.28)',
  'font-size:12px',
  'line-height:1.45',
  'color:#eef2ff',
  'z-index:2',
].join(';');

export const FEASIBILITY_BADGE_LABEL: Record<Exclude<FeasibilityClass, null>, string> = {
  GREEN: 'Direct',
  AMBER: 'Raised inclination',
  RED: 'Dogleg req.',
};

export interface PorkchopViewProps {
  readonly client: PorkchopClient;
  readonly bodyId: string;
  readonly bodyLabel: string;
  readonly bodyElements: AsteroidOrbitalElements;
  readonly gridParams: PorkchopGridParams;
  /**
   * Revolution family used when `showFamilyToggle` is not set. Retained unchanged for
   * the surfaces that ship a single family (the Phase C overlay, the smoke harness).
   */
  readonly M: number;
  /**
   * Opt in to DEC-5's dedicated-view behavior: compute BOTH families (AMD-1: two
   * messages), expose the prominent M=0/M=1/both control, and default to "both".
   * Omitted/false keeps the historical single-family path byte-for-byte, so the
   * overlay and the smoke harness are unaffected.
   */
  readonly showFamilyToggle?: boolean | undefined;
  /**
   * Opt in to the grid-extremes readout and its plot markers. Separate from
   * showFamilyToggle on purpose: they are independent capabilities, and folding them
   * behind one flag is how a surface inherits a feature nobody decided to give it.
   */
  readonly showGridExtremes?: boolean | undefined;
  /**
   * S18 Item 6 (W4/W5, DEC-18-7): for an L1 body, the encounter that bounds
   * supported screening. Cells whose arrival (depJD + tofDays) is at or after it
   * are de-emphasised — opacity only, never hue, never suppressed — and the
   * boundary is drawn. Undefined (every other surface) changes nothing.
   */
  readonly supportBoundary?: SupportBoundary | undefined;
  /**
   * DEC-20-6 / SLICE_20 SS9.11 item 5: with a support boundary, true removes the
   * cells that arrive at or after the encounter from the RANKED readouts (the grid
   * extremes, the global-minimum readout). The heatmap keeps DEC-18-7's darkened
   * region and dashed boundary either way. The page owns this state (default ON,
   * `unsupported=show` turns it off); undefined behaves as false, so every other
   * surface is unchanged.
   */
  readonly hideUnsupported?: boolean | undefined;
  /** Called by the notice's control with the NEW state; the page owns the URL and the state. */
  readonly onHideUnsupportedChange?: ((hideUnsupported: boolean) => void) | undefined;
  /**
   * S18 Item 7 — DEC-5's OVERLAY ruling: M=0 heatmap by default with a small
   * toggle that adds the M=1 family as a contour layer (not a second heatmap).
   * Reuses computeDualFamilyGrids; the heatmap, readouts and extremes stay
   * M=0 (props.M). Ignored when showFamilyToggle is set; undefined elsewhere
   * keeps the single-family path byte-for-byte.
   */
  readonly m1ContourLayer?: boolean | undefined;
  readonly onPinnedCellChange?: ((readout: PorkchopPinnedReadout | null) => void) | undefined;
  readonly onGlobalMinimumCellChange?: ((readout: PorkchopPinnedReadout | null) => void) | undefined;
  readonly onGlobalMinimumCellRectChange?: ((rect: PorkchopViewportRect | null) => void) | undefined;
  readonly pinGlobalMinimumRequestId?: number | undefined;
  readonly showDlaOverlayControl?: boolean | undefined;
  readonly showDlaContours?: boolean | undefined;
  readonly onHideNearZeroC3Change?: ((hidden: boolean) => void) | undefined;
  readonly launchSite?: LaunchSite | undefined;
  readonly validatedTarget?: {
    readonly depJD: number;
    readonly tofDays: number;
    readonly expectedC3: number;
  };
}

export interface PorkchopPinnedReadout {
  readonly status: PorkchopWorkerCell['status'];
  readonly depJD: number;
  readonly arrivalJD: number;
  readonly tofDays: number;
  readonly M: number;
  readonly selectedBranchLabel: string | null;
  readonly selectedBranchIndex: number | null;
  readonly c3: number | null;
  readonly vInfDep: number | null;
  readonly vInfArr: number | null;
  readonly dlaDeg: number | null;
  readonly feasibility: FeasibilityClass;
  /** Site the feasibility class was computed against — rendered beside the badge (audit H-2). */
  readonly siteName: string;
}

export interface PorkchopViewportRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface HoverTooltipPosition {
  readonly x: number;
  readonly y: number;
}

interface GridIndices {
  readonly depIndex: number;
  readonly tofIndex: number;
}

interface ContourSegment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly strokeStyle: string;
}

interface ContourLevel {
  readonly value: number;
  readonly strokeStyle: string;
}

const C3_CONTOUR_LEVELS: readonly ContourLevel[] = [
  { value: 10, strokeStyle: 'rgba(255,255,255,0.72)' },
  { value: 30, strokeStyle: 'rgba(255,255,255,0.72)' },
  { value: 100, strokeStyle: 'rgba(255,255,255,0.72)' },
  { value: 300, strokeStyle: 'rgba(255,255,255,0.72)' },
];

export function buildDlaContourLevels(site: LaunchSite): readonly ContourLevel[] {
  // Band edges per AMD-12-1: green = GREEN/AMBER boundary (iMinDeg), red = AMBER/RED
  // boundary (dlaCeilingDeg). NOT latitude / raw iMax — see SLICE_12_FOUNDING.md AMD-12-1.
  // Contoured as ± pairs on the SIGNED dlaDeg field (Phase E audit M-D): |DLA| = L is the
  // union of the DLA = +L and DLA = −L level sets, and marching squares on the folded
  // |DLA| field misses/misplaces crossings wherever the sign flips between adjacent
  // cells. Each ± pair shares one style, so the legend's two |DLA|-threshold entries
  // remain accurate.
  return [
    { value: site.iMinDeg, strokeStyle: '#22c55e' },
    { value: -site.iMinDeg, strokeStyle: '#22c55e' },
    { value: site.dlaCeilingDeg, strokeStyle: '#ef4444' },
    { value: -site.dlaCeilingDeg, strokeStyle: '#ef4444' },
  ];
}

function jdTdbToDateParts(jdTdb: number): { year: number; monthIndex: number; day: number } {
  const shiftedJulianDay = jdTdb + 0.5;
  const z = Math.floor(shiftedJulianDay);
  const fractionalDay = shiftedJulianDay - z;
  let a = z;
  if (z >= 2_299_161) {
    const alpha = Math.floor((z - 1_867_216.25) / 36_524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1_524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const exactDay = b - d - Math.floor(30.6001 * e) + fractionalDay;
  const day = Math.floor(exactDay);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4_716 : c - 4_715;
  return { year, monthIndex: month - 1, day };
}

function formatJdTdb(jdTdb: number): string {
  const { year, monthIndex, day } = jdTdbToDateParts(jdTdb);
  return `${year} ${MONTH_LABELS[monthIndex]} ${String(day).padStart(2, '0')}`;
}

function formatNumber(value: number, digits: number): string {
  return value.toFixed(digits);
}

function rgbToCss(rgb: readonly [number, number, number]): string {
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`;
}

function buildLegendGradient(): string {
  const stops: string[] = [];
  const sampleCount = 12;
  for (let index = 0; index <= sampleCount; index += 1) {
    const fraction = index / sampleCount;
    const c3 = Math.exp(
      Math.log(C3_COLOR_MIN) + fraction * (Math.log(C3_COLOR_MAX) - Math.log(C3_COLOR_MIN)),
    );
    const rgb = colorForPorkchopCell('ok', c3);
    stops.push(`${rgbToCss(rgb)} ${formatNumber(fraction * 100, 2)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

function getCellAtGridIndices(
  depIndex: number,
  tofIndex: number,
  cells: readonly PorkchopWorkerCell[],
  gridParams: PorkchopGridParams,
): PorkchopWorkerCell | null {
  if (depIndex < 0 || depIndex >= gridParams.nDep || tofIndex < 0 || tofIndex >= gridParams.nTof) {
    return null;
  }
  return cells[depIndex * gridParams.nTof + tofIndex] ?? null;
}

function getCellAtCoordinates(
  event: MouseEvent,
  canvas: HTMLCanvasElement,
  cells: readonly PorkchopWorkerCell[],
  gridParams: PorkchopGridParams,
): PorkchopWorkerCell | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width - 1);
  const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height - 1);
  const depIndex = Math.min(
    gridParams.nDep - 1,
    Math.floor((x / rect.width) * gridParams.nDep),
  );
  const rowFromTop = Math.min(
    gridParams.nTof - 1,
    Math.floor((y / rect.height) * gridParams.nTof),
  );
  const tofIndex = gridParams.nTof - 1 - rowFromTop;
  return getCellAtGridIndices(depIndex, tofIndex, cells, gridParams);
}

function getNearestCellForTarget(
  targetDepJD: number,
  targetTofDays: number,
  cells: readonly PorkchopWorkerCell[],
  gridParams: PorkchopGridParams,
): PorkchopWorkerCell | null {
  const depStep = gridParams.nDep <= 1
    ? 0
    : (gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep - 1);
  const tofStep = gridParams.nTof <= 1
    ? 0
    : (gridParams.tofMaxDays - gridParams.tofMinDays) / (gridParams.nTof - 1);
  const depIndex = depStep === 0
    ? 0
    : Math.min(
        gridParams.nDep - 1,
        Math.max(0, Math.round((targetDepJD - gridParams.depStartJD) / depStep)),
      );
  const tofIndex = tofStep === 0
    ? 0
    : Math.min(
        gridParams.nTof - 1,
        Math.max(0, Math.round((targetTofDays - gridParams.tofMinDays) / tofStep)),
      );
  return getCellAtGridIndices(depIndex, tofIndex, cells, gridParams);
}

function buildPinnedReadout(cell: PorkchopWorkerCell, launchSite: LaunchSite): PorkchopPinnedReadout {
  if (cell.status !== 'ok' || cell.selectedBranch === null) {
    return {
      status: cell.status,
      depJD: cell.depJD,
      arrivalJD: cell.depJD + cell.tofDays,
      tofDays: cell.tofDays,
      M: cell.M,
      selectedBranchLabel: null,
      selectedBranchIndex: cell.selectedBranch,
      c3: null,
      vInfDep: null,
      vInfArr: null,
      dlaDeg: null,
      feasibility: null,
      siteName: launchSite.name,
    };
  }

  const branch = cell.branches[cell.selectedBranch];
  const dlaDeg = branch?.dlaDeg ?? null;
  return {
    status: cell.status,
    depJD: cell.depJD,
    arrivalJD: cell.depJD + cell.tofDays,
    tofDays: cell.tofDays,
    M: cell.M,
    selectedBranchLabel: branch?.branch ?? null,
    selectedBranchIndex: cell.selectedBranch,
    c3: branch?.c3 ?? null,
    vInfDep: branch?.vInfDep ?? null,
    vInfArr: branch?.vInfArr ?? null,
    dlaDeg,
    feasibility: classifyFeasibility(dlaDeg, launchSite),
    siteName: launchSite.name,
  };
}

function renderFeasibilityBadge(feasibility: FeasibilityClass) {
  if (feasibility === null) {
    return null;
  }
  return FeasibilityBadge({ label: FEASIBILITY_BADGE_LABEL[feasibility], tone: feasibility });
}

function getGridIndicesForCell(
  cell: PorkchopWorkerCell,
  gridParams: PorkchopGridParams,
): GridIndices | null {
  const depStep = gridParams.nDep <= 1
    ? 0
    : (gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep - 1);
  const tofStep = gridParams.nTof <= 1
    ? 0
    : (gridParams.tofMaxDays - gridParams.tofMinDays) / (gridParams.nTof - 1);
  const depIndex = depStep === 0
    ? 0
    : Math.round((cell.depJD - gridParams.depStartJD) / depStep);
  const tofIndex = tofStep === 0
    ? 0
    : Math.round((cell.tofDays - gridParams.tofMinDays) / tofStep);

  if (depIndex < 0 || depIndex >= gridParams.nDep || tofIndex < 0 || tofIndex >= gridParams.nTof) {
    return null;
  }

  return { depIndex, tofIndex };
}

function getDisplayCoordinatesForIndices(
  depIndex: number,
  tofIndex: number,
  gridParams: PorkchopGridParams,
): { x: number; y: number } {
  return getDisplayCoordinatesForGridPoint(depIndex, tofIndex, gridParams);
}

function getDisplayCoordinatesForGridPoint(
  depIndex: number,
  tofIndex: number,
  gridParams: PorkchopGridParams,
): { x: number; y: number } {
  const cellWidth = DISPLAY_WIDTH / gridParams.nDep;
  const cellHeight = DISPLAY_HEIGHT / gridParams.nTof;
  const rowFromTop = gridParams.nTof - 1 - tofIndex;
  return {
    x: depIndex * cellWidth + cellWidth / 2,
    y: rowFromTop * cellHeight + cellHeight / 2,
  };
}

function drawMarker(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  strokeStyle: string,
  fillStyle: string,
  radius: number,
) {
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.fill();
  context.stroke();

  context.beginPath();
  context.moveTo(x - radius - 4, y);
  context.lineTo(x + radius + 4, y);
  context.moveTo(x, y - radius - 4);
  context.lineTo(x, y + radius + 4);
  context.stroke();
  context.restore();
}

/**
 * Square sibling of drawMarker, same idiom (fill + 2px stroke + crosshair ticks) so the
 * extreme markers read as the same visual language as the pin and hover markers.
 *
 * Shape is the ONLY channel separating minimum (circle) from maximum (square): colour is
 * reserved for C3 and the plot already carries stipple, DLA dashes and C3 contours, so a
 * fifth signal (text) is not added here — the readout panel names which is which.
 */
function drawSquareMarker(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  strokeStyle: string,
  fillStyle: string,
  radius: number,
) {
  context.save();
  context.beginPath();
  context.rect(x - radius, y - radius, radius * 2, radius * 2);
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.fill();
  context.stroke();

  context.beginPath();
  context.moveTo(x - radius - 4, y);
  context.lineTo(x + radius + 4, y);
  context.moveTo(x, y - radius - 4);
  context.lineTo(x, y + radius + 4);
  context.stroke();
  context.restore();
}

function getSelectedBranchC3(cell: PorkchopWorkerCell): number | null {
  if (cell.status !== 'ok' || cell.selectedBranch === null) {
    return null;
  }
  return cell.branches[cell.selectedBranch]?.c3 ?? null;
}

function findGlobalMinimumCell(cells: readonly PorkchopWorkerCell[]): PorkchopWorkerCell | null {
  let minimumCell: PorkchopWorkerCell | null = null;
  let minimumC3 = Infinity;
  for (const cell of cells) {
    const c3 = getSelectedBranchC3(cell);
    if (c3 !== null && c3 < minimumC3) {
      minimumC3 = c3;
      minimumCell = cell;
    }
  }
  return minimumCell;
}

// SIGNED selected-branch DLA — deliberately NOT folded with Math.abs (audit M-D):
// the ± contour levels from buildDlaContourLevels do the folding exactly.
export function getSelectedBranchDla(cell: PorkchopWorkerCell): number | null {
  if (cell.status !== 'ok' || cell.selectedBranch === null) {
    return null;
  }
  return cell.branches[cell.selectedBranch]?.dlaDeg ?? null;
}

function interpolateEdge(level: number, startValue: number, endValue: number): number {
  const delta = endValue - startValue;
  if (delta === 0) {
    return 0.5;
  }
  return Math.min(1, Math.max(0, (level - startValue) / delta));
}

// Exported for external verification probes/tests only (audit-verified core, 16/16
// case table — do not modify the algorithm).
export function buildContourSegments(
  cells: readonly PorkchopWorkerCell[],
  gridParams: PorkchopGridParams,
  levels: readonly ContourLevel[],
  getScalar: (cell: PorkchopWorkerCell) => number | null,
): readonly ContourSegment[] {
  const segments: ContourSegment[] = [];
  const edgePairsByCase: Readonly<Record<number, readonly [number, number][]>> = {
    0: [],
    1: [[3, 0]],
    2: [[0, 1]],
    3: [[3, 1]],
    4: [[1, 2]],
    5: [[3, 2], [0, 1]],
    6: [[0, 2]],
    7: [[3, 2]],
    8: [[2, 3]],
    9: [[0, 2]],
    10: [[0, 3], [1, 2]],
    11: [[1, 2]],
    12: [[1, 3]],
    13: [[0, 1]],
    14: [[0, 3]],
    15: [],
  };

  for (const contourLevel of levels) {
    const level = contourLevel.value;
    for (let depIndex = 0; depIndex < gridParams.nDep - 1; depIndex += 1) {
      for (let tofIndex = 0; tofIndex < gridParams.nTof - 1; tofIndex += 1) {
        const bottomLeft = getCellAtGridIndices(depIndex, tofIndex, cells, gridParams);
        const bottomRight = getCellAtGridIndices(depIndex + 1, tofIndex, cells, gridParams);
        const topRight = getCellAtGridIndices(depIndex + 1, tofIndex + 1, cells, gridParams);
        const topLeft = getCellAtGridIndices(depIndex, tofIndex + 1, cells, gridParams);

        if (bottomLeft === null || bottomRight === null || topRight === null || topLeft === null) {
          continue;
        }

        const v0 = getScalar(bottomLeft);
        const v1 = getScalar(bottomRight);
        const v2 = getScalar(topRight);
        const v3 = getScalar(topLeft);
        if (v0 === null || v1 === null || v2 === null || v3 === null) {
          continue;
        }

        const caseIndex =
          (v0 >= level ? 1 : 0) |
          (v1 >= level ? 2 : 0) |
          (v2 >= level ? 4 : 0) |
          (v3 >= level ? 8 : 0);
        const edgePairs = edgePairsByCase[caseIndex];
        if (edgePairs.length === 0) {
          continue;
        }

        const edgePoints = [
          () => getDisplayCoordinatesForGridPoint(depIndex + interpolateEdge(level, v0, v1), tofIndex, gridParams),
          () => getDisplayCoordinatesForGridPoint(depIndex + 1, tofIndex + interpolateEdge(level, v1, v2), gridParams),
          () => getDisplayCoordinatesForGridPoint(depIndex + interpolateEdge(level, v3, v2), tofIndex + 1, gridParams),
          () => getDisplayCoordinatesForGridPoint(depIndex, tofIndex + interpolateEdge(level, v0, v3), gridParams),
        ] as const;

        for (const [startEdge, endEdge] of edgePairs) {
          const start = edgePoints[startEdge]();
          const end = edgePoints[endEdge]();
          segments.push({ x1: start.x, y1: start.y, x2: end.x, y2: end.y, strokeStyle: contourLevel.strokeStyle });
        }
      }
    }
  }

  return segments;
}

export function PorkchopView(props: PorkchopViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cells, setCells] = useState<readonly PorkchopWorkerCell[] | null>(null);
  const [computeMs, setComputeMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pinnedCell, setPinnedCell] = useState<PorkchopWorkerCell | null>(null);
  const [hoverCell, setHoverCell] = useState<PorkchopWorkerCell | null>(null);
  const [hoverTooltipPosition, setHoverTooltipPosition] = useState<HoverTooltipPosition | null>(null);
  const [showContours, setShowContours] = useState(false);
  // S18 Item 7 (DEC-5 overlay ruling): the M=1 family kept as contour input only.
  const [showM1Contours, setShowM1Contours] = useState(false);
  const [hideNearZeroC3, setHideNearZeroC3] = useState(false);
  const [m1Cells, setM1Cells] = useState<readonly PorkchopWorkerCell[] | null>(null);
  const m1ContourLayerEnabled = props.m1ContourLayer === true && props.showFamilyToggle !== true;
  // DEC-5: "Default state is "both" so the 28% gap is visible immediately."
  const [familyMode, setFamilyMode] = useState<PorkchopFamilyMode>('both');
  const [familyGrids, setFamilyGrids] = useState<DualFamilyGrids | null>(null);
  const familyToggleEnabled = props.showFamilyToggle === true;
  const launchSite = props.launchSite ?? CAPE_CANAVERAL;
  const pinCell = useCallback(
    (cell: PorkchopWorkerCell | null) => {
      props.onPinnedCellChange?.(cell === null ? null : buildPinnedReadout(cell, launchSite));
      setPinnedCell(cell);
    },
    [launchSite, props.onPinnedCellChange],
  );
  const nearZeroC3HiddenCount = useMemo(
    () =>
      cells === null
        ? 0
        : cells.reduce(
            (count, cell) => count + (isNearZeroC3Degenerate(getSelectedBranchC3(cell)) ? 1 : 0),
            0,
          ),
    [cells],
  );
  const familyComposite = useMemo(
    () => (familyGrids === null ? null : compositeGrids(familyGrids.m0.cells, familyGrids.m1.cells)),
    [familyGrids],
  );
  // Facts about the CURRENTLY DISPLAYED grid. Derived from `cells`, which is replaced on
  // every family switch, so an extreme can never be carried across a switch and name a
  // cell that is not in the current grid.
  // S18 Item 1: a body the propagator refuses never gets a grid, so `cells` stays null
  // for good. The readout must still reach a terminal state — reuse the existing
  // "no solvable cells" variant rather than sitting on "Computing…" forever.
  const propagation = useMemo(() => assessPropagation(props.bodyElements), [props.bodyElements]);
  // DEC-20-6: the ranked readouts are computed from the cells the filter leaves.
  const readoutFilter = useMemo(
    () => (cells === null ? null : filterCellsForReadouts(cells, props.supportBoundary, props.hideUnsupported === true)),
    [cells, props.supportBoundary, props.hideUnsupported],
  );
  const readoutCells = readoutFilter === null ? null : readoutFilter.cells;
  const extremes = useMemo(
    () =>
      readoutCells !== null
        ? gridExtremes(readoutCells)
        : propagation.propagatable
          ? null
          : { kind: 'no-solvable-cells' as const, okCount: 0 as const },
    [readoutCells, propagation],
  );
  // The caption under the heatmap says what the canvas shows: a dashed curve, darkened
  // cells only, or neither. The curve test is the canvas's own (boundaryCurveRuns).
  const boundaryCaption = useMemo(() => {
    const boundary = props.supportBoundary;
    if (boundary === undefined || cells === null) {
      return null;
    }
    const kind = boundaryCaptionKind(cells, props.gridParams, boundary);
    const encounter = `${boundary.encounterDateLabel} ${boundary.encounterBody} encounter`;
    return kind === 'curve'
      ? `Dashed curve: arrival on the ${encounter}. ` +
          'Darkened cells arrive at or after it — computed from an orbit that encounter invalidates. Colour is still C3.'
      : kind === 'darkened'
        ? `Darkened cells arrive at or after the ${encounter} — computed from an orbit that encounter invalidates. Colour is still C3.`
        : `No cell in this grid arrives at or after the ${encounter}.`;
  }, [cells, props.gridParams, props.supportBoundary]);
  const contourSegments = useMemo(
    () => (cells === null ? [] : buildContourSegments(cells, props.gridParams, C3_CONTOUR_LEVELS, getSelectedBranchC3)),
    [cells, props.gridParams],
  );
  const dlaContourLevels = useMemo(() => buildDlaContourLevels(launchSite), [launchSite]);
  const dlaContourSegments = useMemo(
    () => (cells === null ? [] : buildContourSegments(cells, props.gridParams, dlaContourLevels, getSelectedBranchDla)),
    [cells, dlaContourLevels, props.gridParams],
  );
  const m1ContourSegments = useMemo(
    () => (m1Cells === null ? [] : buildContourSegments(m1Cells, props.gridParams, C3_CONTOUR_LEVELS, getSelectedBranchC3)),
    [m1Cells, props.gridParams],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPinnedCell(null);
    setHoverCell(null);
    setHoverTooltipPosition(null);
    setFamilyGrids(null);
    setM1Cells(null);
    if (propagation.propagatable === false) {
      // S18 Item 1: never hand a non-elliptical orbit to the worker — the
      // propagator throws RangeError on it (keplerian.ts validateKeplerianElements)
      // and this surface would show a raw error, or nothing. Refuse before compute.
      setCells(null);
      setComputeMs(null);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    const request = {
      bodyId: props.bodyId,
      bodyElements: props.bodyElements,
      gridParams: props.gridParams,
    };
    // DEC-5 "both" needs both families; AMD-1 rules two messages, one M each, and
    // computeDualFamilyGrids awaits them sequentially behind the client's
    // single-in-flight guard. Without the toggle this is the historical single call.
    const pending = familyToggleEnabled
      ? computeDualFamilyGrids(props.client, request).then((grids) => {
          if (!cancelled) {
            setFamilyGrids(grids);
          }
          return { cells: grids.m0.cells, compute_ms: grids.m0.compute_ms + grids.m1.compute_ms };
        })
      : m1ContourLayerEnabled
        // S18 Item 7 (DEC-5 overlay ruling): same two-message path as the dedicated
        // view, but only the M=0 grid becomes the heatmap; M=1 feeds the contour layer.
        ? computeDualFamilyGrids(props.client, request).then((grids) => {
            if (!cancelled) {
              setM1Cells(grids.m1.cells);
            }
            return { cells: grids.m0.cells, compute_ms: grids.m0.compute_ms + grids.m1.compute_ms };
          })
        : props.client.computeGrid({ ...request, direction: 'outbound', M: props.M });

    void pending.then((result) => {
      if (cancelled) {
        return;
      }
      setCells(result.cells);
      setComputeMs(result.compute_ms);
      setLoading(false);
    }).catch((nextError: Error) => {
      if (cancelled) {
        return;
      }
      setError(nextError.message);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [props.client, props.bodyId, props.bodyElements, props.gridParams, props.M, familyToggleEnabled, m1ContourLayerEnabled, propagation]);

  // DEC-5 family selection. "Selecting M=1 replaces the heatmap with the M=1 grid";
  // "both" renders the composite, whose per-cell provenance is carried by cell.M.
  // The pin/hover are cleared on a mode change because the cell objects differ
  // between families — a stale pin would name the wrong family.
  useEffect(() => {
    if (!familyToggleEnabled || familyGrids === null || familyComposite === null) {
      return;
    }
    const next =
      familyMode === 'm0' ? familyGrids.m0.cells
        : familyMode === 'm1' ? familyGrids.m1.cells
          : familyComposite.cells;
    setCells(next);
    setPinnedCell(null);
    setHoverCell(null);
    setHoverTooltipPosition(null);
  }, [familyToggleEnabled, familyGrids, familyComposite, familyMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || cells === null) {
      return;
    }

    canvas.width = DISPLAY_WIDTH;
    canvas.height = DISPLAY_HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = HEATMAP_PIXEL_WIDTH;
    offscreen.height = HEATMAP_PIXEL_HEIGHT;
    const offscreenContext = offscreen.getContext('2d');
    if (!offscreenContext) {
      return;
    }

    const image = offscreenContext.createImageData(HEATMAP_PIXEL_WIDTH, HEATMAP_PIXEL_HEIGHT);

    for (let depIndex = 0; depIndex < props.gridParams.nDep; depIndex += 1) {
      for (let tofIndex = 0; tofIndex < props.gridParams.nTof; tofIndex += 1) {
        const cell = cells[depIndex * props.gridParams.nTof + tofIndex];
        const selectedBranch = cell.selectedBranch === null ? null : cell.branches[cell.selectedBranch];
        const rgb = colorForPorkchopCell(cell.status, selectedBranch?.c3 ?? null);
        const rowFromTop = props.gridParams.nTof - 1 - tofIndex;
        const pixelOffset = (rowFromTop * HEATMAP_PIXEL_WIDTH + depIndex) * 4;
        image.data[pixelOffset] = rgb[0];
        image.data[pixelOffset + 1] = rgb[1];
        image.data[pixelOffset + 2] = rgb[2];
        image.data[pixelOffset + 3] = 255;
      }
    }

    offscreenContext.putImageData(image, 0, 0);
    context.clearRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);
    context.imageSmoothingEnabled = false;
    context.drawImage(offscreen, 0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);

    // S18 Item 6 (DEC-18-7): de-emphasise — never suppress — the cells whose
    // arrival falls at or after the L1 encounter, then draw the boundary
    // (arrival == encounter) as a dashed curve. Opacity only: colour stays C3.
    if (props.supportBoundary !== undefined) {
      const boundary = props.supportBoundary;
      const cellWidthPx = DISPLAY_WIDTH / props.gridParams.nDep;
      const cellHeightPx = DISPLAY_HEIGHT / props.gridParams.nTof;
      context.save();
      context.fillStyle = 'rgba(5,7,13,0.55)';
      for (let depIndex = 0; depIndex < props.gridParams.nDep; depIndex += 1) {
        for (let tofIndex = 0; tofIndex < props.gridParams.nTof; tofIndex += 1) {
          const cell = cells[depIndex * props.gridParams.nTof + tofIndex];
          if (!isArrivalAfterEncounter(cell, boundary)) {
            continue;
          }
          const rowFromTop = props.gridParams.nTof - 1 - tofIndex;
          context.fillRect(depIndex * cellWidthPx, rowFromTop * cellHeightPx, cellWidthPx, cellHeightPx);
        }
      }
      context.restore();

      context.save();
      context.lineWidth = 1.5;
      context.lineCap = 'round';
      context.setLineDash([5, 4]);
      context.strokeStyle = 'rgba(255,255,255,0.95)';
      context.beginPath();
      for (const run of boundaryCurveRuns(cells, props.gridParams, boundary)) {
        run.forEach((point, index) => {
          const { x, y } = getDisplayCoordinatesForGridPoint(point.depIndex, point.tofIndex, props.gridParams);
          if (index === 0) {
            context.moveTo(x, y);
          } else {
            context.lineTo(x, y);
          }
        });
      }
      context.stroke();
      context.restore();
    }

    // INV-016b provenance layer: in "both", mark the cells whose window came from the
    // M=1 family with a stipple drawn semi-transparently OVER the composite heatmap.
    // Deliberately NOT colour — colour is reserved for C3, so the family must be
    // carried by a separate channel (dispatch 4.3: "Do NOT rely on colour alone").
    if (familyToggleEnabled && familyMode === 'both') {
      const cellWidthPx = DISPLAY_WIDTH / props.gridParams.nDep;
      const cellHeightPx = DISPLAY_HEIGHT / props.gridParams.nTof;
      const dotSize = Math.max(1, Math.min(2, Math.min(cellWidthPx, cellHeightPx) / 3));
      // Same cell the rest of the view calls the global minimum (drives the readout and
      // the tour anchor) — reused by identity so the surface cannot hold two different
      // notions of "the minimum".
      const minimumCell = findGlobalMinimumCell(cells);
      context.save();
      context.fillStyle = 'rgba(255,255,255,0.62)';
      for (let depIndex = 0; depIndex < props.gridParams.nDep; depIndex += 1) {
        for (let tofIndex = 0; tofIndex < props.gridParams.nTof; tofIndex += 1) {
          const cell = cells[depIndex * props.gridParams.nTof + tofIndex];
          if (cell.status !== 'ok' || cell.M !== 1) {
            continue;
          }
          const rowFromTop = props.gridParams.nTof - 1 - tofIndex;
          // Checkerboard the stipple so a solid M=1 region reads as texture, not a wash —
          // EXCEPT the minimum cell, which is always marked: it is the window a user acts
          // on, and INV-016b bites hardest there, so its family must never fall in a
          // parity gap. The M=1 test above still applies — an M=0 minimum stays
          // un-stippled, because the stipple asserts "this came from M=1".
          if (cell !== minimumCell && (depIndex + rowFromTop) % 2 !== 0) {
            continue;
          }
          context.fillRect(
            depIndex * cellWidthPx + (cellWidthPx - dotSize) / 2,
            rowFromTop * cellHeightPx + (cellHeightPx - dotSize) / 2,
            dotSize,
            dotSize,
          );
        }
      }
      context.restore();
    }

    if (showContours) {
      context.save();
      context.lineWidth = 1.2;
      context.lineCap = 'round';
      for (const segment of contourSegments) {
        context.beginPath();
        context.strokeStyle = segment.strokeStyle;
        context.moveTo(segment.x1, segment.y1);
        context.lineTo(segment.x2, segment.y2);
        context.stroke();
      }
      context.restore();
    }

    // S18 Item 7 (DEC-5 overlay ruling): the M=1 family as a contour LAYER over
    // the M=0 heatmap. Dashed so it never reads as the M=0 iso-C3 lines; the
    // heatmap colour underneath is still M=0's C3.
    if (m1ContourLayerEnabled && showM1Contours) {
      context.save();
      context.lineWidth = 1.2;
      context.lineCap = 'round';
      context.setLineDash([3, 3]);
      context.strokeStyle = 'rgba(253,224,71,0.9)';
      for (const segment of m1ContourSegments) {
        context.beginPath();
        context.moveTo(segment.x1, segment.y1);
        context.lineTo(segment.x2, segment.y2);
        context.stroke();
      }
      context.restore();
    }

    if (props.showDlaOverlayControl === true && props.showDlaContours === true) {
      context.save();
      context.lineWidth = 2;
      context.lineCap = 'round';
      context.setLineDash([8, 5]);
      for (const segment of dlaContourSegments) {
        context.beginPath();
        context.strokeStyle = segment.strokeStyle;
        context.moveTo(segment.x1, segment.y1);
        context.lineTo(segment.x2, segment.y2);
        context.stroke();
      }
      context.restore();
    }

    const drawCellMarker = (
      cell: PorkchopWorkerCell | null,
      strokeStyle: string,
      fillStyle: string,
      radius: number,
      draw: typeof drawMarker = drawMarker,
    ) => {
      if (cell === null) {
        return;
      }
      const indices = getGridIndicesForCell(cell, props.gridParams);
      if (indices === null) {
        return;
      }
      const { x, y } = getDisplayCoordinatesForIndices(
        indices.depIndex,
        indices.tofIndex,
        props.gridParams,
      );
      draw(context, x, y, strokeStyle, fillStyle, radius);
    };

    // Extremes first, so a user's pin and the hover marker draw ON TOP of them — the
    // cell you are acting on must never be obscured by a fact-about-the-grid marker.
    if (props.showGridExtremes === true && extremes !== null && extremes.kind === 'extremes') {
      drawCellMarker(extremes.minimum.cell, 'rgba(255,255,255,0.92)', 'rgba(10,13,20,0.10)', 11);
      drawCellMarker(extremes.maximum.cell, 'rgba(255,255,255,0.92)', 'rgba(10,13,20,0.10)', 11, drawSquareMarker);
    }

    drawCellMarker(pinnedCell, 'rgba(255,255,255,0.92)', 'rgba(10,13,20,0.22)', 8);
    drawCellMarker(hoverCell, 'rgba(167,243,208,0.95)', 'rgba(167,243,208,0.16)', 6);
  }, [cells, contourSegments, dlaContourSegments, extremes, familyMode, familyToggleEnabled, hoverCell, m1ContourLayerEnabled, m1ContourSegments, pinnedCell, props.gridParams, props.showDlaContours, props.showDlaOverlayControl, props.showGridExtremes, props.supportBoundary, showContours, showM1Contours]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || cells === null) {
      return;
    }

    const handleClick = (event: MouseEvent) => {
      const cell = getCellAtCoordinates(event, canvas, cells, props.gridParams);
      if (cell !== null) {
        pinCell(cell);
      }
    };

    canvas.addEventListener('click', handleClick);
    return () => {
      canvas.removeEventListener('click', handleClick);
    };
  }, [cells, pinCell, props.gridParams]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || cells === null) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      const cell = getCellAtCoordinates(event, canvas, cells, props.gridParams);
      const rect = canvas.getBoundingClientRect();
      setHoverCell(cell);
      setHoverTooltipPosition({
        x: Math.min(Math.max(event.clientX - rect.left + 12, 8), rect.width - 188),
        y: Math.min(Math.max(event.clientY - rect.top + 12, 8), rect.height - 108),
      });
    };

    const handlePointerLeave = () => {
      setHoverCell(null);
      setHoverTooltipPosition(null);
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    return () => {
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [cells, props.gridParams]);

  useEffect(() => {
    if (cells === null || props.validatedTarget === undefined) {
      return;
    }
    const cell = getNearestCellForTarget(
      props.validatedTarget.depJD,
      props.validatedTarget.tofDays,
      cells,
      props.gridParams,
    );
    if (cell !== null) {
      pinCell(cell);
    }
  }, [cells, pinCell, props.gridParams, props.validatedTarget]);

  const pinnedReadout = useMemo(
    () => (pinnedCell === null ? null : buildPinnedReadout(pinnedCell, launchSite)),
    [launchSite, pinnedCell],
  );
  const hoverReadout = useMemo(
    () => (hoverCell === null ? null : buildPinnedReadout(hoverCell, launchSite)),
    [hoverCell, launchSite],
  );
  const globalMinimumCell = useMemo(
    () => (readoutCells === null ? null : findGlobalMinimumCell(readoutCells)),
    [readoutCells],
  );
  const globalMinimumReadout = useMemo(
    () => (globalMinimumCell === null ? null : buildPinnedReadout(globalMinimumCell, launchSite)),
    [globalMinimumCell, launchSite],
  );
  // C-5..C-7, C-13: the notices under the Grid extremes heading, for a body with a
  // support boundary. H-1 fix (S20_FRONT_C_FIX_ROUND3_2026-12-04): noPreDateSolution
  // (C-13) and the hidden-solvable-cell count (C-5) are two INDEPENDENT populations —
  // cells that never solved before the boundary vs. cells the filter masked — that
  // happen to share this one computed block. The old single-FilterNotice return let
  // the C-13 branch short-circuit before the `hidden >= 1` check below it, silently
  // dropping the hidden-count disclosure whenever both conditions held simultaneously
  // (re-derived case: body 1620, M=1 — 4 pre-date cells, 0 solved, AND 15,930 solvable
  // cells arriving at/after the boundary). Both notices render together when both
  // conditions hold, same array-of-notices composition app/compare/main.ts already
  // uses for its own multiple independent notices (hiddenNotice/shownNotice/
  // noSupportedNotice/allUnsupportedNotice).
  const readoutNotices: readonly FilterNotice[] = (() => {
    const boundary = props.supportBoundary;
    if (readoutFilter === null || boundary === undefined) {
      return [];
    }
    const hidden = readoutFilter.hiddenSolvableCellCount;
    if (props.hideUnsupported === true) {
      // G-2 fix (S20_FRONT_C_FIX_ROUND2_2026-12-03): noSupportedCell used to conflate
      // two different claims under one boolean. noPreDateCell is the literal C-6 case
      // ("no cell in this grid arrives before {date}"); noPreDateSolution is cells DO
      // arrive before the date, none of them solved — a different sentence (C-13).
      if (readoutFilter.noPreDateCell) {
        // C-6's own sentence already carries both counts (every cell removed, and how
        // many of those solved), so a separate C-5 line would just repeat it.
        const removed = (cells?.length ?? 0) - readoutFilter.cells.length;
        return [noSupportedCellNotice(removed, hidden, boundary.encounterDateLabel, boundary.encounterBody)];
      }
      if (readoutFilter.noPreDateSolution) {
        // H-1 fix: C-13 (no pre-date cell solved) and C-5 (cells the filter masked)
        // are independent — a body can have both at once. Render both.
        const noSolution = noPreDateSolutionNotice(boundary.encounterDateLabel, boundary.encounterBody);
        return hidden >= 1
          ? [noSolution, hiddenCellsNotice(hidden, boundary.encounterDateLabel, boundary.encounterBody)]
          : [noSolution];
      }
      return hidden >= 1 ? [hiddenCellsNotice(hidden, boundary.encounterDateLabel, boundary.encounterBody)] : [];
    }
    return hidden >= 1 ? [shownUnsupportedCellsNotice(hidden, boundary.encounterDateLabel, boundary.encounterBody)] : [];
  })();
  const readoutNoticeNode =
    readoutNotices.length === 0
      ? null
      : readoutNotices.map((notice, index) =>
          h(
            'div',
            { key: index, style: 'font-size:12px;line-height:1.5;margin-bottom:10px;color:#cbd5e1;' },
            notice.text,
            props.onHideUnsupportedChange === undefined
              ? notice.control
              : h(
                  'button',
                  {
                    type: 'button',
                    style: 'display:inline;margin:0 0 0 2px;padding:0;border:0;background:transparent;color:#7dd3fc;font:inherit;text-decoration:underline;cursor:pointer;',
                    onClick: () => props.onHideUnsupportedChange?.(props.hideUnsupported !== true),
                  },
                  notice.control,
                ),
          ),
        );
  // "In this grid" stops being true once the filter takes a solved cell out of the extremes
  // (they are still drawn on the heatmap, darkened). With no hidden cell solved it holds.
  const extremesBoundary =
    props.hideUnsupported === true && readoutFilter !== null && readoutFilter.hiddenSolvableCellCount >= 1
      ? props.supportBoundary
      : undefined;
  const extremesWording = extremesBoundary === undefined
    ? {
        facts: 'Facts about the displayed grid.',
        lowest: 'Lowest departure C3 in this grid',
        highest: 'Highest departure C3 in this grid',
      }
    : {
        facts: supportedExtremesFactsSentence(extremesBoundary.encounterDateLabel, extremesBoundary.encounterBody),
        lowest: lowestSupportedExtremeLabel(extremesBoundary.encounterDateLabel, extremesBoundary.encounterBody),
        highest: highestSupportedExtremeLabel(extremesBoundary.encounterDateLabel, extremesBoundary.encounterBody),
      };
  const depEndLabel = formatJdTdb(props.gridParams.depEndJD);
  const depStartLabel = formatJdTdb(props.gridParams.depStartJD);
  const tofMinLabel = `${formatNumber(props.gridParams.tofMinDays, 1)} d`;
  const tofMaxLabel = `${formatNumber(props.gridParams.tofMaxDays, 1)} d`;
  const hasValidatedTarget = props.validatedTarget !== undefined;
  // The title must name what is actually on screen, not a hardcoded family.
  const familyLabel = familyToggleEnabled
    ? (familyMode === 'both' ? 'M=0 + M=1' : familyMode === 'm0' ? 'M=0' : 'M=1')
    : `M=${props.M}`;
  const c3FamilyLabel = familyToggleEnabled
    ? (familyMode === 'both'
      ? 'families M=0 + M=1'
      : familyMode === 'm0'
        ? 'single-revolution (M=0)'
        : 'multi-revolution (M=1)')
    : props.M === 0
      ? 'single-revolution (M=0)'
      : 'multi-revolution (M=1)';
  const legendGradient = useMemo(() => buildLegendGradient(), []);

  useEffect(() => {
    props.onPinnedCellChange?.(pinnedReadout);
  }, [pinnedReadout, props.onPinnedCellChange]);

  useEffect(() => {
    props.onGlobalMinimumCellChange?.(globalMinimumReadout);
  }, [globalMinimumReadout, props.onGlobalMinimumCellChange]);

  useEffect(() => {
    const emitRect = () => {
      const canvas = canvasRef.current;
      if (canvas === null || globalMinimumCell === null) {
        props.onGlobalMinimumCellRectChange?.(null);
        return;
      }
      const indices = getGridIndicesForCell(globalMinimumCell, props.gridParams);
      if (indices === null) {
        props.onGlobalMinimumCellRectChange?.(null);
        return;
      }
      const canvasRect = canvas.getBoundingClientRect();
      const cellWidth = canvasRect.width / props.gridParams.nDep;
      const cellHeight = canvasRect.height / props.gridParams.nTof;
      const rowFromTop = props.gridParams.nTof - 1 - indices.tofIndex;
      props.onGlobalMinimumCellRectChange?.({
        left: canvasRect.left + indices.depIndex * cellWidth,
        top: canvasRect.top + rowFromTop * cellHeight,
        width: cellWidth,
        height: cellHeight,
      });
    };

    emitRect();
    window.addEventListener('resize', emitRect);
    return () => {
      window.removeEventListener('resize', emitRect);
    };
  }, [globalMinimumCell, props.gridParams, props.onGlobalMinimumCellRectChange]);

  useEffect(() => {
    if (
      props.pinGlobalMinimumRequestId === undefined ||
      props.pinGlobalMinimumRequestId <= 0 ||
      globalMinimumCell === null
    ) {
      return;
    }
    pinCell(globalMinimumCell);
  }, [globalMinimumCell, pinCell, props.pinGlobalMinimumRequestId]);

  return h(
    'div',
    { style: FRAME_STYLE },
    h(
      'div',
      { style: PANEL_STYLE },
      h(
        'div',
        { style: 'font-size:20px;font-weight:600;margin-bottom:8px;' },
        hasValidatedTarget
          ? `${props.bodyLabel} — ${familyLabel}`
          : `${props.bodyLabel} — Earth-Departure Porkchop (${familyLabel})`,
      ),
      hasValidatedTarget
        ? h(
            'div',
            { style: 'font-size:13px;opacity:0.85;line-height:1.5;' },
            'Standalone Phase B smoke mount. X axis: departure date (early → late). Y axis: TOF days (short bottom → long top). ',
            computeMs === null ? '' : `worker compute ${formatNumber(computeMs, 1)} ms.`,
          )
        : h(
            'div',
            { style: 'font-size:13px;opacity:0.85;line-height:1.5;' },
            'Departure date runs left to right; time of flight increases upward. Color shows departure C3 energy (km²/s²) on a logarithmic scale — darker regions are lower-energy, more accessible transfer windows.',
          ),
      familyToggleEnabled
        ? h(
            'div',
            {
              style: 'display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px;margin-top:14px;padding:10px 12px;border:1px solid rgba(255,255,255,0.16);border-radius:10px;background:rgba(255,255,255,0.04);font-size:13px;',
            },
            h('span', { style: 'font-weight:700;' }, 'Transfer family'),
            ...FAMILY_MODE_OPTIONS.map(([value, label]) =>
              h(
                'label',
                { style: 'display:flex;align-items:center;gap:8px;cursor:pointer;opacity:0.95;' },
                h('input', {
                  type: 'radio',
                  id: `porkchop-family-${value}`,
                  name: 'porkchop-family-mode',
                  value,
                  checked: familyMode === value,
                  onInput: () => setFamilyMode(value),
                }),
                label,
              ),
            ),
          )
        : null,
      familyToggleEnabled && familyMode === 'both'
        ? h(
            'div',
            { style: 'font-size:12px;opacity:0.85;line-height:1.5;margin-top:8px;' },
            'Both families are searched and each cell shows whichever gives the lower departure C3. Stippled cells came from M=1 (one revolution); un-stippled cells from M=0 (direct). Colour encodes C3 only — the stipple, not the colour, identifies the family, and the pinned readout names it.',
          )
        : null,
      h(
        'label',
        {
          style: 'display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12px;opacity:0.9;cursor:pointer;',
        },
        h('input', {
          type: 'checkbox',
          id: 'porkchop-show-contours',
          name: 'porkchop-show-contours',
          checked: showContours,
          onInput: () => setShowContours((current) => !current),
        }),
        `Show contours (${C3_CONTOUR_LEVELS.map((level) => level.value).join(', ')} km²/s²)`,
      ),
      h(
        'label',
        {
          style: 'display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;opacity:0.9;cursor:pointer;',
        },
        h('input', {
          type: 'checkbox',
          id: 'porkchop-hide-near-zero-c3',
          name: 'porkchop-hide-near-zero-c3',
          checked: hideNearZeroC3,
          onInput: () => {
            const next = !hideNearZeroC3;
            setHideNearZeroC3(next);
            props.onHideNearZeroC3Change?.(next);
          },
        }),
        'Hide near-zero-C3 windows',
      ),
      m1ContourLayerEnabled
        ? h(
            'label',
            {
              style: 'display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;opacity:0.9;cursor:pointer;',
              title: 'Draws the one-revolution (M=1) family as dashed iso-C3 contours over the M=0 heatmap. The heatmap, readouts and extremes stay M=0.',
            },
            h('input', {
              type: 'checkbox',
              id: 'porkchop-show-m1-contours',
              name: 'porkchop-show-m1-contours',
              checked: showM1Contours,
              disabled: m1Cells === null,
              onInput: () => setShowM1Contours((current) => !current),
            }),
            `M=1 contour layer (dashed; ${C3_CONTOUR_LEVELS.map((level) => level.value).join(', ')} km²/s²)`,
          )
        : null,
      hasValidatedTarget
        ? h(
            'button',
            {
              type: 'button',
              style: 'margin-top:12px;padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:#172033;color:#eef2ff;font:inherit;cursor:pointer;',
              onClick: () => {
                if (cells === null || props.validatedTarget === undefined) {
                  return;
                }
                const cell = getNearestCellForTarget(
                  props.validatedTarget.depJD,
                  props.validatedTarget.tofDays,
                  cells,
                  props.gridParams,
                );
                if (cell !== null) {
                  pinCell(cell);
                }
              },
            },
            'Pin validated cell',
          )
        : null,
    ),
    h(
      'div',
      { style: PANEL_STYLE },
      // S18 Item 1: the refusal sentence takes the grid's place. Checked before
      // `loading` so the first paint never flashes "Loading…" for a body that
      // will never load.
      propagation.propagatable === false
        ? h('div', { style: 'font-size:15px;color:#ff8ba7;padding:18px 0;line-height:1.5;' }, propagation.message)
        : loading
        ? h('div', { style: 'font-size:15px;padding:18px 0;' }, 'Loading screening data…')
        : error !== null
          ? h('div', { style: 'font-size:15px;color:#ff8ba7;padding:18px 0;' }, error)
          : h(
              'div',
              { style: 'display:flex;flex-direction:column;gap:10px;' },
              h(
                'div',
                { style: LABEL_ROW_STYLE },
                h('span', null, `TOF ↑ ${tofMaxLabel}`),
                h('span', null, `${depStartLabel} → ${depEndLabel}`),
              ),
              h(
                'div',
                { style: CANVAS_STAGE_STYLE },
                h('canvas', {
                  ref: canvasRef,
                  width: DISPLAY_WIDTH,
                  height: DISPLAY_HEIGHT,
                  style: CANVAS_STYLE,
                }),
                hoverReadout !== null && hoverTooltipPosition !== null
                  ? h(
                      'div',
                      {
                        style: `${TOOLTIP_STYLE};left:${formatNumber(hoverTooltipPosition.x, 0)}px;top:${formatNumber(hoverTooltipPosition.y, 0)}px;`,
                      },
                      h('div', { style: 'font-weight:600;margin-bottom:6px;' }, 'Hover cell'),
                      h('div', null, `Solver status: ${hoverReadout.status}`),
                      familyToggleEnabled
                        ? h('div', null, `Family: M=${hoverReadout.M}`)
                        : null,
                      h('div', null, `Departure: ${formatJdTdb(hoverReadout.depJD)}`),
                      h('div', null, `TOF: ${formatNumber(hoverReadout.tofDays, 3)} d`),
                      h(
                        'div',
                        null,
                        `C3: ${hoverReadout.c3 === null ? 'n/a' : `${formatNumber(hoverReadout.c3, 6)} km²/s²`}`,
                      ),
                      props.supportBoundary !== undefined && hoverCell !== null && isArrivalAfterEncounter(hoverCell, props.supportBoundary)
                        ? h(
                            'div',
                            { style: 'margin-top:6px;max-width:220px;white-space:normal;color:#fbbf24;font-style:italic;' },
                            unsupportedCellMessage(props.supportBoundary),
                          )
                        : null,
                    )
                  : null,
              ),
              boundaryCaption !== null
                ? h('div', { style: 'font-size:12px;line-height:1.5;color:#fbbf24;' }, boundaryCaption)
                : null,
              h(
                'div',
                { style: LABEL_ROW_STYLE },
                h('span', null, `TOF ↓ ${tofMinLabel}`),
                h(
                  'div',
                  { style: LEGEND_STACK_STYLE },
                  h('div', { style: `${LEGEND_BAR_STYLE};background:${legendGradient};` }),
                  h(
                    'div',
                    { style: LEGEND_TICKS_STYLE },
                    h('span', null, '1'),
                    h('span', null, '10'),
                    h('span', null, '100'),
                    h('span', null, '1000'),
                  ),
                  h('div', { style: 'font-size:10px;opacity:0.7;width:280px;text-align:right;' }, 'logarithmic scale'),
                  props.showDlaOverlayControl === true
                    ? [
                        h(
                          'div',
                          {
                            key: 'dla-legend-green',
                            style: 'display:flex;align-items:center;justify-content:flex-end;gap:6px;width:280px;font-size:10px;opacity:0.85;',
                          },
                          h('span', { style: 'display:inline-block;width:26px;border-top:2px dashed #22c55e;' }),
                          h('span', null, `min direct inclination (iMin): ${formatNumber(launchSite.iMinDeg, 1)}° from ${launchSite.name}`),
                        ),
                        h(
                          'div',
                          {
                            key: 'dla-legend-red',
                            style: 'display:flex;align-items:center;justify-content:flex-end;gap:6px;width:280px;font-size:10px;opacity:0.85;',
                          },
                          h('span', { style: 'display:inline-block;width:26px;border-top:2px dashed #ef4444;' }),
                          h(
                            'span',
                            null,
                            launchSite.dlaCeilingDeg >= 90
                              ? `max direct declination (ceiling): none - direct launches from ${launchSite.name} reach every declination (minimum inclination ${formatNumber(launchSite.iMinDeg, 1)}°)`
                              : `max direct declination (ceiling): ${formatNumber(launchSite.dlaCeilingDeg, 1)}° from ${launchSite.name}`,
                          ),
                        ),
                      ]
                    : null,
                ),
              ),
            ),
    ),
    props.showGridExtremes === true
      ? h(
          'div',
          { style: PANEL_STYLE },
          h('div', { style: 'font-size:15px;font-weight:600;margin-bottom:6px;' }, 'Grid extremes'),
          h(
            'div',
            { style: 'font-size:12px;opacity:0.8;line-height:1.5;margin-bottom:10px;' },
            `${extremesWording.facts} Lowest departure C3 is not the best mission — a higher-C3 cell with shorter TOF or lower arrival v∞ may suit a given objective better.`,
          ),
          readoutNoticeNode,
          extremes === null
            ? h('div', { style: 'font-size:13px;opacity:0.75;' }, 'Computing…')
            : extremes.kind === 'no-solvable-cells'
              ? readoutFilter?.noPreDateCell === true || readoutFilter?.noPreDateSolution === true
                ? null // C-6 or C-13 above already says why; "No solvable cells" would contradict it
                : h('div', { style: 'font-size:13px;opacity:0.75;' }, 'No solvable cells in this grid.')
              : h(
                  'div',
                  { style: 'display:flex;flex-direction:column;gap:8px;' },
                  ...([
                    [extremesWording.lowest, extremes.minimum],
                    [extremesWording.highest, extremes.maximum],
                  ] as const).map(([label, entry]) =>
                    h(
                      'button',
                      {
                        type: 'button',
                        style: 'display:block;width:100%;text-align:left;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#eef2ff;font:inherit;font-size:13px;line-height:1.5;cursor:pointer;',
                        onClick: () => pinCell(entry.cell),
                      },
                      h('div', { style: 'font-weight:600;margin-bottom:2px;' }, label),
                      h(
                        'div',
                        { style: 'opacity:0.92;' },
                        isNearZeroC3Degenerate(entry.c3) && hideNearZeroC3
                          ? nearZeroC3HiddenNotice(nearZeroC3HiddenCount)
                          : `${formatNumber(entry.c3, 6)} km²/s² (${formatJdC3GridLabel(props.gridParams)}) · ${c3FamilyLabel} · Departure ${formatJdTdb(entry.cell.depJD)} · TOF ${formatNumber(entry.cell.tofDays, 3)} d` +
                            (props.supportBoundary !== undefined && isArrivalAfterEncounter(entry.cell, props.supportBoundary)
                              ? ` · arrives at or after the ${props.supportBoundary.encounterDateLabel} encounter (unsupported region)`
                              : ''),
                        NearZeroC3Badge({ flagged: isNearZeroC3Degenerate(entry.c3) && !hideNearZeroC3 }),
                      ),
                    ),
                  ),
                ),
        )
      : null,
    h(
      'div',
      { style: PANEL_STYLE },
      h('div', { style: 'font-size:15px;font-weight:600;margin-bottom:10px;' }, 'Pinned cell'),
      pinnedReadout === null
        ? h('div', { style: 'font-size:13px;opacity:0.75;' }, 'Click a cell to pin departure/arrival values.')
        : h(
            'div',
            { style: 'display:grid;grid-template-columns:max-content 1fr;gap:8px 14px;font-size:13px;line-height:1.5;' },
            h('span', null, 'Solver status'),
            h('span', null, pinnedReadout.status),
            ...(pinnedReadout.status === THROUGH_SUN_STATUS_TOKEN
              ? [h('span', null, ''), h('span', null, THROUGH_SUN_REFUSAL_COPY)]
              : []),
            h('span', null, 'Departure'),
            h('span', null, formatJdTdb(pinnedReadout.depJD)),
            h('span', null, 'Arrival'),
            h('span', null, formatJdTdb(pinnedReadout.arrivalJD)),
            h('span', null, 'TOF'),
            h('span', null, `${formatNumber(pinnedReadout.tofDays, 3)} d`),
            h('span', null, 'M'),
            h('span', null, String(pinnedReadout.M)),
            h('span', null, 'Branch'),
            h('span', null, pinnedReadout.selectedBranchLabel ?? 'n/a'),
            h('span', null, 'Branch index'),
            h('span', null, pinnedReadout.selectedBranchIndex === null ? 'n/a' : String(pinnedReadout.selectedBranchIndex)),
            h('span', null, 'C3'),
            h(
              'span',
              null,
              pinnedReadout.c3 === null
                ? 'n/a'
                : isNearZeroC3Degenerate(pinnedReadout.c3) && hideNearZeroC3
                  ? nearZeroC3HiddenNotice(nearZeroC3HiddenCount)
                  : `${formatNumber(pinnedReadout.c3, 6)} km²/s² (${formatJdC3GridLabel(props.gridParams)})`,
              NearZeroC3Badge({
                flagged: pinnedReadout.c3 !== null &&
                  isNearZeroC3Degenerate(pinnedReadout.c3) &&
                  !hideNearZeroC3,
              }),
            ),
            h('span', null, 'DLA'),
            h(
              'span',
              { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' },
              pinnedReadout.dlaDeg === null ? '—' : `${formatNumber(pinnedReadout.dlaDeg, 1)}°`,
              renderFeasibilityBadge(pinnedReadout.feasibility),
              pinnedReadout.feasibility === null
                ? null
                : h(
                    'span',
                    { style: 'font-size:11px;color:#93a4bf;white-space:nowrap;' },
                    `· ${pinnedReadout.siteName}`,
                  ),
            ),
            h('span', null, ''),
            h(
              'span',
              { style: 'font-size:11px;line-height:1.45;color:#93a4bf;font-style:italic;' },
              'Screening estimate. Actual launch geometry may differ (see azimuth constraints).',
            ),
            props.supportBoundary !== undefined && pinnedCell !== null && isArrivalAfterEncounter(pinnedCell, props.supportBoundary)
              ? [
                  h('span', { key: 'unsupported-label' }, ''),
                  h(
                    'span',
                    { key: 'unsupported-text', style: 'font-size:11px;line-height:1.45;color:#fbbf24;font-style:italic;' },
                    unsupportedCellMessage(props.supportBoundary),
                  ),
                ]
              : null,
            pinnedReadout.feasibility === 'AMBER'
              ? [
                  h('span', { key: 'amber-advisory-label' }, ''),
                  h(
                    'span',
                    { key: 'amber-advisory-text', style: 'font-size:11px;line-height:1.45;color:#fbbf24;font-style:italic;' },
                    'Advisory: Raised-inclination injection — plane-matching is absorbed by launch geometry: zero added ΔV in this model (below screening error bars); a payload penalty for this launch site and vehicle still applies.',
                  ),
                ]
              : null,
            pinnedReadout.feasibility === 'RED'
              ? [
                  h('span', { key: 'red-advisory-label' }, ''),
                  h(
                    'span',
                    { key: 'red-advisory-text', style: 'font-size:11px;line-height:1.45;color:#fca5a5;font-style:italic;' },
                    'Dogleg required — beyond direct-injection capability; not feasible at screening fidelity (no priced number: a plane change of this class consumes most vehicle payload).',
                  ),
                ]
              : null,
            props.validatedTarget === undefined
              ? null
              : [
                  h('span', { key: 'expected-c3-label' }, 'Expected C3'),
                  h('span', { key: 'expected-c3-value' }, `${formatNumber(props.validatedTarget.expectedC3, 2)} km²/s²`),
                ],
            h('span', null, 'v∞ dep'),
            h('span', null, pinnedReadout.vInfDep === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfDep, 6)} km/s`),
            h('span', null, 'v∞ arr'),
            h('span', null, pinnedReadout.vInfArr === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfArr, 6)} km/s`),
          ),
    ),
  );
}
