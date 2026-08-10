# Multi-stage production build for NestJS API
FROM node:20-alpine AS builder

WORKDIR /app

# Copy root configurations and workspace configs
COPY package*.json ./
COPY lerna.json ./
COPY packages/db/package*.json ./packages/db/
COPY packages/types/package*.json ./packages/types/
COPY packages/auth/package*.json ./packages/auth/
COPY packages/ui/package*.json ./packages/ui/
COPY packages/utils/package*.json ./packages/utils/
COPY apps/api/package*.json ./apps/api/

# Install dependencies including dev dependencies
RUN npm ci

# Copy packages and app files
COPY packages/ ./packages/
COPY apps/api/ ./apps/api/

# Build packages first to resolve references
RUN npm run build --workspace=@ragavia/types
RUN npm run build --workspace=@ragavia/db
RUN npm run build --workspace=@ragavia/auth
RUN npm run build --workspace=@ragavia/utils

# Compile API app
RUN npm run build --workspace=api

# Run production pruning
RUN npm prune --production

# --- Runner stage ---
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy runtime files from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=builder /app/packages/db/dist ./packages/db/dist
COPY --from=builder /app/packages/types/dist ./packages/types/dist
COPY --from=builder /app/packages/auth/dist ./packages/auth/dist
COPY --from=builder /app/packages/utils/dist ./packages/utils/dist
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/packages/db/prisma ./packages/db/prisma

EXPOSE 3000

# Script to run migrations on startup and launch
CMD ["sh", "-c", "npx prisma db push --schema packages/db/prisma/schema.prisma && node apps/api/dist/main.js"]
