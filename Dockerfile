# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS deps
WORKDIR /build
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts

FROM deps AS builder
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS prod-deps
WORKDIR /prod
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --ignore-scripts && \
    npm cache clean --force

FROM node:22-alpine AS runtime
LABEL org.opencontainers.image.title="xim" \
      org.opencontainers.image.description="MCP tools and skill for developing software like a software engineer" \
      org.opencontainers.image.url="https://github.com/MixKP/XIM" \
      org.opencontainers.image.source="https://github.com/MixKP/XIM" \
      org.opencontainers.image.licenses="MIT"

RUN apk upgrade --no-cache && \
    apk add --no-cache git tini && \
    rm -rf /usr/local/lib/node_modules/npm \
           /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm \
           /usr/local/bin/npx \
           /usr/local/bin/corepack \
           /usr/local/bin/yarn \
           /usr/local/bin/yarnpkg && \
    mkdir -p /app /workspace && \
    chown -R node:node /app /workspace

WORKDIR /app
ENV NODE_ENV=production

COPY --chown=node:node package.json xim.config.json xim.config.schema.json ./
COPY --chown=node:node knowledge ./knowledge
COPY --chown=node:node skills ./skills
COPY --chown=node:node --from=prod-deps /prod/node_modules ./node_modules
COPY --chown=node:node --from=builder /build/dist ./dist

USER node
WORKDIR /workspace

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD ["node", "/app/dist/bin.js", "doctor"]

ENTRYPOINT ["/sbin/tini", "--", "node", "/app/dist/bin.js"]
CMD ["mcp"]
