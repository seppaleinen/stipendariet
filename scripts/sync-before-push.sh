#!/usr/bin/env bash
# sync-before-push.sh — up-front branch-sync check for multi-repo tasks.
#
# Purpose:
#   Catch cross-repo drift *before* you push. If another repo's origin/main has
#   a pending release bump (or anything else) ahead of your local main, this
#   surfaces it so you can reconcile before pushing instead of discovering it
#   mid-task.
#
# Usage:
#   sync-before-push.sh [REPO_PATH] [REMOTE]
#   sync-before-push.sh                     # default: current working dir, origin
#   sync-before-push.sh /path/to/repo       # target a specific repo
#   sync-before-push.sh /path/to/repo upstream  # target a specific remote
#
# Behaviour:
#   1. git fetch the target remote (updates origin/main locally).
#   2. Diff local <current-branch> against origin/<same-branch>; report ahead/behind.
#   3. If origin is ahead, list the behind commits (e.g. a pending release bump).
#   4. Emit a one-line verdict for the pipeline lead to record in handover metadata
#      ("in sync" vs "origin/main N commits behind — reconcile before pushing").
#
# This is a MANUAL checklist step run up-front and before each push — NOT a
# pre-push git hook. Repo-agnostic: run it against any repo by passing its path.
#
# Exit codes: 0=ok (synced, or only locally-ahead), 2=usage/repo error.

set -euo pipefail

REPO_PATH="${1:-.}"
REMOTE="${2:-origin}"

# Resolve to an absolute repo root (works whether the path has a trailing slash).
REAL_PATH="$(cd "$REPO_PATH" && pwd)"
if ! git -C "$REAL_PATH" rev-parse --git-dir >/dev/null 2>&1; then
    echo "ERROR: '$REAL_PATH' is not a git repository." >&2
    exit 2
fi

# Which branch are we on? Compare against origin/<that branch>.
BRANCH="$(git -C "$REAL_PATH" rev-parse --abbrev-ref HEAD)"
if [[ "$BRANCH" == "HEAD" ]]; then
    # Detached HEAD: fall back to detecting the branch pointing at HEAD.
    BRANCH="$(git -C "$REAL_PATH" rev-parse --abbrev-ref HEAD@{0} 2>/dev/null || echo main)"
fi

if ! git -C "$REAL_PATH" branch -r --list "origin/$BRANCH" >/dev/null 2>&1; then
    echo "ERROR: origin/$BRANCH does not exist. Run 'git fetch $REMOTE' first?" >&2
    exit 2
fi

# 1. Fetch the remote so origin/<branch> is up to date.
# Progress lines go to stderr; suppress them but fail loudly on a real error.
if ! git -C "$REAL_PATH" fetch "$REMOTE" --tags >/dev/null 2>&1; then
    echo "ERROR: git fetch '$REMOTE' failed." >&2
    exit 2
fi

# 2. Compute ahead / behind counts.
#    ahead  = commits on our side not on origin's  = origin..HEAD
#    behind = commits on origin's side not on ours  = HEAD..origin
AHEAD_COUNT="$(git -C "$REAL_PATH" rev-list --count "origin/$BRANCH"..HEAD)"
BEHIND_COUNT="$(git -C "$REAL_PATH" rev-list --count HEAD.."origin/$BRANCH")"

# 3. Surface behind commits (origin ahead of us) so a pending release bump shows.
#    (Local-ahead commits are listed too, for full context.)
BEHIND_COMMITS=""
if [[ "$BEHIND_COUNT" -gt 0 ]]; then
    BEHIND_COMMITS="$(git -C "$REAL_PATH" log --oneline --color=never HEAD..origin/$BRANCH)"
fi
AHEAD_COMMITS=""
if [[ "$AHEAD_COUNT" -gt 0 ]]; then
    AHEAD_COMMITS="$(git -C "$REAL_PATH" log --oneline --color=never origin/$BRANCH..HEAD)"
fi

# Report the counts.
echo "Repo:     $REAL_PATH"
echo "Branch:   $BRANCH"
echo "Remote:   $REMOTE"
echo "Ahead:    $AHEAD_COUNT"
echo "Behind:   $BEHIND_COUNT"

if [[ "$BEHIND_COUNT" -gt 0 ]]; then
    echo ""
    echo "Unpushed origin/$BRANCH commits (origin is ahead):"
    echo "$BEHIND_COMMITS" | sed 's/^/  /'
fi

if [[ "$AHEAD_COUNT" -gt 0 ]]; then
    echo ""
    echo "Your local commits not yet on origin (will be pushed):"
    echo "$AHEAD_COMMITS" | sed 's/^/  /'
fi

# 4. One-line verdict for handover metadata.
if [[ "$BEHIND_COUNT" -eq 0 && "$AHEAD_COUNT" -eq 0 ]]; then
    VERDICT="in sync — pushing is safe"
elif [[ "$BEHIND_COUNT" -gt 0 && "$AHEAD_COUNT" -eq 0 ]]; then
    VERDICT="behind origin/$BRANCH by $BEHIND_COUNT commit(s) — reconcile before pushing"
elif [[ "$BEHIND_COUNT" -eq 0 && "$AHEAD_COUNT" -gt 0 ]]; then
    VERDICT="origin/$BRANCH $AHEAD_COUNT commit(s) behind local — these will be pushed"
else
    VERDICT="local $BRANCH is $AHEAD_COUNT ahead / $BEHIND_COUNT behind origin/$BRANCH — reconcile before pushing"
fi

echo ""
echo "VERDICT: $VERDICT"
