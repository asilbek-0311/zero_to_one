# syntax=docker/dockerfile:1
FROM node:24-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm-store \
    pnpm install --frozen-lockfile --store-dir=/pnpm-store

FROM deps AS build
COPY . .
# Pages are prerendered from the database, so the build needs the env file. It is
# mounted as a secret; Next.js copies .env files into the standalone output, so
# they are removed in the same step and never reach an image layer.
RUN --mount=type=secret,id=env,target=/app/.env,required=true \
    NEXT_OUTPUT=standalone pnpm build && rm -f .next/standalone/.env*

FROM node:24-slim AS app
LABEL app=joyband
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
