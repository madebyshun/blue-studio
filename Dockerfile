# Blew on one long-running server: the web app and the worker together, with the database and media on a mounted disk.
# Run exactly one copy. The database is a file, so two copies would not see each other's work.
FROM node:22-bookworm-slim

# FFmpeg cuts video. Liberation Sans stands in for Helvetica when a picture is drawn with text.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg fonts-liberation ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
# Development packages stay: the build needs them and the worker runs through tsx.
RUN npm ci

COPY . .
# The public address is written into the pages that are built ahead of time (their preview-image links),
# so pass it when building: --build-arg BLUE_STUDIO_SITE_URL=https://your-address
# Railway passes its service variable of the same name here by itself.
ARG BLUE_STUDIO_SITE_URL=
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 BLUE_STUDIO_SITE_URL=$BLUE_STUDIO_SITE_URL
RUN npm run build && chown -R node:node /app

# Keys and other settings are given to the running server by the host, never copied into this image.
ENV BLUE_STUDIO_HOST=0.0.0.0 PORT=3107 BLUE_STUDIO_DATA_DIR=/data
# Mount a persistent disk at /data. There is no VOLUME line because Railway refuses a Dockerfile that has one.
EXPOSE 3107
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3107)+'/api/v1/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh","scripts/server-start.sh"]
