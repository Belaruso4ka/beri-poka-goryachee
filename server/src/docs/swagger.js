import swaggerJSDoc from 'swagger-jsdoc';
import { AD_STATUSES, MAX_AD_PHOTOS, MAX_PRICE, MODERATION_STATUSES } from '../schemas/ads.js';
import { COMPLAINT_REASONS, COMPLAINT_STATUSES, DECISIONS } from '../schemas/moderation.js';
import { ROLES } from '../schemas/users.js';

// Описание API в формате OpenAPI 3: схемы данных — здесь, пути — в JSDoc-комментариях @openapi над маршрутами.
// Перечисления берутся из тех же констант, что и проверка zod: документация не расходится с кодом

// Поля, которые клиент передаёт при создании и изменении объявления; те же правила, что в schemas/ads.js
const adEditableFields = {
  title: { type: 'string', minLength: 3, maxLength: 100, example: 'Велосипед Stels Navigator 500' },
  categoryId: { type: 'integer', minimum: 1, example: 3 },
  price: { type: 'integer', minimum: 0, maximum: MAX_PRICE, example: 320, description: '0 — отдаю даром' },
  status: { $ref: '#/components/schemas/AdStatus' },
  city: { type: 'string', minLength: 2, maxLength: 50, example: 'Брест', description: 'Первая буква приводится к заглавной' },
  description: { type: 'string', maxLength: 1000, default: '', example: 'Катался два сезона, весной заменил цепь.' },
  mediaIds: {
    type: 'array',
    maxItems: MAX_AD_PHOTOS,
    uniqueItems: true,
    items: { type: 'integer', minimum: 1 },
    example: [51],
    description: 'id загруженных (POST /api/uploads) своих фотографий в порядке показа, первая — обложка',
  },
};

// Поля объявления в ответах, общие для карточки и элемента списка. categoryId в ответе нет — вместо него
// вложенный объект category; описание и галерея есть только в карточке
const adResponseFields = {
  title: adEditableFields.title,
  price: adEditableFields.price,
  status: adEditableFields.status,
  city: adEditableFields.city,
};

const idName = (exampleId, exampleName) => ({
  type: 'object',
  properties: { id: { type: 'integer', example: exampleId }, name: { type: 'string', example: exampleName } },
});
const coverUrl = { type: 'string', nullable: true, example: '/uploads/seed-1-0.svg', description: 'Адрес обложки; null — фотографий нет' };
const dateTime = { type: 'string', format: 'date-time' };

const userName = { type: 'string', minLength: 2, maxLength: 50, example: 'Анна' };
const userCity = { type: 'string', nullable: true, minLength: 2, maxLength: 50, example: 'Брест', description: 'Необязателен' };

function errorResponse(description, example) {
  return {
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' }, example } },
  };
}

function page(itemsRef, totalExample) {
  return {
    type: 'object',
    properties: {
      items: { type: 'array', items: { $ref: itemsRef } },
      total: { type: 'integer', description: 'Сколько записей подходит под фильтры всего', example: totalExample },
      limit: { type: 'integer', example: 20 },
      offset: { type: 'integer', example: 0 },
    },
  };
}

export const openapiSpec = swaggerJSDoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Бери, пока горячее — API объявлений',
      version: '0.10.0',
      description: 'REST API курсовой работы «Бери, пока горячее». Каталог, карточка объявления, категории '
        + 'и города открыты всем; остальные операции требуют токен: получите его в /api/auth/login '
        + '(например, anna@example.com / anna12345 или admin@example.com / admin12345) и нажмите Authorize. '
        + 'Присланный токен проверяется на любом маршруте: недействительный — 401, токен заблокированного пользователя — '
        + '403 с code ACCOUNT_BLOCKED.',
    },
    // Адрес относительный: «Try it out» обращается к тому же сайту, с которого открыт /docs —
    // и локально (порт 3000), и через nginx в Docker Compose, и через Ingress в Kubernetes
    servers: [{ url: '/' }],
    tags: [
      { name: 'Auth', description: 'Регистрация и вход' },
      { name: 'Users', description: 'Профиль; управление пользователями (администратор)' },
      { name: 'Categories', description: 'Справочник категорий' },
      { name: 'Ads', description: 'Каталог, объявления, похожие объявления' },
      { name: 'Uploads', description: 'Фотографии объявлений' },
      { name: 'Chats', description: 'Диалоги покупателя и продавца' },
      { name: 'Moderation', description: 'Жалобы и модерация объявлений' },
      { name: 'Health', description: 'Проверка работоспособности' },
    ],
    // Требование по умолчанию для всех операций. У открытых оно необязательное ([{}, bearerAuth]),
    // у регистрации, входа и /health снято (security: [])
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        Role: { type: 'string', enum: ROLES, default: 'user' },
        AdStatus: { type: 'string', enum: AD_STATUSES, default: 'active', description: 'Состояние сделки; меняет владелец' },
        ModerationStatus: { type: 'string', enum: MODERATION_STATUSES, description: 'Результат модерации; меняет администратор' },
        RegisterInput: {
          type: 'object',
          required: ['email', 'password', 'name'],
          additionalProperties: false,
          properties: {
            email: { type: 'string', format: 'email', example: 'vera@example.com' },
            password: { type: 'string', minLength: 8, description: 'От 8 символов, не больше 72 байт', example: 'vera12345' },
            name: { ...userName, example: 'Вера' },
            city: userCity,
          },
        },
        LoginInput: {
          type: 'object',
          required: ['email', 'password'],
          additionalProperties: false,
          properties: {
            email: { type: 'string', format: 'email', example: 'anna@example.com' },
            password: { type: 'string', example: 'anna12345' },
          },
        },
        OwnUser: {
          type: 'object',
          description: 'Пользователь, каким его видит он сам',
          properties: {
            id: { type: 'integer', example: 1 },
            email: { type: 'string', example: 'anna@example.com' },
            name: userName,
            city: userCity,
            role: { $ref: '#/components/schemas/Role' },
          },
        },
        AuthResult: {
          type: 'object',
          properties: {
            token: { type: 'string', description: 'JWT для заголовка Authorization: Bearer <token>, действует 1 ч' },
            user: { $ref: '#/components/schemas/OwnUser' },
          },
        },
        Profile: {
          allOf: [
            { $ref: '#/components/schemas/OwnUser' },
            { type: 'object', properties: { createdAt: { type: 'string', format: 'date-time' } } },
          ],
        },
        ProfilePatch: {
          type: 'object',
          additionalProperties: false,
          properties: { name: userName, city: { ...userCity, description: 'null или пустая строка — убрать город' } },
          example: { name: 'Анна', city: 'Брест' },
        },
        PasswordChange: {
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          additionalProperties: false,
          properties: {
            currentPassword: { type: 'string', example: 'anna12345' },
            newPassword: { type: 'string', minLength: 8, example: 'anna54321' },
          },
        },
        AdminUser: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 4 },
            email: { type: 'string', example: 'viktor@example.com' },
            name: { ...userName, example: 'Виктор' },
            city: { ...userCity, example: 'Минск' },
            role: { $ref: '#/components/schemas/Role' },
            isBlocked: { type: 'boolean', example: true },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        UserAdminPatch: {
          type: 'object',
          additionalProperties: false,
          minProperties: 1,
          properties: { isBlocked: { type: 'boolean' }, role: { $ref: '#/components/schemas/Role' } },
          example: { isBlocked: true },
        },
        UserList: page('#/components/schemas/AdminUser', 4),
        Category: {
          type: 'object',
          properties: { id: { type: 'integer', example: 3 }, name: { type: 'string', example: 'Велосипеды и самокаты' } },
        },
        CategoryInput: {
          type: 'object',
          required: ['name'],
          additionalProperties: false,
          properties: { name: { type: 'string', minLength: 2, maxLength: 50, example: 'Музыкальные инструменты' } },
        },
        AdOwner: {
          type: 'object',
          description: 'Продавец; email не раскрывается',
          properties: { id: { type: 'integer', example: 1 }, name: userName, city: userCity },
        },
        AdBase: {
          type: 'object',
          description: 'Поля, общие для карточки и элемента списка',
          properties: {
            id: { type: 'integer', example: 37 },
            ...adResponseFields,
            moderationStatus: { $ref: '#/components/schemas/ModerationStatus' },
            blockReason: { type: 'string', nullable: true, description: 'Причина блокировки; null у опубликованного' },
            createdAt: { ...dateTime, description: 'Ставит сервер при создании' },
            updatedAt: { ...dateTime, description: 'Обновляется при каждом изменении' },
            category: { $ref: '#/components/schemas/Category' },
            owner: { $ref: '#/components/schemas/AdOwner' },
          },
        },
        MediaItem: {
          type: 'object',
          description: 'Фотография в галерее; position 0 — обложка',
          properties: {
            id: { type: 'integer', example: 51 },
            url: { type: 'string', example: '/uploads/6f1d2c0e-3b7a-4c55-9e0d-2f4c8a1b9d70.jpg' },
            position: { type: 'integer', minimum: 0, maximum: MAX_AD_PHOTOS - 1, example: 0 },
          },
        },
        Ad: {
          description: 'Карточка объявления: с описанием и галереей',
          allOf: [
            { $ref: '#/components/schemas/AdBase' },
            {
              type: 'object',
              properties: {
                description: adEditableFields.description,
                media: { type: 'array', items: { $ref: '#/components/schemas/MediaItem' } },
              },
            },
          ],
        },
        AdListItem: {
          description: 'Объявление в списке: без description, вместо галереи — адрес обложки',
          allOf: [
            { $ref: '#/components/schemas/AdBase' },
            { type: 'object', properties: { coverUrl } },
          ],
        },
        AdInput: {
          type: 'object',
          required: ['title', 'categoryId', 'price', 'city'],
          additionalProperties: false,
          properties: adEditableFields,
        },
        AdPatch: {
          type: 'object',
          additionalProperties: false,
          properties: adEditableFields,
          example: { price: 280, status: 'reserved' },
        },
        AdList: page('#/components/schemas/AdListItem', 30),
        UploadResult: {
          type: 'object',
          properties: {
            id: { type: 'integer', description: 'Передаётся в mediaIds объявления', example: 51 },
            url: { type: 'string', example: '/uploads/6f1d2c0e-3b7a-4c55-9e0d-2f4c8a1b9d70.jpg' },
          },
        },
        ChatInput: {
          type: 'object',
          required: ['adId'],
          additionalProperties: false,
          properties: { adId: { type: 'integer', minimum: 1, example: 1 } },
        },
        Chat: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            ad: {
              type: 'object',
              nullable: true,
              description: 'null — объявление удалено, переписка сохранилась',
              properties: {
                id: { type: 'integer', example: 1 },
                title: { type: 'string', example: 'Велосипед Stels Navigator 500' },
                coverUrl,
              },
            },
            companion: { ...idName(2, 'Борис'), description: 'Второй участник диалога' },
            lastMessage: {
              type: 'object',
              nullable: true,
              description: 'null — сообщений ещё нет',
              properties: {
                text: { type: 'string', example: 'Можно посмотреть завтра?' },
                createdAt: dateTime,
                senderId: { type: 'integer', example: 2 },
              },
            },
            unreadCount: { type: 'integer', minimum: 0, example: 1, description: 'Сообщения собеседника новее своей отметки прочтения' },
          },
        },
        MessageInput: {
          type: 'object',
          required: ['text'],
          additionalProperties: false,
          properties: { text: { type: 'string', minLength: 1, maxLength: 1000, example: 'Здравствуйте! Ещё продаётся?' } },
        },
        Message: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 4 },
            text: { type: 'string', example: 'Можно посмотреть завтра?' },
            createdAt: dateTime,
            senderId: { type: 'integer', example: 2 },
          },
        },
        MessagePage: {
          type: 'object',
          properties: {
            items: { type: 'array', description: 'По возрастанию времени', items: { $ref: '#/components/schemas/Message' } },
            hasMore: { type: 'boolean', description: 'Есть более ранние сообщения: запросить с before = id первого из items' },
            companionLastReadAt: { ...dateTime, nullable: true, description: 'Когда собеседник последний раз открывал диалог' },
          },
        },
        ComplaintReason: { type: 'string', enum: COMPLAINT_REASONS, description: 'spam, мошенничество, запрещённый товар, неверная категория, другое' },
        ComplaintStatus: { type: 'string', enum: COMPLAINT_STATUSES, default: 'open' },
        ComplaintInput: {
          type: 'object',
          required: ['adId', 'reason'],
          additionalProperties: false,
          properties: {
            adId: { type: 'integer', minimum: 1, example: 7 },
            reason: { $ref: '#/components/schemas/ComplaintReason' },
            comment: { type: 'string', nullable: true, maxLength: 500, description: 'При reason = other обязателен, от 5 символов' },
          },
          example: { adId: 7, reason: 'spam' },
        },
        ComplaintDecision: {
          type: 'object',
          required: ['decision'],
          additionalProperties: false,
          properties: {
            decision: { type: 'string', enum: DECISIONS },
            comment: { type: 'string', nullable: true, maxLength: 500, description: 'При block обязателен (5–500 символов) и становится причиной блокировки' },
          },
          example: { decision: 'block', comment: 'Объявление-дубликат, повторяется трижды' },
        },
        Complaint: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 3 },
            reason: { $ref: '#/components/schemas/ComplaintReason' },
            comment: { type: 'string', nullable: true },
            status: { $ref: '#/components/schemas/ComplaintStatus' },
            decisionComment: { type: 'string', nullable: true, description: 'Комментарий администратора' },
            createdAt: dateTime,
            resolvedAt: { ...dateTime, nullable: true },
            ad: {
              type: 'object',
              properties: {
                id: { type: 'integer', example: 7 },
                title: { type: 'string', example: 'Детская коляска 2 в 1' },
                status: { $ref: '#/components/schemas/AdStatus' },
                moderationStatus: { $ref: '#/components/schemas/ModerationStatus' },
                blockReason: { type: 'string', nullable: true },
                coverUrl,
                owner: idName(1, 'Анна'),
              },
            },
            author: idName(2, 'Борис'),
            resolvedBy: { ...idName(3, 'Администратор'), nullable: true },
          },
        },
        ComplaintList: page('#/components/schemas/Complaint', 2),
        ModerationAdPatch: {
          oneOf: [
            {
              type: 'object',
              title: 'Заблокировать',
              required: ['moderationStatus', 'reason'],
              additionalProperties: false,
              properties: {
                moderationStatus: { type: 'string', enum: ['blocked'] },
                reason: { type: 'string', minLength: 5, maxLength: 500, example: 'Запрещённый товар' },
              },
            },
            {
              type: 'object',
              title: 'Разблокировать',
              required: ['moderationStatus'],
              additionalProperties: false,
              properties: { moderationStatus: { type: 'string', enum: ['published'] } },
            },
          ],
          example: { moderationStatus: 'blocked', reason: 'Запрещённый товар' },
        },
        Health: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'ok' },
            db: { type: 'string', example: 'ok' },
            uptime: { type: 'integer', description: 'Секунд с запуска сервера', example: 120 },
          },
        },
        Error: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            details: {
              type: 'array',
              description: 'Ошибки отдельных полей',
              items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } },
            },
            code: { type: 'string', description: 'Машиночитаемый признак ошибки, например ACCOUNT_BLOCKED' },
          },
        },
      },
      parameters: {
        Id: { in: 'path', name: 'id', required: true, schema: { type: 'integer', minimum: 1 }, example: 1 },
        Limit: { in: 'query', name: 'limit', description: 'Сколько записей вернуть', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
        Offset: { in: 'query', name: 'offset', description: 'Сколько записей пропустить', schema: { type: 'integer', minimum: 0, default: 0 } },
      },
      responses: {
        BadRequest: errorResponse('Тело или параметры не прошли проверку, либо нарушено правило', {
          message: 'Данные не прошли проверку',
          details: [{ field: 'price', message: 'Цена — целое число от 0 до 1 000 000' }],
        }),
        Unauthorized: errorResponse('Нет токена, токен недействителен или неверные email/пароль', {
          message: 'Требуется авторизация: заголовок Authorization: Bearer <token>',
        }),
        Forbidden: errorResponse('Недостаточно прав (не администратор, чужое объявление) или учётная запись заблокирована', {
          message: 'Изменять объявление может только его владелец',
        }),
        AccountBlocked: errorResponse('Учётная запись заблокирована администратором', {
          message: 'Учётная запись заблокирована администратором',
          code: 'ACCOUNT_BLOCKED',
        }),
        NotFound: errorResponse('Ресурс не найден или скрыт от запрашивающего', {
          message: 'Объявление с id 999 не найдено',
        }),
        Conflict: errorResponse('Конфликт с текущим состоянием: email или название заняты, в категории есть объявления, '
          + 'повторная жалоба, жалоба уже рассмотрена, новый диалог по проданному объявлению', {
          message: 'Жалоба уже рассмотрена',
        }),
        PayloadTooLarge: errorResponse('Файл больше 2 МБ', { message: 'Файл больше 2 МБ' }),
        TooManyRequests: errorResponse('Слишком много попыток входа и регистрации', {
          message: 'Слишком много попыток, повторите через 15 минут',
        }),
      },
    },
  },
  // Путь считается от папки, из которой запущен сервер: npm-скрипты всегда запускают его из папки server
  apis: ['./src/routes/*.js'],
});
