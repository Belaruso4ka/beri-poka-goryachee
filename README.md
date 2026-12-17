# Бери, пока горячее — платформа бесплатных объявлений

[![CI](https://github.com/Belaruso4ka/beri-poka-goryachee/actions/workflows/ci.yml/badge.svg)](https://github.com/Belaruso4ka/beri-poka-goryachee/actions/workflows/ci.yml)

**Репозиторий:** https://github.com/Belaruso4ka/beri-poka-goryachee

Курсовая работа по дисциплине «Веб-технологии», вариант 08 «Объявки „Бери, пока горячее“»: платформа бесплатных объявлений с поиском и месседжингом. БрГТУ, группа АС-65, М. С. Кисель.

Fullstack-приложение: REST API (Express 5, Prisma 7, SQLite, JWT), SPA (React 19, Vite 8, React Router 7, Redux Toolkit + RTK Query), демо-данные, автотесты (Jest, Vitest, Playwright), Docker Compose и Kubernetes. Пользователь публикует объявления с фотографиями, ищет по каталогу с фильтрами, переписывается с продавцом и жалуется на объявление; администратор рассматривает жалобы, блокирует объявления и пользователей, ведёт категории.

Этот файл — инструкция запуска с нуля. Все команды — для PowerShell (Windows PowerShell 5.1 или PowerShell 7) и выполняются **из корня проекта** (в архиве и на диске — папка `project`), если не сказано иное.

## 1. Требования к окружению

| Что | Версия | Зачем | Проверка |
|---|---|---|---|
| Node.js | **22.12 или новее** (LTS 22 или 24; разработка — на Node.js 24) | сервер, сборка клиента, тесты | `node -v` |
| npm | входит в Node.js (npm 10 или 11) | установка пакетов, команды проекта | `npm -v` |
| Windows + PowerShell | Windows 10/11, PowerShell 5.1 или 7 | команды этого файла | `$PSVersionTable.PSVersion` |
| Браузер | актуальный Chrome, Edge или Firefox | клиент | — |
| Интернет | на время установки | npm-пакеты, движок миграций Prisma, готовая сборка `better-sqlite3`; для e2e — браузер Chromium | — |
| Свободные порты | 3000 и 5173; для e2e — 3100 и 5174 | сервер и клиент | раздел 12 |

Необязательно: VS Code с расширением REST Client (файл `server/requests.http`); Docker Desktop с Docker Compose v2 (порт 8080) и kind + kubectl (порт 8081) — раздел 8.

Сервер, базу и тесты отдельно ставить не нужно: SQLite — это файл `db/dev.db`, его создают миграции. Архив лучше распаковать в папку без пробелов и кириллицы в пути, например `C:\Temp\check`.

Если PowerShell отвечает «npm.ps1 cannot be loaded because running scripts is disabled» — раздел 12, первая строка.

## 2. Быстрый старт

```powershell
cd C:\Temp\check\KiselMS_AC-65_variant_08\project   # своя папка с проектом
npm ci                 # зависимости сервера, клиента и тестов
npm run setup          # server\.env и client\.env, миграции, демо-данные
npm run dev:server     # окно 1: API http://localhost:3000/api, Swagger UI http://localhost:3000/docs
```

Во втором окне PowerShell, тоже из корня проекта:

```powershell
npm run dev:client     # окно 2: клиент http://localhost:5173
```

Открыть <http://localhost:5173> и войти, например, как `anna@example.com` / `anna12345` или `admin@example.com` / `admin12345` (раздел 4). Подробно каждый шаг — раздел 3.

## 3. Установка и запуск по шагам

### 3.1 Зависимости

```powershell
npm ci
```

Ставит пакеты сервера, клиента и e2e-тестов одной командой (npm workspaces) в общую папку `node_modules` в корне проекта точно по `package-lock.json`. Во время установки выполняются скрипты пакетов, они разрешены полем `allowScripts` в `package.json`: скачивается движок миграций Prisma, ставится готовая сборка `better-sqlite3` (драйвер SQLite) и генерируется Prisma Client (`prisma generate`). Установка занимает несколько минут и заканчивается строкой `added … packages`; предупреждения `npm warn deprecated …` на работу не влияют.

`npm install` тоже подходит, но может обновить `package-lock.json`; для запуска с нуля надёжнее `npm ci`.

### 3.2 Переменные окружения (.env)

```powershell
npm run env:init
```

Команда входит в `npm run setup`. Она создаёт из образцов два файла, если их ещё нет (готовые файлы не меняет):

- `server\.env` — копия `server\.env.example`, в которую сразу вписан случайный `JWT_SECRET` (64 шестнадцатеричных символа);
- `client\.env` — копия `client\.env.example`.

Файлы `.env` в git и в архив не попадают; в архиве — только образцы `.env.example`.

| Файл | Переменная | Значение по умолчанию | Смысл |
|---|---|---|---|
| `server\.env` | `PORT` | `3000` | порт API |
| | `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | адреса клиента, которым браузер разрешает обращаться к API |
| | `DATABASE_URL` | `file:../db/dev.db` | файл базы SQLite (путь от папки `server`) |
| | `JWT_SECRET` | создаёт `env:init` | секрет подписи токенов, **не короче 32 символов**; без него сервер не запускается |
| | `JWT_EXPIRES_IN` | `1h` | срок действия токена |
| | `UPLOADS_DIR` | `server\uploads` | каталог фотографий (закомментирован — используется значение по умолчанию) |
| | `TRUST_PROXY` | `0` | сколько прокси перед сервером (1 — в Docker и Kubernetes) |
| | `LOG_LEVEL` | `info` | уровень журнала pino |
| `client\.env` | `VITE_API_URL` | `http://localhost:3000/api` | адрес API для клиента |

Вручную, без `env:init`:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # вывод вписать после JWT_SECRET= в server\.env
notepad server\.env
```

### 3.3 База данных: миграции и демо-данные

```powershell
npm run db:setup
```

Тоже входит в `npm run setup`: `prisma migrate deploy` создаёт `db\dev.db` и применяет три миграции из `db\migrations`, затем `db\seed.js` заполняет базу демо-данными и создаёт SVG-фотографии в `server\uploads`. Последняя строка вывода:

```text
Категорий: 7, пользователей: 4, объявлений: 38 (заблокировано: 1), фото: 50, диалогов: 3 (сообщений: 9), жалоб: 4 (открытых: 2)
```

Если Prisma выводит рамку `Update available 7.10.1 -> 8.…`, это только совет: проект рассчитан на Prisma 7, обновлять не нужно.

Вернуть демо-данные к исходному виду (всё созданное в приложении удаляется): `npm run db:seed`. Пересоздать базу целиком: остановить сервер, `Remove-Item db\dev.db`, затем `npm run db:setup`.

### 3.4 Сервер

```powershell
npm run dev:server
```

Сервер запускается через nodemon (перезапуск при изменении кода) и пишет журнал в терминал. Первая строка журнала: `API: http://localhost:3000/api, Swagger UI: http://localhost:3000/docs`. Остановить — Ctrl+C.

| Адрес | Что там |
|---|---|
| <http://localhost:3000/api> | REST API: 34 операции |
| <http://localhost:3000/api/health> | проверка работоспособности: `{"status":"ok","db":"ok",…}` |
| <http://localhost:3000/docs> | Swagger UI (документация с кнопкой «Try it out») |
| <http://localhost:3000/openapi.json> | спецификация OpenAPI |
| <http://localhost:3000/metrics> | метрики Prometheus |
| `http://localhost:3000/uploads/<файл>` | фотографии объявлений |

Проверка из другого окна: `Invoke-RestMethod http://localhost:3000/api/health` — в ответе `status : ok` и `db : ok`.

### 3.5 Клиент

```powershell
npm run dev:client
```

Vite выводит `Local: http://localhost:5173/`. Клиент работает только на порту 5173: CORS сервера разрешает именно этот адрес, поэтому при занятом порте Vite останавливается с ошибкой, а не переходит на другой порт.

Production-сборка клиента (необязательно): `npm run build` — результат в `client\dist`.

## 4. Демо-пользователи

| Email | Пароль | Роль | Особенность |
|---|---|---|---|
| anna@example.com | anna12345 | user | Анна, Брест |
| boris@example.com | boris12345 | user | Борис, Брест; его объявление № 18 заблокировано |
| admin@example.com | admin12345 | admin | администратор: пункт «Админ» в шапке |
| viktor@example.com | viktor12345 | user | заблокирован: вход даёт 403, его объявления скрыты |

Кроме пользователей, в демо-данных 7 категорий, 38 объявлений (у № 1–6 по три фото), 3 диалога (у Анны и у Бориса по одному непрочитанному сообщению) и 4 жалобы: две открытые в очереди администратора, одна удовлетворённая (объявление № 18 заблокировано) и одна отклонённая. Пароли в базе хранятся только в виде хеша bcrypt.

## 5. Ключевой сценарий в браузере: публикация → жалоба → модерация

1. Войти как `anna@example.com`, «Подать объявление»: заголовок, категория, цена, фото — «Опубликовать». Объявление появляется в каталоге.
2. Выйти, войти как `boris@example.com`, найти объявление Анны поиском, открыть, «Пожаловаться» — выбрать причину и отправить.
3. Выйти, войти как `admin@example.com`, «Админ» → вкладка «Жалобы»: у жалобы — «Заблокировать объявление» с причиной.
4. Объявление пропадает из каталога; Анна в «Моих объявлениях» видит его заблокированным с причиной.

Тот же сценарий проверяет автотест Playwright (раздел 6), а через API — запросы 55–68 в `server\requests.http`.

## 6. Тесты

```powershell
npm test                          # Jest (сервер) + Vitest (клиент)
npx playwright install chromium   # один раз: браузер для e2e (Chrome for Testing, ~150–200 МБ)
npm run test:e2e                  # Playwright: сценарий приёмки в двух окнах браузера + проверки доступа
npm run test:all                  # всё подряд: npm test, затем npm run test:e2e
npm run test:coverage             # покрытие кода сервера и клиента
npm run lint                      # ESLint для server, client и e2e
```

На момент сдачи: Jest — 209 тестов в 15 наборах, Vitest — 106 тестов в 15 файлах, Playwright — 4 теста. Запущенный dev-сервер тестам не мешает: у них свои базы и порты.

- **Сервер — Jest + supertest** (`server\tests`). Отдельная база `db\test.db` пересоздаётся миграциями перед каждым прогоном, фото — во временном каталоге системы. Проверены все 34 эндпоинта: коды ответов, матрица прав (гость — 401, заблокированный — 403, пользователь на операциях администратора — 403), ограничение частоты входа (429), ошибки 413, 500 и 503, метрики, совпадение `server\openapi.yaml` с кодом.
- **Клиент — Vitest + Testing Library** (jsdom; файлы `*.test.js(x)` рядом с кодом в `client\src`): правила форм, параметры фильтров в адресе, состояние входа, компоненты `RequireRole`, `CatalogFilters`, `AdCard`, окно жалобы. `client\.env` для тестов не нужен.
- **Сквозные — Playwright** (`e2e`). Playwright сам запускает сервер на порту **3100** с отдельной базой `db\e2e.db` (миграции и демо-данные заново перед каждым прогоном) и production-сборку клиента на порту **5174**. Код и `.env` не меняются: адреса передаются переменными окружения. Отчёт после прогона: `npx playwright show-report e2e\playwright-report`. Вместо скачанного Chromium можно взять установленный браузер: `$env:E2E_CHANNEL='chrome'; npm run test:e2e` (или `msedge`).
- **Покрытие:** отчёты `server\coverage\index.html` и `client\coverage\index.html`.

## 7. Документация API

- **Swagger UI** — <http://localhost:3000/docs> при запущенном сервере. Токен: выполнить `POST /api/auth/login` (например, `anna@example.com` / `anna12345`), скопировать `token` из ответа, нажать Authorize.
- **`server\openapi.yaml`** — та же спецификация OpenAPI 3 файлом, без запуска сервера (открывается в Swagger Editor, Postman, IDE). Файл создаётся командой `npm run openapi` из кода (`server\src\docs\swagger.js` и комментарии `@openapi` над маршрутами); тест `server\tests\openapi.test.js` падает, если файл устарел.
- **`server\requests.http`** — 91 готовый запрос ко всем эндпоинтам для VS Code REST Client, в том числе сценарий приёмки (запросы 55–68). Токены подставляются из ответов на вход автоматически.

## 8. Docker и Kubernetes (необязательно)

Пошагово, с проверками, скриншотами для отчёта и удалением — **[deploy/README.md](deploy/README.md)**. Коротко (Docker Desktop запущен):

```powershell
Copy-Item deploy\.env.example deploy\.env
$secret = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
(Get-Content deploy\.env) -replace '^JWT_SECRET=.*', "JWT_SECRET=$secret" | Set-Content deploy\.env
docker compose -f deploy/docker-compose.yml up -d --build     # http://localhost:8080
```

- **Docker Compose:** сервер (Node.js 22, не root) и клиент (nginx, проксирует `/api`, `/uploads`, `/docs` на сервер); база и фото — на именованных томах; миграции применяются при старте контейнера, демо-данные — только в новую базу.
- **Kubernetes (kind, кластер `beri`):** манифесты `deploy\k8s` — Namespace, ConfigMap, Secret (создаётся командой), PVC ×2, Deployment и Service сервера и клиента, Ingress (ingress-nginx) на <http://localhost:8081>; миграции — initContainer. Сервер — одна реплика со стратегией `Recreate`: SQLite — один файл.

## 9. CI (GitHub Actions)

Файл `.github\workflows\ci.yml`; запускается на каждый push и pull request, результат — значок в начале этого файла и вкладка Actions репозитория.

1. **Линт и тесты** (Ubuntu, Node.js 24): `npm ci` → `npm run lint` → Jest → Vitest → `npx playwright install --with-deps chromium` → Playwright. При падении HTML-отчёт Playwright и след (trace) прикрепляются к прогону как артефакт `playwright-report`.
2. **Образы Docker** (после успешных тестов): `docker build` образов сервера и клиента, запуск обоих в Docker Compose до состояния healthy и проверка через <http://localhost:8080>: `/api/health`, SPA, каталог с демо-данными, Swagger UI. Образы никуда не публикуются.

## 10. Все команды

| Команда (из корня проекта) | Что делает |
|---|---|
| `npm ci` | зависимости точно по `package-lock.json` |
| `npm run setup` | `env:init` + `db:setup`: всё для первого запуска |
| `npm run env:init` | создать `server\.env` (со случайным `JWT_SECRET`) и `client\.env`, если их нет |
| `npm run db:setup` | миграции (`prisma migrate deploy`) и демо-данные |
| `npm run db:deploy` | только миграции |
| `npm run db:seed` | вернуть демо-данные к исходному набору |
| `npm run db:migrate -w server -- --name <имя>` | новая миграция после изменения `db\schema.prisma` (разработка), затем `npm run db:generate` |
| `npm run db:generate` | `prisma generate`: Prisma Client по текущей схеме |
| `npm run dev:server` | сервер API на 3000 с перезапуском при изменении кода |
| `npm run dev:client` | клиент Vite на 5173 |
| `npm run build` | production-сборка клиента в `client\dist` |
| `npm test` | Jest + Vitest |
| `npm run test:e2e` | Playwright |
| `npm run test:all` | все тесты подряд |
| `npm run test:coverage` | покрытие сервера и клиента |
| `npm run lint` | ESLint |
| `npm run openapi` | выгрузить `server\openapi.yaml` из кода |

## 11. Структура проекта

```text
project/
├── .github/workflows/ci.yml   CI: линт, тесты, сборка и проверка образов
├── server/                    REST API: Express 5, Prisma 7 + SQLite, JWT
│   ├── src/                   app.js (порядок обработки запроса), server.js (запуск), config.js (.env)
│   │   ├── routes/            маршруты и комментарии @openapi
│   │   ├── controllers/       разбор запроса и ответ
│   │   ├── services/          правила предметной области и запросы Prisma
│   │   ├── schemas/           проверка входных данных (zod)
│   │   ├── middleware/        аутентификация, загрузка файлов, обработка ошибок
│   │   ├── docs/swagger.js    спецификация OpenAPI
│   │   └── logger.js, metrics.js, errors.js, db.js
│   ├── tests/                 Jest + supertest
│   ├── scripts/               openapi.js (выгрузка openapi.yaml), init-env.js (создание .env)
│   ├── openapi.yaml           спецификация OpenAPI 3 файлом
│   ├── requests.http          запросы для VS Code REST Client
│   └── prisma.config.js, .env.example
├── client/                    SPA: React 19, Vite 8, React Router 7, Redux Toolkit + RTK Query
│   ├── src/
│   │   ├── api/               RTK Query: все запросы к API
│   │   ├── app/store.js       хранилище Redux
│   │   ├── features/          ads, auth, chats, moderation, admin, profile, notifications
│   │   ├── components/        каркас страницы, поля форм, пагинация, окна подтверждения
│   │   └── App.jsx            маршруты
│   └── vite.config.js, .env.example
├── db/                        schema.prisma, migrations/, seed.js, seed-data.json (базы *.db — после db:setup)
├── e2e/                       Playwright: playwright.config.js, tests/, scripts/prepare-db.js
├── deploy/                    Dockerfile сервера и клиента, docker-compose.yml, nginx/, kind-config.yaml, k8s/, README.md
└── package.json, package-lock.json   общие для server, client и e2e (npm workspaces)
```

Не входят в архив и в git, создаются командами: `node_modules`, файлы `.env`, базы `db\*.db`, фото `server\uploads`, сборки `client\dist` и `e2e\.client-dist`, отчёты `coverage`, `playwright-report`, `test-results`.

## 12. Частые проблемы

| Признак | Причина и решение |
|---|---|
| `npm.ps1 cannot be loaded because running scripts is disabled on this system` | политика выполнения PowerShell запрещает скрипты. Разрешить для своей учётной записи: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` — или вызывать `npm.cmd` вместо `npm` |
| `npm ci` падает с `EPERM` / `EBUSY` | файлы в `node_modules` заняты запущенным сервером, клиентом или редактором — остановить их (Ctrl+C) и повторить |
| при установке `Failed to fetch … binaries.prisma.sh` | нет доступа к серверу Prisma (интернет, прокси, файрвол) — нужен интернет на время `npm ci` |
| `better-sqlite3`: `was compiled against a different Node.js version` | Node.js сменили после установки — `npm rebuild better-sqlite3` или удалить `node_modules` и снова `npm ci` |
| `npm warn allow-scripts …` (npm 11) | npm перечисляет пакеты со скриптами установки, не указанные в `allowScripts`; установка продолжается. Свои пакеты проекта указаны в `package.json` |
| `JWT_SECRET не задан или короче 32 символов` | нет `server\.env` или секрет короткий — `npm run env:init` (раздел 3.2) |
| `server/.env уже есть, но JWT_SECRET в нём пуст…` | файл создан вручную без секрета — вписать секрет или удалить `server\.env` и повторить `npm run setup` |
| `Port 5173 is already in use` или `EADDRINUSE … 3000` | порт занят (часто — прежний запуск в другом окне). Кто занял: `Get-NetTCPConnection -LocalPort 3000, 5173 -State Listen -ErrorAction SilentlyContinue`; закрыть то окно |
| в клиенте «Сервер недоступен. Проверьте, что API запущен…» или ошибка CORS в консоли браузера | сервер не запущен, клиент открыт не на `http://localhost:5173` или неверный `VITE_API_URL` в `client\.env`. После правки `.env` перезапустить `npm run dev:client` |
| вход отвечает 429 | больше 20 запросов входа и регистрации (вместе) за 15 минут с одного адреса; подождать или перезапустить сервер (счётчик хранится в памяти) |
| «Сессия истекла, войдите снова» | токен действует 1 ч — войти снова |
| «Сессия истекла» сразу при первом открытии клиента | в браузере остался вход от другого запуска проекта на `localhost:5173`: его токен подписан другим `JWT_SECRET`, сервер отвечает 401, клиент сам выходит. Войти заново |
| в журнале сервера вместо русских букв `╨ó╨ò…` | консоль Windows показывает UTF-8 в кодировке OEM 866; в базе данные верные. Перед запуском сервера в том же окне: `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8` |
| `npm run test:e2e`: `Executable doesn't exist …` | не скачан браузер — `npx playwright install chromium` (или `$env:E2E_CHANNEL='chrome'`) |
| `npm run test:e2e`: порт 3100 или 5174 `is already used` | остался процесс прошлого прогона — закрыть его; e2e намеренно не подключается к чужому серверу |
| у демо-объявлений не отображаются фото | удалена папка `server\uploads` — SVG-фото создаёт seed: `npm run db:seed` (демо-данные вернутся к исходным) |
