FROM node:22-bookworm-slim AS builder
WORKDIR /usr/src/app
RUN apt-get update && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm run build-demo

FROM nginx:alpine
COPY resources/docker/config/nginx.conf /etc/nginx/nginx.conf
COPY --from=builder /usr/src/app/dist/demo /usr/share/nginx/html
