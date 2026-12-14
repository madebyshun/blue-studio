#!/bin/sh
# Starts Blew inside the server image. A freshly mounted disk belongs to root, so it is handed to the
# unprivileged "node" user first, and the site then runs as that user.
set -e
DATA="${BLUE_STUDIO_DATA_DIR:-/data}"
mkdir -p "$DATA"
if [ "$(id -u)" = "0" ]; then
  chown -R node:node "$DATA"
  exec setpriv --reuid=node --regid=node --init-groups node scripts/studio.mjs --built
fi
exec node scripts/studio.mjs --built
