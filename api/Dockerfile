# Stage 1: install production dependencies only.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# Stage 2: the runtime. The app needs Node, not npm: the npm, yarn and corepack copies that
# ship in the base image are removed, which also removes their own dependencies' CVEs from the
# image scan (they showed up as HIGH findings in the first scan of this image).
FROM node:22-alpine
ARG PKG_REFRESH
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
ENV NODE_ENV=production PORT=3000
# The node image's built-in unprivileged user
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
