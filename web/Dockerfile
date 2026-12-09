# Stage 1: build the static bundle. Entra settings are baked in by Vite, so they arrive as
# build arguments (identifiers only, no secrets).
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_APP_NAME=""
ARG VITE_ENTRA_TENANT_ID=""
ARG VITE_ENTRA_CLIENT_ID=""
ARG VITE_ENTRA_REDIRECT_URI=""
ARG VITE_API_SCOPE=""
ARG VITE_ENTRA_ADMIN_GROUP_ID=""
ARG VITE_ENTRA_STAFF_GROUP_ID=""
ARG VITE_MOCK_MODE="false"
RUN npm run build

# Stage 2: serve it with nginx running as a non-root user (uid 101) on port 8080.
FROM nginxinc/nginx-unprivileged:alpine
# The pipeline passes today's date, so OS fixes published since the base image was built are
# picked up at least daily instead of living on in a cached layer.
ARG PKG_REFRESH
USER root
RUN apk upgrade --no-cache
USER 101
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
EXPOSE 8080
