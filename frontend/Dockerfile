FROM node:24-alpine AS base

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

EXPOSE 3000

# Application code stays owned by root, so the running app cannot change it.
FROM base AS release
ENV NEXT_INTERNAL_API_URL=http://laravel-api:80
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build \
    && chown -R node:node .next
USER node
CMD ["npm", "run", "start", "--", "--hostname", "0.0.0.0"]

# Next.js writes to /app here, and dev-start.sh reinstalls packages when the
# lockfile changes. The group can write so that a different APP_UID works too.
FROM base AS development
ENV npm_config_cache=/tmp/.npm
RUN install -d -o node -g node -m 0775 /app /app/.next
USER node
COPY package*.json ./
RUN umask 002 && npm ci --ignore-scripts && rm -rf /tmp/.npm
COPY . .
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]
