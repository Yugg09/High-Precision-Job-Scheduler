# =============================================================================
# Dockerfile — multi-stage build for development and production
# Stages:
#   1. deps         — install all dependencies (including devDependencies)
#   2. development  — run the app with tsx watch (used by docker-compose)
#   3. builder      — compile TypeScript to JavaScript
#   4. production   — lean runtime image with production deps + compiled output
# =============================================================================

# ---------------------------------------------------------------------------
# Stage 1: install dependencies
# ---------------------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app

# Copy only manifests first so Docker layer cache survives source changes
COPY package.json package-lock.json* ./
RUN npm install

# ---------------------------------------------------------------------------
# Stage 2: development (hot reload via tsx watch)
# ---------------------------------------------------------------------------
FROM node:20-alpine AS development
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NODE_ENV=development
EXPOSE 3000

# tsx watch recompiles on file changes (src is volume-mounted in compose)
CMD ["npm", "run", "dev"]

# ---------------------------------------------------------------------------
# Stage 3: compile TypeScript
# ---------------------------------------------------------------------------
FROM node:20-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

# ---------------------------------------------------------------------------
# Stage 4: production runtime (no TypeScript tooling, no source maps needed)
# ---------------------------------------------------------------------------
FROM node:20-alpine AS production
WORKDIR /app

ENV NODE_ENV=production

# Create a non-root user for better container security
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

# Production dependencies only
COPY package.json package-lock.json* ./
RUN npm install --omit=dev && npm cache clean --force

# Compiled output from the builder stage
COPY --from=builder /app/dist ./dist

USER nodejs
EXPOSE 3000

CMD ["node", "dist/index.js"]
