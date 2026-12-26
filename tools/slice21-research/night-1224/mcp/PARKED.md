# Parked in S21_NIGHT_C Part 2: the README's Publishing section, and with it the 0.2.1 version bump

`mcp/README.md`'s Publishing section still tells the publisher to restore the two eval files by hand. Since
S20_MCP_CATALOG R2 the publish gate (`mcp/scripts/prepublish-gate.mjs`) does that itself. No document in the
repository gives the replacement text, so it needs new wording (tripwire d). The bump waits for all four parts.

`01-readme-publishing.patch` holds PROPOSED wording, not approved copy. With both patches applied in a
scratch clone, `npm test` gave 83/83 and `npm run prepublishOnly` passed end to end (eval 10/10).

After a ruling on the wording, from the root of a clean `s21-mcp-021` checkout, in Git Bash:

```
printf '.dispatch-scope\nmcp/README.md\nmcp/package.json\nmcp/package-lock.json\n' > .dispatch-scope
git apply tools/slice21-research/night-1224/mcp/01-readme-publishing.patch
git add -- mcp/README.md
git commit -m "docs(mcp): the README's Publishing section describes the publish gate (S21-R9)"
git apply tools/slice21-research/night-1224/mcp/02-version-0.2.1.patch
git add -- mcp/package.json mcp/package-lock.json
git commit -m "chore(mcp): version 0.2.1 (S21-R9)"
git checkout -- .dispatch-scope
npm --prefix mcp ci
npm --prefix mcp test
npm --prefix mcp run prepublishOnly
```

STATUS.md on this branch says the bump is parked; refresh it after these commits.
