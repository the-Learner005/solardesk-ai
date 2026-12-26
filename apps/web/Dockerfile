# The web "box": builds the React app, then Caddy serves it and is the front
# door for the whole site (HTTPS, /api to the API). Build from the repository root:
#   docker build -f apps/web/Dockerfile .

# ---------- 1. build the React files ----------
FROM node:26-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci -w web
COPY apps/web apps/web
RUN npm run build -w web

# ---------- 2. Caddy with the built files ----------
FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
