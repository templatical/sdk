#!/usr/bin/env bash
# Copies mcr.microsoft.com/playwright:<tag> to ghcr.io/templatical/playwright:<tag>
# unless GHCR already has it (or FORCE is "true"). Expects `docker login ghcr.io`
# to have run. Usage: mirror-playwright-image.sh <tag> [force]
#
# mcr.microsoft.com intermittently throttles concurrent pulls at its Azure edge
# ("The request is blocked."), which is why CI pulls from GHCR at all. A copy
# happens once per Playwright version, so retrying the pull here is cheap.
set -euo pipefail

TAG="${1:?usage: mirror-playwright-image.sh <tag> [force]}"
FORCE="${2:-false}"
BACKOFF="${PLAYWRIGHT_MIRROR_BACKOFF_SECONDS:-10}"
SRC="mcr.microsoft.com/playwright:${TAG}"
DST="ghcr.io/templatical/playwright:${TAG}"

if [ "$FORCE" != "true" ] && docker manifest inspect "$DST" > /dev/null 2>&1; then
  echo "${DST} already mirrored."
  exit 0
fi

for attempt in 1 2 3 4 5; do
  if docker pull "$SRC"; then
    docker tag "$SRC" "$DST"
    docker push "$DST"
    exit 0
  fi
  echo "Pull attempt ${attempt}/5 failed; backing off $((attempt * BACKOFF))s before retry..."
  sleep "$((attempt * BACKOFF))"
done

echo "::error::Could not pull ${SRC} after 5 attempts (MCR edge throttling?)."
exit 1
