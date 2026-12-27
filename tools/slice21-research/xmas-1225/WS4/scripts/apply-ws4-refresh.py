#!/usr/bin/env python3
"""python3 apply-ws4-refresh.py <clone> <folder with the new files>

WS4 step 3: put the refresh-job draft into a throwaway clone at the base.
  - copies the new files (tools/build/*.mjs, tests/*.test.mjs, .github/workflows/*.yml) from the folder;
  - edits the four existing Horizons fetchers, each in three places with asserted anchors: the import, the request
    (now through tools/build/horizons-fetch.mjs) and the --only filter.
Nothing is committed; the caller commits through the hook.
"""
import pathlib, shutil, sys

clone = pathlib.Path(sys.argv[1]); source = pathlib.Path(sys.argv[2])
for path in sorted(source.rglob('*')):
    if path.is_file():
        target = clone / path.relative_to(source)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, target)
        print('copied', path.relative_to(source))

IMPORT_ANCHOR = "import { fileURLToPath } from 'node:url';\n"
IMPORT_NEW = IMPORT_ANCHOR + "import { horizonsFetch, wantsOutput } from '../build/horizons-fetch.mjs';\n"
REQUEST_OLD = ("  const response = await fetch(url, {\n"
               "    headers: { 'User-Agent': 'aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)' },\n"
               "  });\n")
REQUEST_NEW = "  const response = await horizonsFetch(url);\n"
FILTER = "  if (!wantsOutput(outputPath)) {\n    return;\n  }\n"
FETCHERS = {
    'tools/slice2-research/fetch-horizons.mjs': "async function fetchDataset(body, stepSize, outputPath) {\n",
    'tools/slice3-research/fetch-horizons.mjs': "  const outputPath = path.join(windowDataDir, `${cadence.label}-${body.name}.json`);\n",
    'tools/slice4-research/fetch-horizons.mjs': "  const outputPath = path.join(windowDataDir, `${cadence.label}-${body.name}.json`);\n",
    'tools/slice6-research/fetch-horizons.mjs': "  const outputPath = path.join(windowDataDir, dataset.output);\n",
}
for relative, anchor in FETCHERS.items():
    file = clone / relative
    text = file.read_text()
    for old, new in ((IMPORT_ANCHOR, IMPORT_NEW), (REQUEST_OLD, REQUEST_NEW), (anchor, anchor + FILTER)):
        assert text.count(old) == 1, f'{relative}: anchor occurs {text.count(old)} times: {old[:60]!r}'
        text = text.replace(old, new)
    assert 'await fetch(' not in text, f'{relative}: a direct fetch call is left'
    file.write_text(text)
    print('edited', relative)
