import { formatGridDescriptor, type GridDescriptor } from './C3Value.js';

/**
 * S20 Front D, step 3: a v-infinity that cannot be shown without the epoch it belongs
 * to, the grid that produced it and the words to show when it does not exist.
 *
 * Every prop is required, with no default, on the C3Value pattern (a value whose
 * provenance is optional is a value that can be printed without it). tests/v2-vinf-value
 * type-checks a call missing each prop and fails if one becomes optional.
 *
 * Precision (SS9.14 item 5):
 *   'readout-3dp' the Return leg panel: three decimals in km/s.
 *   'sig3'        compare's column: three significant figures.
 */
export type VInfPrecision = 'readout-3dp' | 'sig3';

export interface VInfValueProps {
  /** v-infinity magnitude; null (or any non-finite number) means there is no value to show. */
  readonly value: number | null;
  readonly unit: 'km/s';
  /** The epoch the value belongs to, already formatted (e.g. the Earth-arrival date). */
  readonly epochLabel: string;
  readonly grid: GridDescriptor;
  /** Shown instead of the value when it is null or non-finite. */
  readonly refusal: string;
  readonly precision: VInfPrecision;
}

/** Three significant figures without exponent notation: 3.21, 12.3, 100, 0.0123. Zero is 0.00. */
function formatThreeSignificantFigures(value: number): string {
  if (value === 0) {
    return '0.00';
  }
  const rounded = Number(value.toPrecision(3));
  const exponent = Math.floor(Math.log10(Math.abs(rounded)));
  return rounded.toFixed(Math.max(0, 2 - exponent));
}

/** The number alone, or null when there is none to show. */
export function formatVInfKmps(value: number | null, precision: VInfPrecision): string | null {
  if (value === null || !Number.isFinite(value)) {
    return null;
  }
  return precision === 'readout-3dp' ? value.toFixed(3) : formatThreeSignificantFigures(value);
}

export function VInfValue(props: VInfValueProps): string {
  const gridText = formatGridDescriptor(props.grid);
  const text = formatVInfKmps(props.value, props.precision);
  if (text === null) {
    return `${props.refusal} (${gridText})`;
  }
  return `${text} ${props.unit} (${props.epochLabel}; ${gridText})`;
}
