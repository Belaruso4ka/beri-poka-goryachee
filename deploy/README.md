# Развёртывание: Docker Compose и Kubernetes (kind)

Все команды — для PowerShell и выполняются **из корня проекта** (в архиве и на диске — папка `project`). Нужны Docker Desktop (запущен), `kind` и `kubectl`.

| Файл | Что это |
|---|---|
| `server.Dockerfile` | образ сервера: Node.js 22 (Debian slim), только production-зависимости, запуск от пользователя `node` |
| `server-entrypoint.sh` | точка входа сервера: `prisma migrate deploy`, демо-данные при первом запуске, затем сервер |
| `client.Dockerfile` | образ клиента: сборка Vite → nginx (не root, порт 8080) |
| `nginx/default.conf.template` | nginx клиента: SPA, проксирование `/api`, `/uploads`, `/docs` на сервер |
| `docker-compose.yml`, `.env.example` | сервер + клиент + тома для базы и фото |
| `kind-config.yaml` | кластер kind `beri` с пробросом порта 8081 → Ingress |
| `k8s/` | Namespace, ConfigMap, шаблон Secret, PVC ×2, Deployment + Service сервера и клиента, Ingress, `kustomization.yaml` |
| `../.dockerignore` | что не попадает в образы: `node_modules`, базы, фото, `.env`, отчёты тестов |

Адреса: Docker Compose — <http://localhost:8080>, Kubernetes — <http://localhost:8081>. Демо-учётки те же, что в основном README (`anna@example.com` / `anna12345`, `admin@example.com` / `admin12345`).

Перед началом проверьте, что порты свободны (пустой вывод — свободны):

```powershell
Get-NetTCPConnection -LocalPort 8080, 8081 -State Listen -ErrorAction SilentlyContinue
```

## 1. Docker Compose

```powershell
Copy-Item deploy\.env.example deploy\.env          # один раз
$secret = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
(Get-Content deploy\.env) -replace '^JWT_SECRET=.*', "JWT_SECRET=$secret" | Set-Content deploy\.env

docker compose -f deploy/docker-compose.yml up -d --build   # сборка образов и запуск
docker compose -f deploy/docker-compose.yml ps
```

Первая сборка идёт несколько минут (скачиваются базовые образы и npm-пакеты). Ожидаемо в `ps` через ~30 с — оба сервиса `Up … (healthy)`, у клиента порт `0.0.0.0:8080->8080/tcp`, у сервера порт наружу не открыт (`3000/tcp`).

Проверки:

```powershell
Invoke-RestMethod http://localhost:8080/api/health          # status ok, db ok
docker compose -f deploy/docker-compose.yml logs server | Select-Object -First 8
```

В журнале сервера при первом запуске: `[entrypoint] prisma migrate deploy`, «3 migrations found… All migrations have been successfully applied», `[entrypoint] новая база и SEED_DEMO=true…`, строка seed «Категорий: 7, пользователей: 4, объявлений: 38…», затем JSON-строки pino. В браузере <http://localhost:8080>: каталог с фото, вход, публикация с фото, жалоба, модерация; <http://localhost:8080/docs> — Swagger UI.

Данные переживают перезапуск: `docker compose -f deploy/docker-compose.yml restart server` — в журнале «демо-данные не загружаются (… новая база: false)», созданные объявления на месте.

Ещё команды:

```powershell
# метрики Prometheus (наружу не публикуются — читаем изнутри контейнера)
docker compose -f deploy/docker-compose.yml exec server node -e "fetch('http://127.0.0.1:3000/metrics').then(r=>r.text()).then(t=>console.log(t.split('\n').filter(l=>l.startsWith('beri_events_total')||l.startsWith('http_request_duration_seconds_count')).join('\n')))"
# вернуть демо-данные (стирает всё, что создано в приложении)
docker compose -f deploy/docker-compose.yml exec server npm run db:seed
docker image ls beri-*                                       # размер образов — для ПЗ

docker compose -f deploy/docker-compose.yml down             # остановить; тома с данными остаются
docker compose -f deploy/docker-compose.yml down -v          # остановить и удалить тома (база и фото)
```

## 2. Kubernetes (kind)

Кластеры РСиОТ занимают память: на время работы ненужные можно остановить (`docker stop rsiot-control-plane`, обратно — `docker start`). `obs-lab` не трогать.

```powershell
# 2.1 Кластер и контроллер Ingress
kind create cluster --config deploy/kind-config.yaml      # контекст kubectl переключится на kind-beri
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.15.1/deploy/static/provider/kind/deploy.yaml
kubectl wait -n ingress-nginx --for=condition=ready pod --selector=app.kubernetes.io/component=controller --timeout=180s

# 2.2 Образы: те же, что собрал Compose (или docker compose -f deploy/docker-compose.yml build)
kind load docker-image beri-server:local beri-client:local --name beri

# 2.3 Пространство имён и секрет (секрет — не в git)
kubectl apply -f deploy/k8s/namespace.yaml
$secret = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
kubectl create secret generic beri-secrets -n beri --from-literal=JWT_SECRET=$secret

# 2.4 Всё остальное
kubectl apply -k deploy/k8s
kubectl rollout status deployment/beri-server -n beri --timeout=180s
kubectl rollout status deployment/beri-client -n beri --timeout=120s
kubectl get all -n beri
kubectl get pvc,ingress,configmap,secret -n beri
```

Ожидаемо: под `beri-server-…` — `1/1 Running`, два пода `beri-client-…` — `1/1 Running`; `deployment.apps/beri-server 1/1`, `beri-client 2/2`; сервисы `beri-server` (3000) и `beri-client` (80) типа ClusterIP; PVC `beri-db` и `beri-uploads` — `Bound`; Ingress `beri` с классом `nginx`.

Проверки:

```powershell
Invoke-RestMethod http://localhost:8081/api/health
kubectl logs -n beri deploy/beri-server -c prepare        # миграции и seed (initContainer)
kubectl logs -n beri deploy/beri-server --tail 5          # журнал сервера (JSON)
```

Браузер: <http://localhost:8081> — тот же сценарий, что в Compose; <http://localhost:8081/docs>.

Ещё команды:

```powershell
# метрики: проброс порта сервиса на компьютер. port-forward занимает окно до Ctrl+C,
# поэтому запрос — во ВТОРОМ окне PowerShell. Первая строка — чтобы кириллица в # HELP не превратилась в «кракозябры»
kubectl port-forward -n beri svc/beri-server 3300:3000                    # окно 1
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8                  # окно 2
curl.exe -s http://localhost:3300/metrics | Select-String beri_events_total  # окно 2

# сервер переживает удаление пода: Deployment создаёт новый, данные на PVC остаются
kubectl delete pod -n beri -l app.kubernetes.io/name=beri-server
kubectl get pods -n beri -w                                 # Ctrl+C, когда новый под 1/1 Running

# вернуть демо-данные
kubectl exec -n beri deploy/beri-server -- npm run db:seed

# после изменения кода: пересобрать, загрузить, перезапустить
docker compose -f deploy/docker-compose.yml build
kind load docker-image beri-server:local beri-client:local --name beri
kubectl rollout restart deployment/beri-server deployment/beri-client -n beri
```

Удаление:

```powershell
kubectl delete -k deploy/k8s            # объекты курсовой, включая PVC с данными
kind delete cluster --name beri         # весь кластер
kubectl config get-contexts             # после удаления beri текущего контекста нет (столбец CURRENT пуст)
kubectl config use-context kind-rsiot   # вернуть нужный кластер
docker start rsiot-control-plane        # если останавливали его в начале раздела 2
```

После каждой пересборки `kind load` загружает образы заново («not yet present on node»), даже если слои взяты из кэша: Docker Desktop добавляет к образу аттестацию сборки, и идентификатор списка манифестов меняется. Это нормально.

## 3. Скриншоты для ПЗ (в `Kursovoi\screenshots\`)

1. `docker compose -f deploy/docker-compose.yml ps` — оба сервиса `healthy` (в узком окне столбцы переносятся; компактнее: `docker compose -f deploy/docker-compose.yml ps --format "table {{.Name}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"`).
2. Браузер <http://localhost:8080> — каталог с фото (адрес виден).
3. `kubectl get all -n beri` и `kubectl get pvc,ingress -n beri`.
4. Браузер <http://localhost:8081> — каталог через Ingress; желательно ещё админ-раздел после модерации.
5. По желанию: `kubectl logs … -c prepare` (миграции в initContainer) и вывод `/metrics` (бонус «наблюдаемость»).

## 4. Если что-то не так

| Признак | Причина и что делать |
|---|---|
| `required variable JWT_SECRET is missing a value` | нет `deploy\.env` или пустой `JWT_SECRET` — шаг 1 |
| `ports are not available` / `bind: … 8080` | порт занят: другой `BERI_PORT` в `deploy\.env` (для kind — `hostPort` в `kind-config.yaml` и `CORS_ORIGIN` в ConfigMap) |
| под `ErrImageNeverPull` | образ не загружен в kind — шаг 2.2 |
| `kind load` падает с `content digest … not found` | особенность Docker Desktop с хранилищем containerd: `docker save beri-server:local -o beri-server.tar`, затем `kind load image-archive beri-server.tar --name beri` (так же для клиента) |
| под `CreateContainerConfigError` | нет Secret `beri-secrets` — шаг 2.3; под запустится сам |
| `Init:CrashLoopBackOff` | ошибка миграций или seed: `kubectl logs -n beri deploy/beri-server -c prepare` |
| `apply -k`: `failed calling webhook "validate.nginx.ingress.kubernetes.io"` | контроллер Ingress ещё не готов — повторить `kubectl wait` из шага 2.1 и `apply -k` |
| 404 от nginx на <http://localhost:8081> | не установлен ingress-nginx или Ingress не создан: `kubectl get pods -n ingress-nginx`, `kubectl get ingress -n beri` |
| фото больше 1 МБ — ошибка 413 | проверить `client_max_body_size` (nginx клиента) и аннотацию `proxy-body-size` в `k8s/ingress.yaml` |

## 5. Ограничения

- **SQLite.** База — один файл на томе, поэтому сервер работает в одной реплике со стратегией `Recreate`: при обновлении старый под останавливается до запуска нового (короткий простой). Для нескольких реплик нужен PostgreSQL. Подробно — комментарий в `k8s/server.yaml`.
- **ingress-nginx** официально выведен из поддержки в марте 2026 года (обновлений безопасности больше не будет). Для локального учебного кластера это допустимо; в рабочей системе — другой контроллер или Gateway API.
- **Образ сервера крупный**: в нём Prisma CLI (нужен для `migrate deploy` при старте). Альтернатива — отдельный образ для миграций.
- Без HTTPS: приложение доступно только с этого компьютера (`127.0.0.1`).
