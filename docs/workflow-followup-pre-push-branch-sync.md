# Follow-up: Pre-push Branch-Sync Check for Cross-Repo Tasks

**Status:** Implemented
**Origin:** Post-mortem analysis of Issue #38 (SEARXNG envFrom fix), dispatched by team-lead → post-mortem-analyst.
**Impact:** High · **Frequency:** every multi-repo commit (two or more repos changed in one task).

## What happened
During Issue #38 the DevOps lead started with a stale local `main` in the chart repo. `origin/main` was 1 commit ahead (a release bump → 0.15.15) and the lead had to `git fetch` + inspect before pushing. The drift was discovered mid-task rather than up-front, costing discovery time that a checklist could have eliminated. The same failure mode will recur on every cross-repo task.

## Recommended fix
Add an up-front branch-sync step to any multi-repo dispatch, via a script:

```
scripts/sync-before-push.sh
```

Behavior:
1. `git fetch` the target origin(s).
2. Diff local `main` against `origin/main`; report ahead/behind counts.
3. If `origin/main` is ahead (e.g., a pending release bump), surface it and reconcile before pushing.
4. Emit a one-line verdict the pipeline lead can record in the handover metadata.

## Where it belongs
- Pipeline-lead implementation checklist (devops / dev): "before pushing to repo 2, run sync-before-push.sh against repo 1."
- Not a code change to the app — a workflow automation.

## Implementation
`scripts/sync-before-push.sh` (repo-agnostic bash script, executable bit set).
Run up-front and before each push against any repo: `scripts/sync-before-push.sh [REPO_PATH] [REMOTE]`.
It fetches, diffs local `main` vs `origin/main`, lists behind commits, and emits a one-line `VERDICT:` for handover metadata.

## Open questions (resolved)
- Should this be a shell script in each repo, or a single repo-agnostic script invoked per-repo? → **Single repo-agnostic script** invoked per-repo by passing its path.
- Do we want it gated as a hook (pre-push) or a manual checklist step? → **Manual checklist step**, run up-front and before each push. Not a git hook (the repo's existing `.githooks/pre-push` stays as ruff lint only).
