#!/bin/sh
# Точка входа образа сервера. Рабочая папка — /app/server.
#   start   (по умолчанию) — подготовить базу и запустить сервер (Docker Compose);
#   prepare — только подготовить базу и выйти (initContainer в Kubernetes);
#   любая другая команда выполняется как есть: node src/server.js, npm run db:seed, sh…
#
# Подготовка базы:
#   1) prisma migrate deploy — применяет новые миграции; уже применённые пропускает, данные не трогает;
#   2) демо-данные (seed) — только при SEED_DEMO=true и только если файла базы до этого не было.
#      seed очищает все таблицы и каталог фото, поэтому при каждом старте его запускать нельзя:
#      перезапуск контейнера стёр бы объявления, созданные пользователями.
#      Вернуть демо-данные вручную: npm run db:seed (docker compose exec / kubectl exec)
set -eu

# file:/data/db/beri.db → /data/db/beri.db
DB_FILE="${DATABASE_URL#file:}"

prepare() {
  first_start=false
  if [ ! -f "$DB_FILE" ]; then
    first_start=true
  fi

  echo "[entrypoint] prisma migrate deploy ($DB_FILE)"
  /app/node_modules/.bin/prisma migrate deploy

  if [ "${SEED_DEMO:-false}" = "true" ] && [ "$first_start" = "true" ]; then
    echo "[entrypoint] новая база и SEED_DEMO=true: заполнение демо-данными"
    node ../db/seed.js
  else
    echo "[entrypoint] демо-данные не загружаются (SEED_DEMO=${SEED_DEMO:-false}, новая база: $first_start)"
  fi
}

case "${1:-start}" in
  start)
    prepare
    # exec: node заменяет shell и сам получает SIGTERM при остановке контейнера (server.js его обрабатывает)
    exec node src/server.js
    ;;
  prepare)
    prepare
    ;;
  *)
    exec "$@"
    ;;
esac
