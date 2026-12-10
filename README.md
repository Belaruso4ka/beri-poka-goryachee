# Бери, пока горячее — курсовая работа

Платформа бесплатных объявлений с поиском и месседжингом. Курсовая работа по дисциплине «Веб-технологии», вариант 08, БрГТУ.

Сейчас готов сервер (этапы 2–3): регистрация с именем, роли и блокировка пользователей, публичный каталог с фильтрами, «Мои объявления», профиль, категории для администратора, фотографии объявлений (загрузка, галерея, очистка неприкреплённых), диалоги с непрочитанными, жалобы и модерация, похожие объявления, helmet, журнал pino, `/api/health` — 34 эндпоинта. Клиент пока работает с «Моими объявлениями»; каталог, фото, чаты и модерация в браузере появятся на этапах 4–5. Полная инструкция «запуск с нуля» — на этапе 8.

## Структура

```text
src/
├── server/        REST API: Express 5, Prisma 7 + SQLite, JWT
├── client/        SPA: React 19, Vite 8, React Router 7, Redux Toolkit + RTK Query
├── db/            схема Prisma, миграции, демо-данные (seed)
├── package.json   общий файл npm workspaces: одна установка для server и client
└── README.md
```

Зависимости обеих частей ставятся одной командой из папки `src` и лежат в общей папке `src/node_modules` (npm workspaces). Файлы базы `db/dev.db` и `db/test.db` создаются миграциями и в git не попадают.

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
| `npm run lint` | ESLint для server и client |
| `npm run build` | production-сборка клиента в `client/dist` |

Миграцию с именем создают так: `npm run db:migrate -w server -- --name <имя>`, затем `npm run db:generate`.

## Демо-пользователи (после `db:setup`)

| Email | Пароль | Роль | Особенность |
|---|---|---|---|
| anna@example.com | anna12345 | user | Анна, Брест |
| boris@example.com | boris12345 | user | Борис, Брест; его объявление № 18 заблокировано |
| admin@example.com | admin12345 | admin | администратор |
| viktor@example.com | viktor12345 | user | заблокирован: вход даёт 403, его объявления скрыты |

Демо-данные также содержат 50 SVG-фотографий (у объявлений № 1–6 — галереи из трёх), 3 диалога (у Анны и у Бориса по одному непрочитанному сообщению) и 4 жалобы: две открытые в очереди администратора, одна удовлетворённая (№ 18 заблокировано) и одна отклонённая. Фотографии лежат в `server/uploads` (в git не попадают): seed каждый раз создаёт их заново.

Готовые запросы ко всем эндпоинтам — `server/requests.http` (расширение VS Code REST Client), в том числе сценарий приёмки «публикация → жалоба → модерация» (запросы 55–68). Документация — Swagger UI на `/docs`.
