# Coolify: Build Pack "Dockerfile", puerto 80, volumen persistente montado en /data.

# 1) Compilar el sitio (Vite). Las fotos de public/img ya vienen procesadas desde `npm run images`.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build:site

# 2) Servidor: Fastify + SQLite, sirve dist/ y el panel en /admin/
FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY admin ./admin
COPY content ./content
COPY --from=build /app/dist ./dist
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production PORT=80 DATA_DIR=/data

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q --spider http://127.0.0.1/healthz || exit 1

CMD ["node", "--no-warnings", "server/index.js"]
