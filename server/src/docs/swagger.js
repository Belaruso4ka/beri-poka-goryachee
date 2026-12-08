import swaggerJSDoc from 'swagger-jsdoc';
import { AD_STATUSES, MAX_PRICE, MODERATION_STATUSES } from '../schemas/ads.js';
import { ROLES } from '../schemas/users.js';
import { PORT } from '../config.js';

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
};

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
      version: '0.9.0',
      description: 'REST API курсовой работы «Бери, пока горячее». Каталог, карточка объявления, категории '
        + 'и города открыты всем; остальные операции требуют токен: получите его в /api/auth/login '
        + '(например, anna@example.com / anna12345 или admin@example.com / admin12345) и нажмите Authorize. '
        + 'Присланный токен проверяется на любом маршруте: недействительный — 401, токен заблокированного пользователя — '
        + '403 с code ACCOUNT_BLOCKED.',
    },
    servers: [{ url: `http://localhost:${PORT}` }],
    tags: [
      { name: 'Auth', description: 'Регистрация и вход' },
      { name: 'Users', description: 'Профиль; управление пользователями (администратор)' },
      { name: 'Categories', description: 'Справочник категорий' },
      { name: 'Ads', description: 'Каталог и объявления' },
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
        Ad: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 37 },
            ...adEditableFields,
            moderationStatus: { $ref: '#/components/schemas/ModerationStatus' },
            blockReason: { type: 'string', nullable: true, description: 'Причина блокировки; null у опубликованного' },
            createdAt: { type: 'string', format: 'date-time', description: 'Ставит сервер при создании' },
            updatedAt: { type: 'string', format: 'date-time', description: 'Обновляется при каждом изменении' },
            category: { $ref: '#/components/schemas/Category' },
            owner: { $ref: '#/components/schemas/AdOwner' },
          },
        },
        AdListItem: {
          description: 'Объявление в списке: те же поля, что у Ad, но без description',
          allOf: [{ $ref: '#/components/schemas/Ad' }],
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
        Conflict: errorResponse('Конфликт с текущим состоянием: email или название заняты, в категории есть объявления', {
          message: 'Пользователь с таким email уже зарегистрирован',
        }),
        TooManyRequests: errorResponse('Слишком много попыток входа и регистрации', {
          message: 'Слишком много попыток, повторите через 15 минут',
        }),
      },
    },
  },
  // Путь считается от папки, из которой запущен сервер: npm-скрипты всегда запускают его из папки server
  apis: ['./src/routes/*.js'],
});
