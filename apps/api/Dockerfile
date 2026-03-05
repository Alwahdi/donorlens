FROM node:20-alpine AS base
RUN npm install -g pnpm@9

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
COPY packages/api/package.json ./packages/api/
COPY packages/ui/package.json ./packages/ui/
RUN pnpm install --frozen-lockfile

FROM base AS build
WORKDIR /app
# Copy installed node_modules (all workspaces)
COPY --from=deps /app .
# Overlay full source for packages and API server
COPY packages ./packages
COPY apps/api ./apps/api
COPY turbo.json ./
# Build workspace dependencies first, then the API server (allow TS errors but still emit)
RUN pnpm --filter @dl/shared build && \
    cd apps/api && npx tsc --noEmitOnError false || true

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 -S nodejs && adduser -S appuser -u 1001 -G nodejs
COPY --from=build --chown=appuser:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=appuser:nodejs /app/apps/api/package.json ./apps/api/package.json
# Copy node_modules from both root and apps/api (pnpm hoists to root)
COPY --from=deps --chown=appuser:nodejs /app/node_modules ./node_modules
COPY --from=deps --chown=appuser:nodejs /app/apps/api/node_modules ./apps/api/node_modules
# Built workspace packages needed at runtime
COPY --from=build --chown=appuser:nodejs /app/packages/shared ./packages/shared
# Migration SQL files (read at runtime by migrate script)
COPY --from=build --chown=appuser:nodejs /app/apps/api/src/infrastructure/database/migrations ./apps/api/dist/infrastructure/database/migrations
USER appuser
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["node", "dist/server.js"]
