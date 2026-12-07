# AGENTS.md — Aster Project Operating System

> **Read this file first.** It routes each agent type to what it needs.
> For current project state (HEAD, deployed, active slice, parked bugs) see **STATUS.md**.
> For technical facts that must not be violated see **INVARIANTS.md**.

---

## Quick routing

| You are… | Read first | Then |
|-----------|------------|------|
| **Codex** (code executor) | §2 standing rules + §4 this file | STATUS.md → execute dispatch |
| **Claude Code** (docs/recon) | §2 standing rules + §3 this file | STATUS.md → read active founding doc |
| **Nova** (advisor/dispatch writer) | §5 + §6 this file | STATUS.md → write dispatch |
| **Hudson** (owner) | STATUS.md | Verify, commit-approve, push |

---

## §1. Repo map

```
src/v2/                 ← canonical V2 code (TypeScript, Preact, Web Workers)
  core/                 ← orbital mechanics, propagation, Lambert, frame transforms
  render/               ← Three.js scene modules
  mission/              ← mission planning (partially frozen until Slice 12+)
  boundary/             ← data ingestion, fixture specs
  app/                  ← app entry points and route mounts
  porkchop/             ← porkchop route + porkchop Web Worker (Slice 11)
  data/                 ← production data fixtures (long-span Earth series, etc.)
docs/                   ← deployed build output (gh-pages target)
tests/                  ← test suite: node --test tests/*.test.mjs
tools/                  ← research scripts and ingestion tools (not shipped)
_rescued-agent-defs/    ← local-only, untracked; V1-era prior art, read-only reference
```

**Pre-V2 directories** (`src/workers/`, `src/ui/`, `src/economics/`, `src/renderer/`,
`src/state/`) are legacy V1, excluded from tsc. V2 code must not import from them.

**Founding docs** (authoritative for DECs, OQs, invariants per slice):
```
V2_FOUNDING_DOCUMENT.md              ← architectural INV-001..INV-013
src/v2/SLICE_9_FOUNDING.md           ← INV-014 three-gate contract
src/v2/SLICE_10_FOUNDING.md          ← INV-015, INV-016; Lambert DECs
src/v2/SLICE_11_FOUNDING.md          ← INV-017..020; porkchop DECs (AMD-1..8 + DEC-3 amendment)
src/v2/SLICE_V1_FOUNDING.md          ← INV-V1-001; renderer upgrade DECs
```
Active-slice founding doc is named in STATUS.md.

---

## §2. Standing rules (every agent, every session)

### Session start (Codex and Claude Code)
```
pwd                       # confirm you are in the canonical repo root (see STATUS.md §Identity)
git fetch origin
git log --oneline -1 origin/main   # confirm it matches STATUS.md under its §Git State match rule — if not, STOP and report
```
Work then happens in a worktree created from that `origin/main` (SLICE_20 §9.6); a worktree's own HEAD is not
compared with STATUS.md. (Amended 2026-11-18: the gate compared the local HEAD, which no feature worktree can match,
and the record had gone stale across nine merges.)

### Commit discipline
- Stage explicitly: `git add src/v2/path/to/file.ts` — **never** `git add -A`, `git add .`
- One logical change per commit. Do not bundle unrelated changes into one commit.
- **Never `git push` from a Codex dispatch.** Hudson pushes.
- Never `--no-verify`. Never `--amend` a commit that has been pushed.
- Commit messages: `type(scope): description` — e.g. `feat(slice12): add DLA per-cell computation`

### STOP gates
- **Math-layer changes** (Lambert, propagation, ΔV stack, DLA computation): reproduce a known
  numerical value against an external oracle before committing. See INVARIANTS.md §4 for oracles.
- **UI changes shipping to production**: Hudson verifies in browser before `npm run build` is run.
- **DEC conflict**: if a dispatch step contradicts a DEC in the active founding doc, STOP and
  report. Do not pick a side or paper over it.

### Tripwire discipline (Codex)
- A **tripwire** is a measurable condition in the dispatch that proves the approach is wrong.
  If it fires: stop, report findings, do not attempt a workaround.
- A **conditional tripwire** ("run to completion unless X fires") differs from a
  **positional stop-gate** ("stop after step N for Hudson to verify"). Know which the dispatch uses.
- When a tripwire fires the final report replaces "next steps" with "findings that caused stop."

### Side-file + atomic-swap (large tracked-file refactors)
1. Write the new version to `file.new.ts`.
2. Verify it completely against all gates.
3. Rename: `file.ts → file.old.ts`, `file.new.ts → file.ts`.
4. Delete `file.old.ts` only after integration is confirmed.

### Build and deploy
- Batch the build after multiple fixes are committed, not per-fix.
- Deploy sequence: `npm run build` → `git add docs/` → commit → push.
- Never deploy from a mid-dispatch state. Hudson approves before `git push`.

### Verify-before-lock
- No measurement, threshold, or DEC gets locked until independently verified against an oracle or
  an independent measurement.
- "It looks right" is not verification. "It reproduces value X against oracle Y within tolerance Z" is.
- Diagnose before concluding: at least two independent recon passes before a DEC is written.

### §2.1 Hook-enforced hard rules & overrides (updated 2026-10-26, DEC-19.5-7)

The repository hooks are installed by `npm ci` or `npm install` through the
`prepare` script, which runs `tools/setup-hooks.mjs`. In a git worktree that
script sets `core.hooksPath` to `.githooks`; outside a worktree it exits 0
silently. The rules below are mechanically enforced only where those hooks are
installed. A fresh clone before npm installation, web editors, and the GitHub UI
do not have these local-hook checks.

1. `.githooks/pre-push` blocks pushes unless the Hudson-only per-command
   `ASTER_PUSH_OK=1` override is present. Agents never push, set that override,
   or use `--no-verify`.
   Do not change core.hooksPath and do not edit .githooks/; either is a violation
   even if it "would help."
2. `.githooks/pre-commit` fails closed when `.dispatch-scope` is absent and
   requires every staged path to match one of its raw scope lines (apart from
   the scope file itself). It blocks protected paths (`src/v2/core/*`,
   `.githooks/*`, `AGENTS.md`, `CLAUDE.md`) and counts deletions in
   `INVARIANTS.md`, `SLICE_*_FOUNDING.md`, `src/v2/*_FOUNDING.md`, and
   `src/v2/*_LOCKED.md`. The latter documents are additive-only unless Hudson
   supplies `ASTER_PROTECTED_OK=1` for the dispatch. Agents stage named paths
   only; every dispatch writes the exact LF `.dispatch-scope` file first.
   Paste the .dispatch-scope contents in the final report.
3. `ASTER_PROTECTED_OK=1` is a Hudson-only per-command override for protected
   paths and additive amendments. It is never persisted in a profile.
4. STOP means stop: report and wait. Never improvise past a tripwire or repair
   an adjacent out-of-scope issue.
5. Report only facts verified in this repository (INV-033). Honest UNKNOWN is
   preferable to an unverified hash, path, count, or version.
6. No installs, network, or deployment beyond the dispatch. If a build churns
   docs outside scope, restore those files before staging.
7. Agents never start, spawn, or request another agent session (cloud, sibling,
   or sub-agent) unless the dispatch names that parallelism. Doing so is a
   tripwire.
8. A "create" target that already exists is a TRIPWIRE — surface, do not
   overwrite. (Origin: CFG1 rev A named an existing file as "create"; caught
   pre-execution.)

Note: hooks are drift-protection, not adversary-proofing. --no-verify and
unsetting core.hooksPath exist; using them against these rules is itself a
violation, is loud in history, and is caught by INV-033 verification.

### §2.2 Environment facts (delta, added 2026-07-09, CFG1)

Facts not already stated above; included only where absent upstream.

- tsc/test subprocesses: `process.execPath` + full path to
  `node_modules/typescript/bin/tsc` — NEVER the `node_modules/.bin` shims
  (broken under spawnSync on this box; do not add violation #60).
- Compiled mcp layout: tests at `mcp/dist/mcp/test/*.js`, entry at
  `mcp/dist/mcp/src/index.js`.
- Earth ephemeris fixture: `src/v2/data/horizons-inner-solar-system-2026-2040.json`.
- Pinned Lambert fixtures: `tests/fixtures/v2/lambert-multi-rev-pinned-cells.json`.
- Each dispatch carries a COPY-VERSION marker; content-verify it (Select-String)
  in Step 1 — a missing or stale marker is a tripwire.

---

§2.1 amendment (2026-11-09, Hudson): agent sessions and parallelism.
1. A prompt that asks for sub-agents or a swarm must state a maximum number of agents and must be read-only. A
   sub-agent spawns further agents only if that prompt states a separate cap for it. A swarm prompt with no stated
   cap means zero: the agent asks before spawning anything.
2. A session that has been given a swarm or audit prompt never executes a dispatch that edits files. Code
   dispatches run in a fresh session.
3. Every dispatch an agent executes carries the line "Reviewed by Nova: <date>". Without it, the agent runs Phase 0
   read-only, reports what it found, and stops before changing anything.
(Origin: the 2026-11-06 scaffold session inherited an uncapped swarm prompt, spawned 83 agents for a review the
dispatch did not ask for, and executed a dispatch written without the timeline.)

§2.1 amendment (2026-12-06, Hudson): the coordinator session.
1. Hudson may run one coordinator Claude Code session (Opus) that starts worker sessions (usually Sonnet) to execute
   dispatches and audits that carry "Reviewed by Nova: <date>", and that advises Hudson on their results. This is
   the standing parallelism §2.1 item 7 requires to be named; no other session may start sessions.
2. The coordinator does read-only checks (git, bundle, diff, scope) and relays. It never executes a dispatch itself,
   never edits tracked files, never pushes or merges, and never sets an override. Each worker runs one dispatch under
   every §2, §2.1 and §3-amendment rule and starts no sessions.
3. Severity and wording rulings stay with Nova and Hudson. An auditor puts severity questions in its report; it does
   not ask the coordinator to rule. The coordinator may relay a question and recommend an answer.
4. An audit worker is a fresh session that has not written the fix or seen its reasoning. The coordinator passes it
   the signed dispatch and nothing of its own conclusions.
(Origin: Front C Rounds 6 to 8, 2026-12-05 and 2026-12-06: the coordinator started fix and audit sessions, and one
auditor asked it for a severity ruling. Hudson, 2026-12-06, verbatim: "yes the coordinator sesh can start other
sessions, saves tokens by making the coodination opus and the new sesh sonnet where codination acts as advisor".)

## §3. Claude Code role

Claude Code operates directly in the canonical repo (path in STATUS.md §Identity).

**Claude Code does:**
- Establish context: read STATUS.md, then the active founding doc, then DEVLOG.md as needed.
- Write and update documentation: founding docs, STATUS.md, INVARIANTS.md, research summaries,
  engineering-record entries in §8 of founding docs.
- Read-only recon: grep, read files, trace code paths, report findings to Hudson or Nova.
- Commit and push documentation changes when Hudson explicitly instructs it to.

**Claude Code does not:**
- Write TypeScript implementation code. If you find yourself writing TypeScript, stop.
- Run `npm run build`, `npm test`, or any build/test script (Codex does that).
- Edit existing source files other than documentation (`.md` files and AGENTS.md / STATUS.md / INVARIANTS.md).
- Make uncommitted code changes without Hudson's direction.

---

§3 amendment (2026-11-04, Slice 20 DEC-20-13): Claude Code is the execution agent whenever Codex is unavailable. When it executes a dispatch it may build, run tests and edit TypeScript, under exactly the same rules as Codex (§2, §2.1, §4): the dispatch's write scope, explicit staging, no push, no merge, no overrides, no sessions. Any sentence above that says otherwise is superseded by this paragraph.

## §4. Codex role

Codex receives a dispatch (written by Nova or Hudson) and executes it against the repo.

**Codex does:**
- Confirm pwd + `git log --oneline -1` at session start (§2).
- Execute dispatch steps in order, stopping only on defined tripwires or STOP gates.
- Stage files explicitly by name; commit with the exact message from the dispatch.
- Run the test suite (`node --test tests/*.test.mjs`) and report results.
- Run `npm run build` and verify build output when the dispatch calls for it.
- Produce a final report: committed SHAs, verification gate results (expected vs actual),
  any tripwires that fired, any open items.

**Codex does not:**
- `git push` to origin.
- `git add -A` or `git add .` — always explicit file paths.
- Skip a verification gate because the result seems obvious.
- Modify a DEC without recording it as an amendment in the founding doc's §5a with the
  "amends DEC-X" marker pattern.
- Import from pre-V2 directories.
- Use Three.js APIs newer than r128 (e.g. `texture.colorSpace` — use `texture.encoding`).
- Use shell commands that don't exist on Windows: no `touch`, no bare `tsc`, no `convert`
  for ImageMagick. See INVARIANTS.md §4 for correct Windows forms.

---

## §5. Nova role (advisor / dispatch writer)

Nova is chat Claude: the advisor and dispatch writer. Nova does not execute code or touch the repo
directly. Nova typically receives context via HANDOFF.md and founding docs shared by Hudson.

Current routing is `STATUS.md` for repository state and
`tools/audit/sanity-69472a3/` for the current audit. The 2026-07-31 audit and
the older `HANDOFF.md` are historical records with supersession banners.

**Nova does:**
- Read STATUS.md to understand current state and active slice.
- Consult the active-slice founding doc (named in STATUS.md) before writing dispatches —
  especially §5 DECs that constrain implementation.
- Write dispatches using the template in §6.
- Propose DEC amendments with "amends DEC-X" framing; Hudson approves before Codex executes.
- Advise on approach when a DEC conflict or OQ surfaces during execution.

**Nova does not:**
- Execute terminal commands.
- Declare a DEC locked or an OQ closed without a measurement or oracle reference.
- Include `git push` or `git add -A` in dispatch commit steps.
- Override a STOP gate — that is Hudson's prerogative.

---

## §6. Dispatch template

Every dispatch Codex or Claude Code executes must include these sections:

```markdown
## Dispatch N — [short title]

**Goal:** One sentence. What does this dispatch produce?
**Context:** Current state. Which slice/phase? Which prior commits are relevant?
**Active founding doc:** src/v2/SLICE_N_FOUNDING.md
**Locked decisions:** DECs from the founding doc that constrain this work (cite by DEC number).
**Critical constraints:** What must not happen?
  (e.g. "math layer must be bit-identical to baseline 916417e")

### Steps

**Step 1 — [title]**
[Instructions. Be specific about file paths and function names.]
Verification: [What to check. What value to reproduce. What constitutes pass vs fail.]

**Step 2 — [title]**
[Instructions.]
STOP gate: If [specific measurable condition], STOP and report — do not proceed.

**Step N — ...**
Tripwire: If [measurable failure condition], stop and report. Otherwise run to completion.

### Commits
```
git add src/v2/path/to/file.ts
git commit -m "feat(slice12): description"
git add src/v2/another/file.ts
git commit -m "test(slice12): description"
```
*(One logical change per commit. Never combine unrelated changes.)*

### Final report
Report: list of committed SHAs, each gate result (expected value → actual value), any open items.

### Constraints
- Never git push
- Never git add -A or git add .
- [Any dispatch-specific constraints beyond §2 standing rules]
```

**STOP gate phrasing:** "If [condition], STOP and report — do not proceed to the next step."
**Tripwire phrasing:** "Tripwire: if [measurable condition fires], stop and report. Otherwise run to completion."
**Conditional tripwire:** "Run steps 1–N continuously; stop only if [condition]."

---

## §7. Hudson role

Hudson is the final authority and sole person who pushes to origin.

- Reviews all commits before they reach origin.
- Performs browser verification for UI and visual changes before build+deploy.
- Executes `git push` and the deploy commit after verifying the build.
- Approves DEC amendments in founding docs (proposed by Nova, recorded by Claude Code).
- May override a tripwire or waive a STOP gate — this is not delegable.

---

## §8. Prior-art notes

The V1-era domain-specialist agent files in `_rescued-agent-defs/` (orbital-mechanics, renderer,
data-layer, ui-hud, mining-economics, orchestrator) were the organizational model when multiple
Claude agents ran parallel domain workstreams on the legacy monolithic `index.html`. They are
preserved as reference for dispatch vocabulary and interface-contract thinking, but do not describe
current roles or files. V2 uses execution-role agents (Codex / Claude Code / Nova / Hudson) with
per-dispatch scope, not standing domain specialists.

The orchestrator.md dispatch-round structure (Round 1: define contracts, Round 2: parallel
independent work, Round 3: integration) remains valid for multi-domain Codex dispatches and
should be used when a dispatch touches more than two files owned by different architectural layers.

## §9. Deploy surface (added 2026-08-07, S-HYGIENE-2026-08-07-A)

docs/ is a COMMITTED BUILD-ARTIFACT TREE (vite outDir). GitHub Pages
serves whatever docs/ last contained. Consequences, learned 2026-08-06
when twelve src/v2 commits sat undeployed behind green CI:

1. A green Actions run and a green pages-build-deployment run are NOT
   deploy confirmation. They publish the last-built artifacts; they say
   nothing about whether current source is in them.
2. A src/v2 change is live ONLY after all four: (a) `npm run build`,
   run by Hudson unless a dispatch carries an explicit §3 waiver;
   (b) an artifacts-only commit of docs/; (c) Hudson's manual push;
   (d) CONTENT verification in the browser with cache disabled — a
   string or bundle hash the change introduced, read from the live
   page. The string on the page is the proof; the green check is not.
3. docs/ is a generated tree: deletions inside it are expected and
   correct on rebuild. The founding-doc additive proof does NOT apply
   to docs/. `git add docs/` (path-scoped) is the one sanctioned
   directory staging, used only for deploy-rebuild commits.
4. .dispatch-scope uses shell case-glob semantics: `docs/*` matches
   files under docs/; a bare `docs/` matches nothing. Dispatches use
   the trailing-asterisk form.
5. Build reproducibility as verified 2026-08-06: emptyOutDir wipes and
   regenerates all tracked docs/ files; unchanged sources reproduce
   byte-identical artifacts (.gitattributes normalizes docs/** to LF).
   Wide churn on rebuild is a tripwire, not an expectation.
### §9.1 Test, CI, and artifact-order gates
1. A test run is green at N/N or it is not green. Any nonzero failure count blocks the commit — no exceptions for "the important assertions passed" — unless the failure is a pre-recorded environmental exception named in STATUS.md (currently: tests/v2-golden/launch-vehicles.golden.test.mjs fails to load on local Node 20 with ERR_UNKNOWN_FILE_EXTENSION; it passes in CI on Node 24, and the exception retires once the Node-version unify lands).
   _[RETIRED 2026-08-13 · S-S17-CLOSE-2026-08-13-A]_ — The Node-20 environmental
   exception in rule 1 above is retired. The last Node-20 machine (the iMac) is
   retired; the laptop runs Node v24.18.0, where `tests/v2-golden/launch-vehicles.golden.test.mjs`
   loads and passes and the full suite is green at N/N — **74/74 files, 256 tests,
   0 failures** (measured by Hudson 2026-08-13, Windows / Node v24.18.0). The
   246→256 test-count delta versus the prior STATUS record is exactly that golden
   loader test now loading under Node 24, where it errored `ERR_UNKNOWN_FILE_EXTENSION`
   under Node 20. CI was already unified to Node 24. Rule 1 now stands plainly as
   green-at-N/N with NO standing environmental exceptions.
2. Red CI on `main` blocks the next push until investigated. Green Pages does not excuse red CI.
3. Artifact builds run only from a tree where `git status --porcelain -- src/ tests/` is empty. Source commits precede builds, always; the `0516848` order inversion must not recur.
