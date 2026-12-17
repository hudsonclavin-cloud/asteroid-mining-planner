---
PROVENANCE: Perplexity (Research mode), prompt P4 of tools/slice21-research/literature/S21_PERPLEXITY_PROMPTS_2026-12-16.md, fired by Hudson 2026-12-16, pasted into the Nova session and saved verbatim below.
STATUS: LEADS, not facts. See S21_RESEARCH_SYNTHESIS_2026-12-16.md for Nova's checks.
---

Short answers: JPL's fair-use policy allows a scheduled job as long as it is serial, backs off, and sends an identifying User-Agent. A scheduled workflow is best-effort, so you need a safety margin before 2027-03-31. Open the PR with GITHUB_TOKEN and narrow permissions. I could not retrieve primary sources for three things: Pages compression behavior, whether runners can reach ssd.jpl.nasa.gov, and the provenance practices in question 5. I label those below.

1. Reachability and schedule reliability
Reaching JPL. I found no GitHub or JPL statement either way, and the Horizons docs list no source-IP restrictions. The endpoint is plain HTTPS GET at https://ssd.jpl.nasa.gov/api/horizons.api. Test it with one manual workflow_dispatch run.

Delays and dropped runs. GitHub's docs say schedule can be delayed under high load, especially at the start of the hour, and that some queued jobs may be dropped. I saw these quoted by secondary sites, not on the docs page itself. A third-party measurement found only 64% of 15-minute slots ran over 7 days, with a median start delay of 7.4 minutes. That is an estimate, not an official figure.

Auto-disable. In a public repo, scheduled workflows are disabled after 60 days with no repository activity. This produces no failed run and no notification.

2. JPL automated-use policy
JPL's SSD API fair-use policy says:

Automated processes must not make unnecessarily frequent, repetitive or redundant requests.

Submit only one request at a time.

Handle errors and rate limits by backing off, not by retrying repeatedly.

Send a valid, application-specific User-Agent with product name, version and contact information.

JPL may rate-limit, throttle or block access that violates the policy.

JPL publishes no numeric rate limit. The Horizons API documents HTTP 503 for temporary overload, and the contact address is contact-ssd@jpl.nasa.gov. A TLIST can hold up to 10,000 discrete times, though URL length may cap it lower. The file-based POST API avoids the URL limit.

3. Opening a PR with least privilege
Use the GITHUB_TOKEN with permissions: contents: write and pull-requests: write. Enable "Allow GitHub Actions to create and approve pull requests" in the repo's Actions settings. Push to a new branch, never to main, and protect main with a branch-protection rule. peter-evans/create-pull-request is the common action for this and requires that same setting. It is a third-party action.

PRs opened by GITHUB_TOKEN do trigger pull_request runs, but they wait in an approval-required state until someone with write access clicks "Approve workflows to run". A GitHub App token or PAT avoids the approval step but needs broader credentials.

4. GitHub Pages: compression and limits
Compression. I found no official statement. Community threads report that Pages gzips responses on the fly and does not serve pre-compressed .br or .gz files. Do not pre-gzip your JSON. Brotli is not confirmed.

Site limits (official). Published sites may be no larger than 1 GB. The source repo has a recommended limit of 1 GB. Deployments time out after 10 minutes. There is a soft bandwidth limit of 100 GB per month and a soft limit of 10 builds per hour, which does not apply to custom Actions workflows.

Per-file limit. The docs I retrieved give no Pages-specific per-file limit. The general repo limits (a 50 MB warning and a 100 MB block) appeared only in secondary sources.

Chunking. Publish a small manifest.json that lists each chunk's date range, path and SHA-256. Split the data into static files by body and period, for example data/moon/2027-03.json. Each page fetches the manifest and then only the chunks overlapping its date range. This design is my own recommendation, not from a source.

5. Provenance and CI testing
My searches returned no primary sources on this, so what follows is a design recommendation, not sourced practice. For each retrieval, store the raw response beside a sidecar record. The record holds the full request URL, the retrieval time in UTC, the SHA-256 of the raw bytes, and the Horizons API version. Horizons responses include their own version in the response header. Add the generator's git commit SHA to each output file. CI then does three checks:

Recompute each raw file's SHA-256 and compare it to the sidecar record.

Rerun the generator on the stored raw files and require byte-identical output.

Fail if the earliest valid_until among the generated files is less than a set margin away.

Follow-up chain
Level 1
1. How do I keep the schedule alive and beat the 2027-03-31 expiry?
Why it matters: a silently disabled or dropped schedule would let the data expire unnoticed.
Today is 2026-12-16, so there are 105 days to expiry (my arithmetic). The 60-day auto-disable is official. The delay and drop rates are third-party estimates. Run the job weekly or monthly, not once, so several dropped runs are survivable. Merged data PRs probably count as repository activity, but the docs I retrieved do not define the term, so I would not rely on that. Add an expiry-check workflow that fails loudly when expiry is under about 60 days away. Both should be your own choices.

2. Will my CI checks run on the bot's PR?
Why it matters: provenance tests only protect you if they run on every generated PR.
With GITHUB_TOKEN, the checks run only after a person approves them. That suits a human-review gate. The alternative is a GitHub App token, at the cost of more privilege. Official, no numbers.

3. How big will the chunks and the whole site be?
Why it matters: it decides the chunk granularity.
The 1 GB site cap and the 100 GB soft monthly bandwidth are official. Chunk sizes depend on your data, so measure them. The on-the-fly gzip behavior is community-reported. The 50 MB and 100 MB file thresholds are secondary-sourced.

Level 2
From 1: how should the job call Horizons so it stays within fair use?
Why it matters: a block by JPL would stop your regeneration entirely.
Make requests strictly one at a time, in a loop with no parallel jobs. Add a workflow concurrency group so two runs never overlap. Back off on a 503 or other errors, and stop after a few attempts. Send a User-Agent such as product/version (contact email). JPL gives no numeric rate limit, so keep the request count small by batching times with TLIST, up to 10,000 times per request (official).

From 3: what happens to cached chunks when data regenerates?
Why it matters: stale manifests and chunks could mismatch.
I found no official Pages cache-header documentation, so I can't give figures. A safe design is to put the content hash in each chunk filename and have the manifest reference those names. That is my recommendation.

LOAD-BEARING NUMBERS
2027-03-31: the file expiry date, from your brief.

105 days from 2026-12-16 to 2027-03-31: my arithmetic.

60 days of inactivity before a public repo's scheduled workflows are disabled: GitHub docs, quoted via secondary pages.

64% of slots run and a 7.4-minute median start delay: third-party measurement.

1 GB maximum published site size: official.

1 GB recommended source repo size: official.

10-minute Pages deployment timeout: official.

100 GB per month soft bandwidth limit: official.

10 builds per hour soft limit, not applying to custom Actions workflows: official.

10,000 discrete times in a Horizons TLIST: official.

One concurrent Horizons request: official.

50 MB warning and 100 MB block for repo files: secondary and unverified.

Horizons API version 1.3 (2025 June): official.

