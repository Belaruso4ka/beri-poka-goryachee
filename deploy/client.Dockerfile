# syntax=docker/dockerfile:1
# Образ клиента: production-сборка React (Vite) и nginx, который её раздаёт.
# Сборка из папки src: docker build -f deploy/client.Dockerfile -t beri-client:local .

# ---------- Этап 1: сборка клиента ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
COPY e2e/package.json e2e/
# Только пакет client (vite и плагины — его devDependencies, для сборки они нужны). Сервер, Prisma
# и Playwright не ставятся. В итоговый образ из этого этапа попадает только папка dist
RUN npm ci -w client

COPY client/ client/
# Адрес API — относительный: браузер обращается к тому же сайту, с которого открыт клиент.
# Поэтому один образ работает и в Docker Compose (/api проксирует nginx этого образа),
# и в Kubernetes (/api забирает Ingress). Vite встраивает значение в код во время сборки
ARG VITE_API_URL=/api
RUN VITE_API_URL=${VITE_API_URL} npm run build -w client

# ---------- Этап 2: nginx ----------
# Вариант образа nginx, который работает не от root (пользователь nginx, uid 101) и слушает порт 8080
FROM nginxinc/nginx-unprivileged:stable-alpine

# Шаблон из /etc/nginx/templates при старте превращается в /etc/nginx/conf.d/default.conf:
# envsubst подставляет переменные окружения. NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 — образ сам берёт адрес DNS
# из /etc/resolv.conf контейнера (NGINX_LOCAL_RESOLVERS): в Docker это DNS Compose, в Kubernetes — DNS кластера.
# API_UPSTREAM — куда проксировать /api: по умолчанию сервис server из docker-compose.yml
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    API_UPSTREAM=http://server:3000

COPY deploy/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/client/dist /usr/share/nginx/html
EXPOSE 8080
