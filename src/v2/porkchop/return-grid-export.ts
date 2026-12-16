// Compact columnar JSON export of the paired return grid (S20 Front D, step 4; SS9.11 item 7).
//
// Pure and on demand: D2 calls buildReturnGridExport on click and serialises the result;
// nothing here is held in page state. The raw return result is 51-53 MB as JSON (SS9.11
// item 8), so the export keeps metadata once and, per family, one array per field over the
// cells, the cell's selected branch only, at full precision (no rounding anywhere).
//
// Every number is the kernel's own double, copied, never recomputed: tests compare the
// export with the kernel bit for bit.
//
// SS9.19 item 2: selection's counts sum over both families (selectPairedReturn, unchanged);
// cellCounts are the panel's own distinct counts (countReturnCells, the helper the Return leg
// panel renders D-18, D-19/D-20 and D-21 from), labelled by countsNote.

import {
  RETURN_GRID_METADATA,
  type PorkchopReturnBranch,
  type PorkchopReturnCell,
} from './grid-compute.js';
import { countReturnCells, type ReturnCellCounts } from './return-cell-counts.js';
import type { PairedReturnSelection } from './supported-filter.js';
import type { SupportBoundary } from './support-boundary.js';

export const RETURN_GRID_EXPORT_FORMAT = 'aster-return-grid-columnar-v1';

/** SS9.19 item 2, verbatim: what selection's counts and cellCounts each count. */
export const RETURN_GRID_EXPORT_COUNTS_NOTE =
  "selection's earthSpanRefusedCount, hiddenCount and throughSunCount sum over both families and count a cell once per family; cellCounts counts each grid cell once, as the panel does.";

/** DEC-20-1: not evaluated by the return kernel. Equal to the keys of every branch's `notEvaluated` (tested). */
export const RETURN_GRID_NOT_EVALUATED = [
  'bPlane',
  'entryFlightPathAngle',
  'entryLocation',
  'atmosphereRelativeEntrySpeed',
  'earthMoonCapture',
  'catchFeasibility',
] as const;

const JULIAN_DATE_UNIT = 'days, Julian date, TDB';
const DURATION_UNIT = 'days';

/**
 * SS9.17 item 6: the unit of every Julian-date field and every duration field of the export, by
 * field path ("[]" marks an array of objects). The export's units block is the kernel's units
 * (RETURN_GRID_METADATA.units, unchanged) plus these. A test walks the export and fails when a
 * ...JD, ...Jd or ...Days field has no entry here.
 */
export const RETURN_GRID_EXPORT_FIELD_UNITS = {
  'pinnedOutbound.depJD': JULIAN_DATE_UNIT,
  'supportBoundary.encounterJd': JULIAN_DATE_UNIT,
  'grid.depStartJD': JULIAN_DATE_UNIT,
  'grid.depEndJD': JULIAN_DATE_UNIT,
  'familyGrids[].columns.depJD': JULIAN_DATE_UNIT,
  'pinnedOutbound.tofDays': DURATION_UNIT,
  'grid.tofMinDays': DURATION_UNIT,
  'grid.tofMaxDays': DURATION_UNIT,
  'grid.stayMinDays': DURATION_UNIT,
  'grid.stayMaxDays': DURATION_UNIT,
  'stayWindow.minDays': DURATION_UNIT,
  'stayWindow.maxDays': DURATION_UNIT,
  'familyGrids[].columns.tofDays': DURATION_UNIT,
} as const;

export interface ReturnGridExportFamily {
  readonly M: number;
  readonly cells: readonly PorkchopReturnCell[];
  readonly earthSpanRefusedCount: number;
}

export interface ReturnGridExportInput {
  readonly body: {
    readonly bodyId: string;
    readonly label: string;
    /** Null when the page was not given one (the branches then list it in notSupplied). */
    readonly elementProvenance: string | null;
    readonly tier: string | null;
  };
  readonly supportBoundary: SupportBoundary | undefined;
  /** The pinned outbound cell the return window was built from. */
  readonly pinnedOutbound: {
    readonly depJD: number;
    readonly tofDays: number;
    readonly M: number;
    readonly branch: string | null;
  };
  readonly grid: {
    readonly nDep: number;
    readonly nTof: number;
    readonly depStartJD: number;
    readonly depEndJD: number;
    readonly tofMinDays: number;
    readonly tofMaxDays: number;
    readonly stayMinDays: number;
    readonly stayMaxDays: number;
    readonly earthMaxTdbSeconds: number;
  };
  readonly families: readonly ReturnGridExportFamily[];
  readonly selection: PairedReturnSelection;
  readonly hideUnsupported: boolean;
  /** ISO-8601 UTC, supplied by the caller so the builder stays pure. */
  readonly generatedAtUtc: string;
  /** The source commit the app was built from (see build-id.ts); null when the caller has none. */
  readonly buildId?: string | null;
}

type Column<T> = (T | null)[];
interface VectorColumns {
  readonly x: Column<number>;
  readonly y: Column<number>;
  readonly z: Column<number>;
}

export interface ReturnGridFamilyColumns {
  readonly depJD: number[];
  readonly tofDays: number[];
  readonly status: string[];
  /** The cell's refusal (earth-span), else the first refused branch's (DEC-20-14, through-sun); null when none. */
  readonly refusalReason: Column<string>;
  readonly branch: Column<string>;
  /** The cell's family; never null. */
  readonly M: number[];
  readonly asteroidDepartureTdbSeconds: number[];
  readonly earthArrivalTdbSeconds: number[];
  readonly vInfE: VectorColumns;
  readonly vInfEKmps: Column<number>;
  readonly arrivalC3: Column<number>;
  readonly vInfAsteroidDeparture: VectorColumns;
  readonly vInfAsteroidDepartureKmps: Column<number>;
  readonly v1: VectorColumns;
  readonly v2: VectorColumns;
  readonly arrivalDeclinationDeg: Column<number>;
  readonly departureAfterSupport: Column<boolean>;
}

export interface ReturnGridExport {
  readonly format: typeof RETURN_GRID_EXPORT_FORMAT;
  readonly generatedAtUtc: string;
  readonly buildId: string | null;
  readonly body: ReturnGridExportInput['body'];
  readonly supportBoundary: SupportBoundary | null;
  readonly pinnedOutbound: ReturnGridExportInput['pinnedOutbound'];
  readonly grid: ReturnGridExportInput['grid'] & { readonly cellOrder: string };
  readonly stayWindow: { readonly minDays: number; readonly maxDays: number; readonly maxDaysNote: string };
  readonly families: readonly number[];
  readonly units: typeof RETURN_GRID_METADATA.units & typeof RETURN_GRID_EXPORT_FIELD_UNITS;
  readonly frame: typeof RETURN_GRID_METADATA.vectorFrame;
  readonly epochScale: string;
  /** Heliocentric gravitational parameter the Lambert solves used, km^3/s^2; null when no cell had a branch. */
  readonly muKm3S2: number | null;
  readonly arrivalDeclinationConvention: string;
  readonly selection: PairedReturnSelection & { readonly hideUnsupported: boolean };
  /** SS9.19 item 2: the panel's distinct counts over both families (countReturnCells). */
  readonly cellCounts: ReturnCellCounts;
  readonly countsNote: typeof RETURN_GRID_EXPORT_COUNTS_NOTE;
  readonly notEvaluated: readonly string[];
  readonly columnNotes: string;
  readonly familyGrids: readonly {
    readonly M: number;
    readonly cellCount: number;
    readonly earthSpanRefusedCount: number;
    readonly columns: ReturnGridFamilyColumns;
  }[];
}

function selectedBranch(cell: PorkchopReturnCell): PorkchopReturnBranch | null {
  return cell.selectedBranch === null ? null : cell.branches[cell.selectedBranch] ?? null;
}

function cellRefusal(cell: PorkchopReturnCell): string | null {
  if (cell.refusalReason !== undefined) {
    return cell.refusalReason;
  }
  for (const branch of cell.branches) {
    if (branch.refusalReason !== undefined) {
      return branch.refusalReason;
    }
  }
  return null;
}

function vectorColumns(count: number): VectorColumns {
  return { x: new Array(count).fill(null), y: new Array(count).fill(null), z: new Array(count).fill(null) };
}

function buildFamilyColumns(cells: readonly PorkchopReturnCell[]): ReturnGridFamilyColumns {
  const n = cells.length;
  const nulls = <T>() => new Array<T | null>(n).fill(null);
  const columns: ReturnGridFamilyColumns = {
    depJD: new Array<number>(n),
    tofDays: new Array<number>(n),
    status: new Array<string>(n),
    refusalReason: nulls<string>(),
    branch: nulls<string>(),
    M: new Array<number>(n),
    asteroidDepartureTdbSeconds: new Array<number>(n),
    earthArrivalTdbSeconds: new Array<number>(n),
    vInfE: vectorColumns(n),
    vInfEKmps: nulls<number>(),
    arrivalC3: nulls<number>(),
    vInfAsteroidDeparture: vectorColumns(n),
    vInfAsteroidDepartureKmps: nulls<number>(),
    v1: vectorColumns(n),
    v2: vectorColumns(n),
    arrivalDeclinationDeg: nulls<number>(),
    departureAfterSupport: nulls<boolean>(),
  };
  for (let i = 0; i < n; i += 1) {
    const cell = cells[i];
    columns.depJD[i] = cell.depJD;
    columns.tofDays[i] = cell.tofDays;
    columns.status[i] = cell.status;
    columns.refusalReason[i] = cellRefusal(cell);
    columns.M[i] = cell.M;
    columns.asteroidDepartureTdbSeconds[i] = cell.asteroidDepartureTdbSeconds;
    columns.earthArrivalTdbSeconds[i] = cell.earthArrivalTdbSeconds;
    const branch = selectedBranch(cell);
    if (branch === null) {
      continue;
    }
    columns.branch[i] = branch.branch;
    columns.vInfE.x[i] = branch.vInfE[0];
    columns.vInfE.y[i] = branch.vInfE[1];
    columns.vInfE.z[i] = branch.vInfE[2];
    columns.vInfEKmps[i] = branch.vInfEKmps;
    columns.arrivalC3[i] = branch.arrivalC3;
    columns.vInfAsteroidDeparture.x[i] = branch.vInfAsteroidDeparture[0];
    columns.vInfAsteroidDeparture.y[i] = branch.vInfAsteroidDeparture[1];
    columns.vInfAsteroidDeparture.z[i] = branch.vInfAsteroidDeparture[2];
    columns.vInfAsteroidDepartureKmps[i] = branch.vInfAsteroidDepartureKmps;
    columns.v1.x[i] = branch.v1[0];
    columns.v1.y[i] = branch.v1[1];
    columns.v1.z[i] = branch.v1[2];
    columns.v2.x[i] = branch.v2[0];
    columns.v2.y[i] = branch.v2[1];
    columns.v2.z[i] = branch.v2[2];
    columns.arrivalDeclinationDeg[i] = branch.arrivalDeclinationDeg;
    columns.departureAfterSupport[i] = branch.departureAfterSupport;
  }
  return columns;
}

function firstMu(families: readonly ReturnGridExportFamily[]): number | null {
  for (const family of families) {
    for (const cell of family.cells) {
      const branch = selectedBranch(cell) ?? cell.branches[0];
      if (branch !== undefined) {
        return branch.muKm3S2;
      }
    }
  }
  return null;
}

export function buildReturnGridExport(input: ReturnGridExportInput): ReturnGridExport {
  return {
    format: RETURN_GRID_EXPORT_FORMAT,
    generatedAtUtc: input.generatedAtUtc,
    buildId: input.buildId ?? null,
    body: input.body,
    supportBoundary: input.supportBoundary ?? null,
    pinnedOutbound: input.pinnedOutbound,
    grid: { ...input.grid, cellOrder: 'departure-major, TOF-minor (the kernel order); every column has one entry per cell in this order' },
    stayWindow: {
      minDays: input.grid.stayMinDays,
      maxDays: input.grid.stayMaxDays,
      maxDaysNote: 'a screening choice, not a sourced value (DEC-20-2, OQ-20-2)',
    },
    families: input.families.map((family) => family.M),
    units: { ...RETURN_GRID_METADATA.units, ...RETURN_GRID_EXPORT_FIELD_UNITS },
    frame: RETURN_GRID_METADATA.vectorFrame,
    epochScale: 'TDB seconds since J2000',
    muKm3S2: firstMu(input.families),
    arrivalDeclinationConvention:
      'declination of the v-infinity velocity vector (spacecraft relative to Earth, inbound), ICRF equatorial, +Z north; the incoming radiant has the opposite sign (OQ-20-6)',
    selection: { ...input.selection, hideUnsupported: input.hideUnsupported },
    cellCounts: countReturnCells(input.families, input.supportBoundary),
    countsNote: RETURN_GRID_EXPORT_COUNTS_NOTE,
    notEvaluated: RETURN_GRID_NOT_EVALUATED,
    columnNotes:
      'One selected branch per cell (the kernel\u2019s own per-cell selection, not the paired-return selection). Branch fields are null where a cell has no selected branch; depJD, tofDays, status, M and the two epochs are cell fields and never null. refusalReason is the cell\u2019s (earth-span) or its first refused branch\u2019s (through-sun). Values are full-precision doubles, unrounded.',
    familyGrids: input.families.map((family) => ({
      M: family.M,
      cellCount: family.cells.length,
      earthSpanRefusedCount: family.earthSpanRefusedCount,
      columns: buildFamilyColumns(family.cells),
    })),
  };
}
