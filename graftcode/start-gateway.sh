#!/bin/sh
set -eu
export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"
# Render supplies PORT for the public WebSocket listener.
# Vision remains on VISION_PORT (81) for local/container inspection.
set -- gg ./graftcode/package.json --runtime nodejs --port "${PORT:-80}" --httpPort "${VISION_PORT:-81}"
if [ -n "${GC_PROJECT_KEY:-}" ]; then
  set -- "$@" --projectKey "$GC_PROJECT_KEY"
fi

exec "$@"
