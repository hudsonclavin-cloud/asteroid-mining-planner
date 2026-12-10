# W1 MANIFEST (Front E eligibility recon)

COPY-VERSION of the dispatch: S21-NIGHT-RESEARCH-2026-12-10-A. Everything here is LEADS-grade until Nova reviews it.

## Network responses relied on

All requests are to `registry.npmjs.org`, plain User-Agent, no account, no login, spaced at least 1.1 s apart.
Fetched with Node `fetch` by `fetch-registry.mjs` (result file: `registry-fetch.json`) [measured].

| # | URL | UTC time | HTTP | bytes | sha256 |
|---|-----|----------|------|-------|--------|
| 1 | https://registry.npmjs.org/aster-mission-mcp/0.1.0 | 2026-12-10T03:54:07Z | 200 | 2028 | 45fb13dd0894a06ef8c4d886a49147691b434eb242e41447424b4add31a03840 |
| 2 | https://registry.npmjs.org/aster-mission-mcp/-/aster-mission-mcp-0.1.0.tgz | 2026-12-10T03:54:08Z | 200 | 18130578 | 7cb75ca59be9870fe7c62ff310c85d0a6071b3480ed6d8e9acc9c0b9a0c12d2c |

Row 2 is over 1 MB, so the body is stored outside the repo at `C:\Users\hudso\s21-night-store\W1\aster-mission-mcp-0.1.0.tgz`.
Its sha1 `c912f2bf1b02a237d2a350eb6eacf73904ec6f18` equals the registry's `dist.shasum`, and its sha256 equals the one
`npm pack aster-mission-mcp@0.1.0` produced earlier in the run (`7CB75CA5...12D2C`) [measured].

Other network use, by the npm CLI (status and bytes are not exposed by npm, so these are listed for completeness and NOT relied on for any number):

- `npm view aster-mission-mcp versions --json` and `npm view aster-mission-mcp@0.1.0 dist.tarball dist.shasum dist.integrity time` (2 requests; showed one published version, `0.1.0`, created 2026-07-10).
- `npm pack aster-mission-mcp@0.1.0` in `%TEMP%\aster-pack-w1` (1 tarball request).
- `npm install --omit=dev --ignore-scripts` inside the extracted package, to give it its two runtime dependencies (`@modelcontextprotocol/sdk` 1.29.0 and `zod` ^3, 95 packages). Throwaway folder under `%TEMP%`; nothing was installed into the repository except the two `npm ci` runs below.
- `npm ci` at the worktree root (20 packages) and in `mcp/` (94 packages) to run repo code, as Phase 0 item 4 allows. Both outputs are gitignored.

Requests that failed: 0. Retries: 0.

## Local inputs (read-only)

| input | what | bytes / hash |
|-------|------|--------------|
| `docs/tier-sizing-per-body.json` | the tier artifact the app serves; identical (`cmp`) to `tools/slice18-research/tier-sizing-per-body.json` | 10,880,177 bytes (last committed `bd9d6f5`) |
| `tests/fixtures/v2/nea-catalog-slice9.json`, `tests/fixtures/v2/lambert-screen-cache.json`, `src/v2/data/horizons-inner-solar-system-2026-2040.json` | catalog, screen cache metadata, Earth ephemeris | read by the compiled repo code itself |

## Files produced by this workstream (all under `tools/slice20-research/night-1210/w1/`)

See the table at the end of `RECON.md`.
