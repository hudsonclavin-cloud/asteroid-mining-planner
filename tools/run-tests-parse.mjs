// Pure helpers for tools/run-tests.mjs (S21-0B, B16 and B17).
//
// parseCounts reads the reporter's FINAL summary, never a line from the body
// of the output. A test whose name or log contains "pass 3" or "fail 0" must
// not be counted. The summary lines are anchored at the start of a line, in
// either the spec form ("\u2139 pass N") or the TAP form ("# pass N"), and the
// LAST occurrence wins.

const PASS_RE = /^(?:\u2139|#) pass (\d+)[ \t\r]*$/gm;
const FAIL_RE = /^(?:\u2139|#) fail (\d+)[ \t\r]*$/gm;

function lastCount(output, re) {
  let last = null;
  for (const match of output.matchAll(re)) {
    last = match[1];
  }
  return last === null ? null : Number(last);
}

// Returns { pass, fail }, or null when the summary is absent. A file killed
// before it prints a summary (the load-timeout case) gives null.
export function parseCounts(output) {
  const pass = lastCount(output, PASS_RE);
  const fail = lastCount(output, FAIL_RE);
  if (pass === null || fail === null) {
    return null;
  }
  return { pass, fail };
}

// The major version in a version string such as "v24.24.0", "24" or "24.1".
export function nodeMajor(version) {
  const match = /^\s*v?(\d+)/.exec(String(version));
  return match ? Number(match[1]) : null;
}

// Returns the one-line warning when the running major version differs from
// the one in .nvmrc, otherwise null. It never throws and never fails a run.
export function nodeVersionWarning(runningVersion, nvmrcText) {
  const ci = nodeMajor(nvmrcText);
  const running = nodeMajor(runningVersion);
  if (ci === null || running === null || ci === running) {
    return null;
  }
  const shown = String(runningVersion).trim();
  return `WARNING: Node ${shown} differs from CI's ${ci} (.nvmrc); results may differ from CI.`;
}
