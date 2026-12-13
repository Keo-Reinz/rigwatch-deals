#!/usr/bin/env bash
# Build a one-file commit on current main, even if another scheduled job pushed during collection.
set -euo pipefail
kind=$1
[[ "$GITHUB_REF" == refs/heads/main && "$kind" =~ ^(traffic|clicks)$ ]]
[[ "$REPORT" =~ ^reports/${kind}-[0-9]{4}-[0-9]{2}-[0-9]{2}\.enc$ && -f "$REPORT" && ! -L "$REPORT" ]]
git config user.name github-actions[bot]
git config user.email 41898282+github-actions[bot]@users.noreply.github.com
# The checkout has no saved credentials. Only this step receives the job token.
remote_git() { git -c credential.helper= -c 'credential.helper=!gh auth git-credential' "$@"; }
export GIT_INDEX_FILE="$RUNNER_TEMP/report-index"
for attempt in 1 2 3; do
  remote_git fetch --quiet --depth=50 origin refs/heads/main
  parent=$(git rev-parse FETCH_HEAD)
  git read-tree "$parent"
  git add -- "$REPORT"
  if git diff --cached --quiet "$parent" -- "$REPORT"; then exit 0; fi
  last=$(git log -50 "$parent" --format=%s | grep -oE '^[0-9]{3}' | sort -n | tail -1 || true)
  printf -v number '%03d' "$(( 10#${last:-0} + 1 ))"
  commit=$(git commit-tree "$(git write-tree)" -p "$parent" -m "$number Weekly $kind report (encrypted)")
  if remote_git push --quiet origin "$commit:refs/heads/main"; then exit 0; fi
  sleep $(( attempt * 5 ))
done
exit 1
