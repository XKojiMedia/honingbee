FROM node:22-bookworm-slim AS build

WORKDIR /app

RUN npm install -g pnpm@12.30.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/providers/aws/package.json packages/providers/aws/package.json

RUN pnpm install --frozen-lockfile

COPY apps/web apps/web
COPY packages/core packages/core
COPY docs docs
COPY scripts scripts

ARG VITE_API_URL=https://api.honingbee.com
ENV VITE_API_URL=${VITE_API_URL}

RUN pnpm agent:content:generate && pnpm --filter @honingbee/web build

FROM nginx:1.27-alpine

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
