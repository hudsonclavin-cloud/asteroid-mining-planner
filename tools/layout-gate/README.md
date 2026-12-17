# G1, the real-browser layout gate

`SLICE_20_FOUNDING.md` §9.27 item 2.11: a dispatch that changes UI measures each changed value inside its panel in a real browser. The unit tests run in a fake DOM with no layout, so they cannot see a value that is off screen.

## Run

```
node tools/layout-gate/run.mjs --playwright <playwright package dir> --build <built site dir> --out <dir> [--label <name>]
```

- Playwright lives outside the repo and no `package.json` names it. Install it in a throwaway folder (`npm install playwright` with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`) and pass the package folder, `<folder>/node_modules/playwright`, as `--playwright`.
- It drives the installed Google Chrome, headless. No browser is downloaded.
- `--build` is a built site, the folder that holds `v2/porkchop/index.html`. The script serves it on `127.0.0.1` at `/asteroid-mining-planner/`. Build in a throwaway clone (`npm ci`, `npm run build`, then pass the clone's `docs/`): `vite.config.ts` copies assets into `docs/` whatever `--outDir` says.
- `--out` receives a screenshot per row and `<label>.json`.

## What it measures

At window widths 1150, 1400 and 1900 px, in both mission modes, on the default body, 99942 (a supported cell, one before 2028 and one after 2030) and 2018 LA:

- every text node and element in the Modeled delivered mass card, the ΔV stack and the Return leg panel, against that panel's left and right edges (0.5 px tolerance);
- each of those panels against the sidebar;
- the sidebar's `scrollWidth` against its `clientWidth`.

**Pass:** every text and element is inside its panel, every panel is inside the sidebar, the sidebar has no sideways overflow, no page error is thrown, each of the three panels held a grid value in at least one row, and both controls pass. The exit code is 0 on a pass, 1 on a layout failure and 2 when the run could not measure.

A panel may show 0 grid values in a row and still pass: an L0 body's card and an ineligible cell's Return leg panel have no value grid. Its other text is still measured.

## The catalog list (§9.29 N2)

At the same three widths it opens `v2/solar-system/` in three states: the default list, the Atira filter, and a search for "1998 DK". Each state scrolls the list through its range and measures every row it renders. A row passes when its name element (the first span of the row's first line) is wider than 0, inside its row, shown whole or at least 96 px wide, and the row's content fits the row's height. The table prints the narrowest name and the `1998 DK36` name width. A catalog row must pass, and `origin/main` at `f490d34` must fail it.

## Control

The same measuring function runs on the Compare and About pages (each table cell, paragraph, list item and heading, and the document's own width). They have no known overflow. A control that fails means the measurement is wrong, not the layout.

## Known-fail check

Run it once against a build that is known to overflow, to see that it can fail. `origin/main` at `ef4e5c5` is one:

```
git archive ef4e5c5 docs | tar -x -C <dir>
node tools/layout-gate/run.mjs --playwright <...> --build <dir>/docs --out <dir>/shots --label known-fail
```

Expected: exit 1, with the card and sidebar rows of the default body and 99942 failing and both controls passing.
