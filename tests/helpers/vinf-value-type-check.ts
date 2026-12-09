import { VInfValue, type VInfValueProps } from '../../src/v2/app/design/components/VInfValue.js';
import type { GridDescriptor } from '../../src/v2/app/design/components/C3Value.js';

const grid: GridDescriptor = {
  spanStartUtc: '2026-01-01',
  spanEndUtc: '2040-01-01',
  nDep: 200,
  nTof: 100,
  departureStepLabel: '25.7 d',
  tofStepLabel: '16.6 d',
};

const full: VInfValueProps = {
  value: 3.214,
  unit: 'km/s',
  epochLabel: '2031 Mar 05',
  grid,
  refusal: '\u2014',
  precision: 'readout-3dp',
};

VInfValue(full);

// Each required prop, missing in turn. If a prop becomes optional its line stops being an error
// and tsc reports the unused directive, which fails the test.
// @ts-expect-error value is required (null is the honest "no value", omission is not).
VInfValue({ unit: 'km/s', epochLabel: 'e', grid, refusal: 'r', precision: 'sig3' });
// @ts-expect-error unit is required.
VInfValue({ value: 1, epochLabel: 'e', grid, refusal: 'r', precision: 'sig3' });
// @ts-expect-error epochLabel is required: a v-infinity belongs to an epoch.
VInfValue({ value: 1, unit: 'km/s', grid, refusal: 'r', precision: 'sig3' });
// @ts-expect-error grid is required: the descriptor of the grid that produced the value.
VInfValue({ value: 1, unit: 'km/s', epochLabel: 'e', refusal: 'r', precision: 'sig3' });
// @ts-expect-error refusal is required: what to print when there is no value.
VInfValue({ value: 1, unit: 'km/s', epochLabel: 'e', grid, precision: 'sig3' });
// @ts-expect-error precision is required: there is no default rounding.
VInfValue({ value: 1, unit: 'km/s', epochLabel: 'e', grid, refusal: 'r' });

// @ts-expect-error the unit is km/s only.
VInfValue({ ...full, unit: 'm/s' });
// @ts-expect-error precision is one of the two ruled rules.
VInfValue({ ...full, precision: 'sig4' });
