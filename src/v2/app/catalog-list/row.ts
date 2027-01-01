import { h, type VNode } from 'preact';
import { formatCachedC3GridDetails } from '../../boundary/c3-grid.js';
import { C3Value, type GridDescriptor } from '../design/components/C3Value.js';
import { NearZeroC3Badge } from '../design/components/NearZeroC3Badge.js';
import { StatusBadge } from '../design/components/StatusBadge.js';
import {
  isNearZeroC3Degenerate,
  nearZeroC3HiddenNotice,
} from '../../porkchop/near-zero-c3.js';
import { isBestWindowNotCertified } from '../../porkchop/best-window-support.js';
import { EL6_NOT_CERTIFIED_CHIP } from '../../porkchop/eligibility-copy.js';
import { fullTierDisclosure, legendLineFor } from '../../porkchop/tier-disclosure.js';
import { requestFocus, selectBody, selectedBodySignal } from '../ui-store/index.js';
import { CATALOG_LIST_ROW_HEIGHT_PX, type CatalogListRowData } from './types.js';
import { displayBodyLabel } from '../../boundary/display-body-label.js';

export interface CatalogRowRenderOptions {
  readonly onOpenPorkchop?: ((bodyId: string) => void) | undefined;
  readonly porkchopDisabled?: boolean | undefined;
  /** Why the button is disabled; 'Porkchop busy' when the caller does not say. */
  readonly porkchopDisabledTitle?: string | undefined;
  readonly hideNearZeroC3?: boolean | undefined;
  readonly nearZeroC3HiddenCount?: number | undefined;
}

/**
 * S18 Item 3: an L0 body does not exist (verified impact / disintegration) or
 * cannot be propagated, so a LOW C3 / HIGH C3 badge would grade a transfer
 * that cannot happen. Only the two QUALITY statuses are suppressed; 'prop
 * fail' and 'unconv.' are not quality claims and stay. Outside L0, only a LOW C3
 * badge on a window the eligibility check refuses is suppressed (S21-R2).
 */
function isSuppressedQualityBadge(data: CatalogListRowData, notCertified: boolean): boolean {
  if (notCertified && data.screen.status === 'low_departure_c3') {
    return true;
  }
  return (
    data.tier.tier === 'L0' &&
    (data.screen.status === 'low_departure_c3' || data.screen.status === 'high_departure_c3')
  );
}

/** Visible context for an L0 row's numeric C3 (S18 Item 3). */
export const L0_C3_CONTEXT = 'computed from the last known orbit';
const C3_FAMILY_CONTEXT = 'single-revolution (M=0)';
/** The narrowest a body name may render before its chips wrap instead (N2). */
export const NAME_MIN_WIDTH = '8ch';
const L0_C3_TITLE =
  'Computed from the last known orbit. This object is tier L0, so the value is not a screening-quality signal.';

export function renderRow(
  data: CatalogListRowData,
  topPx: number,
  options: CatalogRowRenderOptions = {},
): VNode {
  const isSelected = selectedBodySignal.value === data.bodyId;
  const showPorkchopAffordance = typeof options.onOpenPorkchop === 'function';
  const affordanceDisabled = options.porkchopDisabled === true;
  const c3GridDetails = formatCachedC3GridDetails(data.screeningGrid);
  const c3GridDescriptor: GridDescriptor = {
    spanStartUtc: data.screeningGrid.departureSpan.startUtc,
    spanEndUtc: data.screeningGrid.departureSpan.endUtc,
    nDep: null,
    nTof: null,
    departureStepLabel: `${data.screeningGrid.departureStepDays} d`,
    tofStepLabel: `${data.screeningGrid.tofStepDays} d`,
  };
  const nearZeroC3Flagged =
    data.screen.isNearZeroC3Degenerate ?? isNearZeroC3Degenerate(data.screen.minC3);
  const hideNearZeroC3 = options.hideNearZeroC3 === true && nearZeroC3Flagged;
  const hiddenNotice = nearZeroC3HiddenNotice(options.nearZeroC3HiddenCount ?? 1);
  const notCertified = isBestWindowNotCertified(data.tier, data.screen);
  const tierDisclosure = fullTierDisclosure(data.tier) ?? legendLineFor(data.tier.tier);
  // S18 Item 3: keep the number (a real two-body result) but read it as context,
  // not as a grade. A null C3 already renders '—' and needs no context.
  const deEmphasizeC3 = data.tier.tier === 'L0' && data.screen.minC3 !== null;
  const activateRow = () => {
    selectBody(data.bodyId);
    if (data.tier.subReason === 'cannot-propagate-hyperbolic-orbit') {
      return;
    }
    requestFocus();
  };

  return h(
    'div',
    {
      key: data.bodyId,
      style: {
        position: 'absolute',
        top: `${topPx}px`,
        left: 0,
        right: 0,
        height: `${CATALOG_LIST_ROW_HEIGHT_PX}px`,
        width: '100%',
        boxSizing: 'border-box',
      },
    },
    h(
      'button',
      {
      type: 'button',
      tabIndex: 0,
        class: `catalog-list-row${isSelected ? ' catalog-list-row--selected' : ''}`,
        style: {
          position: 'absolute',
          inset: 0,
          padding: showPorkchopAffordance ? '8px 56px 8px 12px' : '8px 12px',
          cursor: 'pointer',
          border: 'none',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          background: isSelected ? 'rgba(80,120,200,0.25)' : 'transparent',
          color: '#ddd',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '13px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          boxSizing: 'border-box',
          textAlign: 'left',
          width: '100%',
        },
        onClick: activateRow,
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            (event.currentTarget as HTMLButtonElement).click();
          }
        },
      },
      h(
        'div',
        {
          // N2 (SS9.29): the name is never squeezed. The chips share the line only where they fit
          // beside the whole name; otherwise they wrap to the next line.
          style: {
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '2px 8px',
          },
        },
        h(
          'span',
          {
            style: {
              fontWeight: 600,
              color: '#fff',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              // Grow, never shrink, and never below a readable width; a name wider than the row
              // still ellipsizes at the row's edge.
              flex: '1 0 auto',
              minWidth: NAME_MIN_WIDTH,
              maxWidth: '100%',
            },
          },
          displayBodyLabel(data.name, data.designation),
        ),
        h(
          'span',
          {
            style: {
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '2px 8px',
              marginLeft: 'auto',
              minWidth: 0,
              maxWidth: '100%',
            },
          },
          isSuppressedQualityBadge(data, notCertified)
            ? null
            : StatusBadge({ status: data.screen.status }),
          NearZeroC3Badge({ flagged: nearZeroC3Flagged && !hideNearZeroC3 }),
          nearZeroC3Flagged
            ? h(
                'span',
                {
                  title: 'Close approach — see the near-zero C3 caveat before treating this as a planning number.',
                  style: 'font-size:10px;color:#fbbf24;white-space:nowrap;flex-shrink:0;',
                },
                'close approach — see caveat',
              )
            : null,
          StatusBadge({
            status: data.tier.tier,
            label: data.tier.tier,
            // S18 Item 5: the FULL disclosure sentence (values from the committed
            // artifact), never the slug; the legend line if a value is missing.
            title: tierDisclosure,
          }),
        ),
      ),
      deEmphasizeC3
        ? h(
            'div',
            {
              style: {
                display: 'flex',
                justifyContent: 'space-between',
                gap: '8px',
                marginTop: '4px',
                color: '#aaa',
                fontSize: '11px',
              },
            },
            h('span', { style: { flexShrink: 0 } }, `${data.orbitClass}${data.screen.isCoOrbital ? ' · co-orbital' : ''}`),
            // Ellipsis-protected so a narrow sidebar never wraps the fixed-height
            // row; the tooltip carries the full sentence.
            h(
              'span',
              {
                style: {
                  opacity: 0.55,
                  fontStyle: 'italic',
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  textAlign: 'right',
                },
                title: `${L0_C3_TITLE} ${c3GridDetails}`,
              },
              hideNearZeroC3
                ? hiddenNotice
                : h(
                    'span',
                    { title: c3GridDetails },
                    `${C3Value({ value: data.screen.minC3, unit: 'km²/s²', grid: c3GridDescriptor, refusal: '—', prefix: 'C3' })} · ${L0_C3_CONTEXT}`,
                    ` · ${C3_FAMILY_CONTEXT}`,
                  ),
            ),
          )
        : h(
            'div',
            {
              style: {
                display: 'flex',
                justifyContent: 'space-between',
                // The class tag and the C3 text are sibling spans with no text between them; with
                // space-between alone they sit flush when the C3 text fills the row ("APOC3").
                // Same gap the L0 branch above already uses.
                gap: '8px',
                marginTop: '4px',
                color: '#aaa',
                fontSize: '11px',
                // The flag can take a third line in the 320px sidebar; the row's height is fixed.
                ...(notCertified ? { lineHeight: 1.1, marginTop: '2px' } : {}),
              },
            },
            h('span', null, `${data.orbitClass}${data.screen.isCoOrbital ? ' · co-orbital' : ''}`),
            h(
              'span',
              { title: c3GridDetails },
              hideNearZeroC3
                ? hiddenNotice
                : [
                    C3Value({ value: data.screen.minC3, unit: 'km²/s²', grid: c3GridDescriptor, refusal: '—', prefix: 'C3' }),
                    ` · ${C3_FAMILY_CONTEXT}`,
                  ],
              // S21-R2: the flag beside a refused window's C3; the reason is on hover. It never
              // breaks between its two words.
              notCertified
                ? h(
                    'span',
                    { style: { whiteSpace: 'nowrap', marginLeft: '6px' } },
                    StatusBadge({ status: 'not_certified', label: EL6_NOT_CERTIFIED_CHIP, title: tierDisclosure, compact: true }),
                  )
                : null,
            ),
          ),
    ),
    showPorkchopAffordance
      ? h(
          'button',
          {
            type: 'button',
            disabled: affordanceDisabled,
            title: affordanceDisabled ? (options.porkchopDisabledTitle ?? 'Porkchop busy') : 'Open porkchop view',
            'aria-label': 'Open porkchop view',
            style: {
              position: 'absolute',
              top: '50%',
              right: '12px',
              transform: 'translateY(-50%)',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.16)',
              background: affordanceDisabled ? 'rgba(255,255,255,0.04)' : 'rgba(90,130,220,0.22)',
              color: affordanceDisabled ? '#667085' : '#dbe7ff',
              cursor: affordanceDisabled ? 'not-allowed' : 'pointer',
              fontSize: '11px',
              fontWeight: 700,
              lineHeight: 1,
              pointerEvents: 'auto',
            },
            onClick: (event: MouseEvent) => {
              event.stopPropagation();
              event.preventDefault();
              if (affordanceDisabled) {
                return;
              }
              options.onOpenPorkchop?.(data.bodyId);
            },
          },
          'PC',
        )
      : null,
  );
}
