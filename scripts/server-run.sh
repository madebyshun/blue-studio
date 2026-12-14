#!/bin/sh
# Runs one command inside the server as the user the site runs as, for example:
#   sh scripts/server-run.sh npm run waitlist
# A shell opened on the server is root. Files root writes on the disk could not be opened by the site,
# so the command is handed to the unprivileged "node" user first.
set -e
cd "$(dirname "$0")/.."
if [ "$(id -u)" = "0" ]; then
  exec setpriv --reuid=node --regid=node --init-groups env HOME=/home/node "$@"
fi
exec "$@"
