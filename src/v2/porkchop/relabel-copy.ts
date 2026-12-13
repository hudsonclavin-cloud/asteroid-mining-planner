// The relabels of SLICE_20_FOUNDING.md \u00A79.24 item 2 (RL-1 to RL-6), approved by Hudson
// 2026-12-10 and built in E2. UI code imports these; it never retypes them. Non-ASCII is
// written as \u escapes: \u0394 Delta.

/** RL-1: the planner card's heading. */
export const RL1_CARD_HEADING = 'Modeled delivered mass';

/** RL-2: the planner card's green launch-geometry badge. */
export const RL2_GREEN_GEOMETRY_BADGE = 'Within site geometry limits';

/** RL-3: Compare's mass column header. */
export const RL3_COMPARE_MASS_HEADER = 'Reference mass at fixed \u0394V';

/** RL-4: the planner's demo control. */
export const RL4_DEMO_SCENARIO = 'Open demo scenario';

/**
 * RL-5: the orbit-class filter's names for the four codes the ruling names. Any other class
 * code is shown as it is. The codes themselves do not change.
 */
export const RL5_ORBIT_CLASS_NAMES: Readonly<Record<string, string>> = {
  AMO: 'Amor',
  APO: 'Apollo',
  ATE: 'Aten',
  IEO: 'Atira',
};

/** RL-5: the control an empty catalog result offers. */
export const RL5_CLEAR_FILTERS = 'Clear filters';

/** RL-6: {max} and {all} are read from the committed validation artifact by the caller. */
export function rl6ValidationScope(max: string, all: string): string {
  return `${max}% maximum error on selected held-out interpolation segments (${all}% across the full held-out set)`;
}
