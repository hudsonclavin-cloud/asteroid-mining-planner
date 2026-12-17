// Pure helpers for tools/run-tests.mjs (S21-0B, B16).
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
