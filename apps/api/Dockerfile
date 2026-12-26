# The API "box". Build from the repository root:
#   docker build -f apps/api/Dockerfile .
# Three steps, so the final box has no build tools or test packages:
#   1. build  - install everything, compile TypeScript
#   2. deps   - install only what the running app needs
#   3. final  - Node + Chrome + fonts + the compiled app

# ---------- 1. build ----------
FROM node:26-trixie-slim AS build
WORKDIR /app
# Chrome comes from Debian in the final box, so Puppeteer must not download its own.
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci -w api
COPY apps/api apps/api
# prisma generate only reads the schema; the address is a placeholder.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm exec -w api -- prisma generate \
 && npm run build -w api

# ---------- migrate (run once per deploy, before the API starts) ----------
FROM build AS migrate
WORKDIR /app/apps/api
CMD ["npx", "prisma", "migrate", "deploy"]

# ---------- 2. deps ----------
FROM node:26-trixie-slim AS deps
WORKDIR /app
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci -w api --omit=dev

# ---------- 3. final ----------
FROM node:26-trixie-slim
# Chrome for quotation PDFs, and fonts that look like Arial and Times New Roman.
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    PDF_CHROME_NO_SANDBOX=true
WORKDIR /app
COPY --from=deps /app ./
COPY --from=build /app/apps/api/dist apps/api/dist
# Uploaded logos and pictures live here (a Docker volume on the server).
RUN mkdir -p apps/api/storage && chown node:node apps/api/storage
# Run as the ordinary "node" user, not as root.
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
