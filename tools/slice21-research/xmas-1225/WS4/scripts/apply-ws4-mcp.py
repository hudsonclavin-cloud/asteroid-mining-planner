#!/usr/bin/env python3
"""python3 apply-ws4-mcp.py <clone> <folder with the new files>

WS4 step 2: the MCP 0.3.0 prototype on main (s21-mcp-021 was not fetched). Added fields only.
  - copies the new files (mcp/src/tools/supported-window.ts, mcp/test/supported-window.test.ts);
  - src/v2/boundary/lambert-screen-cache.ts: four optional fields on a cache row (type only);
  - mcp/src/tools/catalog-shared.ts: supportedWindow and minC3DateResolution on the summary and at the top level of
    the full record, beside bestWindowEligibility (an existing test pins the exact shape of an L0 body's screening
    object, so nothing is added inside it);
  - mcp/src/tools/porkchop-scan.ts: minC3DateResolution in summary;
  - mcp/package.json and mcp/package-lock.json: version 0.3.0.
Every anchor is asserted. No description, assumption or other existing text is touched.
"""
import pathlib, shutil, sys
clone = pathlib.Path(sys.argv[1]); source = pathlib.Path(sys.argv[2])
for path in sorted(source.rglob('*')):
    if path.is_file():
        target = clone / path.relative_to(source); target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, target); print('copied', path.relative_to(source))

def edit(relative, pairs):
    file = clone / relative; text = file.read_text()
    for old, new, count in pairs:
        assert text.count(old) == count, f'{relative}: {old[:70]!r} occurs {text.count(old)} times, expected {count}'
        text = text.replace(old, new)
    file.write_text(text); print('edited', relative)

edit('src/v2/boundary/lambert-screen-cache.ts', [(
    "  isCoOrbital: boolean;\n  isNearZeroC3Degenerate: boolean;\n}\n",
    "  isCoOrbital: boolean;\n  isNearZeroC3Degenerate: boolean;\n"
    "  /**\n   * S21 R-5: the best window the orbit supports. Absent in a cache generated before the regeneration that\n"
    "   * stores it; null when no cell is supported.\n   */\n"
    "  supportedMinC3?: number | null;\n  supportedMinC3Date?: string | null;\n  supportedMinC3TofDays?: number | null;\n"
    "  /** LOCK-10: whether that window is on the grid's edge; null when there is no supported window. */\n"
    "  supportedMinC3AtGridEdge?: boolean | null;\n}\n", 1)])

edit('mcp/src/tools/catalog-shared.ts', [
    ("import type { BestWindowEligibility } from './best-window.js';\n",
     "import type { BestWindowEligibility } from './best-window.js';\n"
     "import { dateResolutionField, supportedWindowField, type DateResolutionField, type SupportedWindowField } from './supported-window.js';\n", 1),
    ("  bestWindowEligibility: BestWindowEligibility | null;\n}\n",
     "  bestWindowEligibility: BestWindowEligibility | null;\n"
     "  /** 0.3.0 (R-5, LOCK-10): the best supported window of the cache; null for an L0 body. */\n"
     "  supportedWindow: SupportedWindowField | null;\n"
     "  /** 0.3.0 (R-3, LOCK-9): the departure step behind minC3's date and half of it; null for an L0 body. */\n"
     "  minC3DateResolution: DateResolutionField | null;\n}\n", 1),
    ("export type L0BodySummary = Omit<BodySummary, 'screeningStatus' | 'minC3' | 'nearZeroC3' | 'grid'> & {",
     "export type L0BodySummary = Omit<BodySummary, 'screeningStatus' | 'minC3' | 'nearZeroC3' | 'grid' | 'supportedWindow' | 'minC3DateResolution'> & {\n"
     "  supportedWindow: null;\n  minC3DateResolution: null;", 1),
    ("      grid: null,\n      bestWindowEligibility: null\n    };\n",
     "      grid: null,\n      bestWindowEligibility: null,\n      supportedWindow: null,\n      minC3DateResolution: null\n    };\n", 1),
    ("    grid,\n    bestWindowEligibility: windowEligibility\n  };\n",
     "    grid,\n    bestWindowEligibility: windowEligibility,\n    supportedWindow: supportedWindowField(screen),\n"
     "    minC3DateResolution: dateResolutionField(grid.departureStepDays, 'screen-cache-boundary')\n  };\n", 1),
    ("      isCoOrbital: screen.isCoOrbital\n    },\n    bestWindowEligibility: windowEligibility\n  };\n",
     "      isCoOrbital: screen.isCoOrbital\n    },\n    bestWindowEligibility: windowEligibility,\n"
     "    // 0.3.0, beside bestWindowEligibility and null in the same cases: an L0 body, or a body with no screen row.\n"
     "    supportedWindow: screen === null || l0 ? null : supportedWindowField(screen),\n"
     "    minC3DateResolution: screen === null || l0 ? null : dateResolutionField(grid.departureStepDays, 'screen-cache-boundary')\n  };\n", 1),
])

edit('mcp/src/tools/porkchop-scan.ts', [
    ("import { checkEligibility } from '../../../src/v2/porkchop/eligibility.js';\n",
     "import { checkEligibility } from '../../../src/v2/porkchop/eligibility.js';\n"
     "import { dateResolutionField, requestedDepartureStepDays } from './supported-window.js';\n", 1),
    ("        ineligibleIncluded: args.includeIneligible,\n        bestCell: bestEligible\n      },\n",
     "        ineligibleIncluded: args.includeIneligible,\n        bestCell: bestEligible,\n"
     "        // 0.3.0 (R-3, LOCK-9): the departure step of this grid and half of it; null for one departure column.\n"
     "        minC3DateResolution: dateResolutionField(\n"
     "          requestedDepartureStepDays(args.departureStart, args.departureEnd, args.gridDeparture),\n"
     "          'grid-compute'\n        )\n      },\n", 1),
])
edit('mcp/package.json', [('  "version": "0.2.0",\n', '  "version": "0.3.0",\n', 1)])
edit('mcp/package-lock.json', [('  "name": "aster-mission-mcp",\n  "version": "0.2.0",\n', '  "name": "aster-mission-mcp",\n  "version": "0.3.0",\n', 1),
                               ('      "name": "aster-mission-mcp",\n      "version": "0.2.0",\n', '      "name": "aster-mission-mcp",\n      "version": "0.3.0",\n', 1)])
