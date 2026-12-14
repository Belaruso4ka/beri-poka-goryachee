# Бери, пока горячее — курсовая работа

Платформа бесплатных объявлений с поиском и месседжингом. Курсовая работа по дисциплине «Веб-технологии», вариант 08, БрГТУ.

Сейчас готов сервер (этапы 2–3): регистрация с именем, роли и блокировка пользователей, публичный каталог с фильтрами, «Мои объявления», профиль, категории для администратора, фотографии объявлений (загрузка, галерея, очистка неприкреплённых), диалоги с непрочитанными, жалобы и модерация, похожие объявления, helmet, журнал pino, `/api/health` — 34 эндпоинта. Клиент (этап 4): публичный каталог с поиском, фильтрами и сортировкой, карточка объявления с галереей и похожими, форма объявления с загрузкой и сжатием фото, «Мои объявления» с быстрой сменой состояния, профиль и смена пароля, проверка роли для админ-раздела. Клиент (этап 5): «Написать продавцу» и диалоги с опросом (лента раз в 5 с, список и счётчик непрочитанных в шапке раз в 15 с, «Показать ранние», отметка «прочитано»), окно жалобы, админ-раздел `/admin` с вкладками «Жалобы», «Объявления», «Пользователи», «Категории». Сценарий приёмки «публикация → жалоба → модерация» проходит в браузере. Тесты (этап 6): сервер — Jest, клиент — Vitest, сквозные — Playwright (раздел «Тесты» ниже). Развёртывание (этап 7): Docker Compose и Kubernetes (kind), метрики Prometheus на `/metrics` (раздел «Docker и Kubernetes» ниже). Полная инструкция «запуск с нуля» — на этапе 8.

## Структура

```text
src/
├── server/        REST API: Express 5, Prisma 7 + SQLite, JWT
├── client/        SPA: React 19, Vite 8, React Router 7, Redux Toolkit + RTK Query
├── db/            схема Prisma, миграции, демо-данные (seed)
├── e2e/           сквозные тесты в браузере: Playwright
├── deploy/        Dockerfile сервера и клиента, docker-compose.yml, kind и манифесты Kubernetes
├── package.json   общий файл npm workspaces: одна установка для server, client и e2e
└── README.md
```

Зависимости всех частей ставятся одной командой из папки `src` и лежат в общей папке `src/node_modules` (npm workspaces). Файлы базы `db/dev.db`, `db/test.db` и `db/e2e.db` создаются миграциями и в git не попадают.

## Запуск (PowerShell)

Нужен Node.js 22.12 или новее (`node -v`). Все команды выполняются из папки `src`.

```powershell
npm install                                   # зависимости server и client, генерация Prisma Client

Copy-Item server\.env.example server\.env     # один раз; вписать в JWT_SECRET случайную строку от 32 символов
Copy-Item client\.env.example client\.env     # один раз; VITE_API_URL=http://localhost:3000/api

npm run db:setup                              # миграции (создают db\dev.db) и демо-данные
npm run dev:server                            # API: http://localhost:3000/api, Swagger UI: http://localhost:3000/docs
```

Сгенерировать секрет: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

Клиент — во втором окне терминала:

```powershell
npm run dev:client                            # http://localhost:5173
```

Сервер разрешает CORS только для `localhost:5173` и `127.0.0.1:5173`, поэтому клиент запускается строго на порту 5173.

## Команды

| Команда (из `src`) | Что делает |
|---|---|
| `npm run db:setup` | применяет миграции и заполняет базу демо-данными |
| `npm run db:deploy` | только применяет миграции (`prisma migrate deploy`) |
| `npm run db:seed` | возвращает демо-данные к исходному набору |
| `npm run db:migrate` | `prisma migrate dev`: новая миграция после изменения `db/schema.prisma` |
| `npm run db:generate` | `prisma generate`: Prisma Client по текущей схеме (Prisma 7 после `migrate dev` его не обновляет; `npm install` тоже запускает генерацию) |
| `npm test` | тесты сервера (Jest + supertest, отдельная база `db/test.db`) и клиента (Vitest) |
| `npm run test:e2e` | сквозные тесты в браузере (Playwright): сценарий приёмки и проверки доступа |
| `npm run test:all` | все тесты подряд: `npm test`, затем `npm run test:e2e` |
| `npm run test:coverage` | тесты сервера и клиента с отчётом о покрытии кода |
| `npm run lint` | ESLint для server, client и e2e |
| `npm run build` | production-сборка клиента в `client/dist` |

Миграцию с именем создают так: `npm run db:migrate -w server -- --name <имя>`, затем `npm run db:generate`.

## Тесты

Все команды — из папки `src`; запущенный dev-сервер тестам не мешает.

```powershell
npm test                          # Jest (сервер) + Vitest (клиент)
npx playwright install chromium   # один раз: браузер для e2e (~150–200 МБ)
npm run test:e2e                  # Playwright: сценарий приёмки в двух окнах браузера + проверки доступа
npm run test:all                  # всё подряд
npm run test:coverage             # покрытие: server/coverage/index.html и client/coverage/index.html
```

- **Сервер (Jest + supertest):** база `db/test.db` пересоздаётся миграциями перед каждым прогоном, фото — во временном каталоге системы. Наборы покрывают все 34 эндпоинта: коды ответов, матрицу прав (гость — 401, заблокированный — 403, пользователь на операциях администратора — 403), ограничение частоты входа (429), ошибки 413, 500 и 503.
- **Клиент (Vitest + Testing Library, jsdom):** правила форм, параметры фильтров в адресе, формат сообщений, состояние входа, компоненты `RequireRole`, `CatalogFilters`, `AdCard`, окно жалобы.
- **Сквозные (Playwright, папка `e2e`):** Playwright сам запускает сервер на порту **3100** и production-сборку клиента (`vite build` + `vite preview`) на порту **5174**, поэтому dev-сервер на 3000 и 5173 не мешает и не используется. База `db/e2e.db` пересоздаётся (миграции + seed) перед каждым прогоном, фото — во временном каталоге `beri-e2e-uploads`. CORS для порта 5174 задаётся серверу e2e переменной `CORS_ORIGIN`, адрес API клиенту — `VITE_API_URL`; код и `.env` не меняются. Отчёт после прогона: `npx playwright show-report e2e\playwright-report`.
- Вместо скачанного Chromium можно взять установленный браузер: `$env:E2E_CHANNEL='chrome'; npm run test:e2e` (или `msedge`).
- Отчёты покрытия и Playwright, сборка клиента для e2e (`e2e/.client-dist`) в git не попадают.

## Docker и Kubernetes

Пошагово, с проверками и удалением — `deploy/README.md`. Коротко (из папки `src`, нужен Docker Desktop):

```powershell
Copy-Item deploy\.env.example deploy\.env                    # вписать JWT_SECRET (от 32 символов)
docker compose -f deploy/docker-compose.yml up -d --build      # http://localhost:8080
```

- **Docker Compose:** два контейнера — сервер (Node.js 22, не root) и клиент (nginx). Приложение открывается по одному адресу: nginx клиента отдаёт SPA и проксирует `/api`, `/uploads`, `/docs` на сервер. База и фото — на именованных томах. При старте сервер применяет миграции (`prisma migrate deploy`), демо-данные загружаются только в новую базу (`SEED_DEMO=true`).
- **Kubernetes (kind, кластер `beri`):** манифесты в `deploy/k8s` — Deployment и Service сервера и клиента, Ingress (ingress-nginx) на <http://localhost:8081>, ConfigMap, Secret (создаётся командой, в git не хранится), PVC для базы и фото; миграции и демо-данные — initContainer. Сервер — одна реплика со стратегией `Recreate`: SQLite — один файл.
- **Метрики:** `GET /metrics` на сервере (prom-client): стандартные метрики Node.js, время запросов по шаблонам маршрутов, счётчик ключевых событий `beri_events_total`. Через nginx и Ingress наружу не публикуется.

## Демо-пользователи (после `db:setup`)

| Email | Пароль | Роль | Особенность |
|---|---|---|---|
| anna@example.com | anna12345 | user | Анна, Брест |
| boris@example.com | boris12345 | user | Борис, Брест; его объявление № 18 заблокировано |
| admin@example.com | admin12345 | admin | администратор |
| viktor@example.com | viktor12345 | user | заблокирован: вход даёт 403, его объявления скрыты |

Демо-данные также содержат 50 SVG-фотографий (у объявлений № 1–6 — галереи из трёх), 3 диалога (у Анны и у Бориса по одному непрочитанному сообщению) и 4 жалобы: две открытые в очереди администратора, одна удовлетворённая (№ 18 заблокировано) и одна отклонённая. Фотографии лежат в `server/uploads` (в git не попадают): seed каждый раз создаёт их заново.

Готовые запросы ко всем эндпоинтам — `server/requests.http` (расширение VS Code REST Client), в том числе сценарий приёмки «публикация → жалоба → модерация» (запросы 55–68). Документация — Swagger UI на `/docs`.
