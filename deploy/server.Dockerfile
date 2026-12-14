# syntax=docker/dockerfile:1
# Образ сервера (REST API). Сборка из папки src (контекст — вся src, это npm workspaces):
#   docker build -f deploy/server.Dockerfile -t beri-server:local .
# Обычно его собирает docker compose (deploy/docker-compose.yml)

# glibc-образ (Debian), а не alpine (musl): better-sqlite3 — нативный модуль, для glibc у него есть готовые сборки
ARG NODE_IMAGE=node:22-bookworm-slim

# ---------- Этап 1: зависимости сервера ----------
FROM ${NODE_IMAGE} AS deps
# openssl нужен Prisma (определение платформы и движок миграций); python3, make, g++ — на случай,
# если готовая сборка better-sqlite3 не скачается и модуль будет собираться из исходников.
# Всё это остаётся на этапе сборки и в итоговый образ не попадает
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
# Без сбора статистики при установке (swagger-ui → @scarf/scarf) и без проверки обновлений Prisma
ENV SCARF_ANALYTICS=false CHECKPOINT_DISABLE=1
WORKDIR /app

# Сначала только описания пакетов: пока они не меняются, Docker берёт слой с node_modules из кэша.
# npm ci с workspaces сверяет package-lock.json со всеми пакетами, поэтому нужны package.json всех трёх
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
COPY e2e/package.json e2e/
# postinstall сервера — prisma generate: ему нужны prisma.config.js и схема
COPY server/prisma.config.js server/
COPY db/schema.prisma db/
# Пустая папка — чтобы COPY в итоговом образе не упал, если npm ничего туда не положит
RUN mkdir -p server/node_modules

# Только зависимости сервера и только production (--omit=dev): без Jest, ESLint, nodemon, pino-pretty.
# Скрипты установки выполняются (не --ignore-scripts): они собирают better-sqlite3, скачивают движок миграций
# и генерируют Prisma Client. Prisma CLI — в dependencies: он нужен при старте контейнера (migrate deploy)
RUN npm ci -w server --omit=dev && npm cache clean --force

# ---------- Этап 2: итоговый образ ----------
FROM ${NODE_IMAGE}
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Значения по умолчанию; Docker Compose и Kubernetes их переопределяют. JWT_SECRET здесь нет и быть не должно
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_URL=file:/data/db/beri.db \
    UPLOADS_DIR=/data/uploads \
    SEED_DEMO=false \
    CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/server/node_modules ./server/node_modules
COPY package.json ./
COPY server/package.json server/prisma.config.js server/
COPY server/src server/src
COPY db/schema.prisma db/seed.js db/seed-data.json db/
COPY db/migrations db/migrations
COPY --chmod=755 deploy/server-entrypoint.sh /usr/local/bin/server-entrypoint.sh

# Каталоги для базы и фото — точки монтирования томов. Владелец — пользователь node (uid 1000):
# новый именованный том Docker получает владельца из образа, в Kubernetes то же даёт fsGroup: 1000
RUN mkdir -p /data/db /data/uploads && chown -R node:node /data

# Не root: у процесса в контейнере нет прав администратора
USER node
WORKDIR /app/server
EXPOSE 3000

# start — миграции (+ демо-данные при первом запуске, если SEED_DEMO=true), затем сервер.
# Другие команды — в server-entrypoint.sh
ENTRYPOINT ["server-entrypoint.sh"]
CMD ["start"]
