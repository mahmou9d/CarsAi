# ==============================================================================
# Stage 1: Base image (lightweight Alpine Linux + Node.js 22)
# ==============================================================================
FROM node:22-alpine AS base

WORKDIR /app

# Install compatibility libraries & OpenSSL required by Prisma on Alpine
RUN apk add --no-cache libc6-compat openssl

# Disable Next.js telemetry
ENV NEXT_TELEMETRY_DISABLED=1

# ==============================================================================
# Stage 2: Dependencies (leveraging Docker layer cache)
# ==============================================================================
FROM base AS deps

# Copy dependency manifests and Prisma schema first (postinstall runs prisma generate)
COPY package.json package-lock.json ./
COPY prisma ./prisma

# Install exact dependencies from package-lock.json
RUN npm ci

# ==============================================================================
# Stage 3: Development (with hot reload via volume mount)
# ==============================================================================
FROM base AS dev

ENV NODE_ENV=development

# Copy installed node_modules and generated Prisma client
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/lib/generated ./lib/generated
COPY . .

# Run as non-root built-in 'node' user in development
RUN chown -R node:node /app
USER node

EXPOSE 3000
CMD ["npm", "run", "dev"]

# ==============================================================================
# Stage 4: Builder (compile Next.js standalone production bundle)
# ==============================================================================
FROM base AS builder

# Public env vars needed at build time by Next.js client bundle (no secrets here!)
ARG NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL:-https://placeholder.supabase.co}
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY:-placeholder-anon-key}

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/lib/generated ./lib/generated
COPY . .

# Generate Prisma client and build Next.js (skipping prisma db push during build).
# A dummy SUPABASE_SERVICE_ROLE_KEY is provided only for build-time module evaluation
# and is never included in the final runner image.
RUN npx prisma generate && \
    SUPABASE_SERVICE_ROLE_KEY="build-time-placeholder" npx next build

# ==============================================================================
# Stage 5: Production Runner (minimal image, non-root user)
# ==============================================================================
FROM node:22-alpine AS runner

WORKDIR /app

# OpenSSL is required at runtime by Prisma Client on Alpine
RUN apk add --no-cache openssl

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Create non-root system group and user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy public assets and Next.js standalone build output with proper ownership
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Switch to non-root user
USER nextjs

EXPOSE 3000

# Built-in container healthcheck using Node.js fetch
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]

