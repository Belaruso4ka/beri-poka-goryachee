import swaggerJSDoc from 'swagger-jsdoc';
import { AD_STATUSES, MAX_PRICE } from '../schemas/ads.js';
import { PORT } from '../config.js';

// Поля, которые клиент передаёт при создании и изменении; те же правила, что в schemas/ads.js
const adEditableFields = {
  title: { type: 'string', minLength: 3, maxLength: 100, example: 'Велосипед Stels Navigator 500' },
  categoryId: { type: 'integer', minimum: 1, example: 3 },
  price: { type: 'integer', minimum: 0, maximum: MAX_PRICE, example: 320, description: '0 — отдаю даром' },
  status: { $ref: '#/components/schemas/AdStatus' },
  city: { type: 'string', minLength: 2, maxLength: 50, example: 'Брест' },
  description: { type: 'string', maxLength: 1000, default: '', example: 'Катался два сезона, весной заменил цепь.' },
};

function errorResponse(description, example) {
  return {
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' }, example } },
  };
}

export const openapiSpec = swaggerJSDoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Бери, пока горячее — API объявлений',
      version: '0.6.0',
      description: 'REST API курсовой «Бери, пока горячее» (ЛР06). Данные хранятся в SQLite. '
        + 'Все маршруты, кроме /api/auth, требуют токен: получите его в /api/auth/login '
        + 'и нажмите Authorize. Пользователь видит и меняет только свои объявления.',
    },
    servers: [{ url: `http://localhost:${PORT}` }],
    tags: [
      { name: 'Auth', description: 'Регистрация и вход' },
      { name: 'Ads', description: 'Объявления текущего пользователя' },
      { name: 'Categories', description: 'Справочник категорий' },
    ],
    // Требование по умолчанию для всех операций; у signup и login оно снято (security: [])
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        Credentials: {
          type: 'object',
          required: ['email', 'password'],
          additionalProperties: false,
          properties: {
            email: { type: 'string', format: 'email', example: 'anna@example.com' },
            password: { type: 'string', minLength: 8, description: 'От 8 символов, не больше 72 байт', example: 'anna12345' },
          },
        },
        AuthResult: {
          type: 'object',
          properties: {
            token: { type: 'string', description: 'JWT для заголовка Authorization: Bearer <token>' },
            user: {
              type: 'object',
              properties: {
                id: { type: 'integer', example: 1 },
                email: { type: 'string', example: 'anna@example.com' },
                role: { type: 'string', example: 'user' },
              },
            },
          },
        },
        AdStatus: { type: 'string', enum: AD_STATUSES, default: 'active' },
        Category: {
          type: 'object',
          properties: { id: { type: 'integer', example: 3 }, name: { type: 'string', example: 'Велосипеды и самокаты' } },
        },
        Ad: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 37 },
            ...adEditableFields,
            createdAt: { type: 'string', format: 'date-time', description: 'Ставит сервер при создании' },
            ownerId: { type: 'integer', example: 1, description: 'Владелец — пользователь из токена' },
            category: { $ref: '#/components/schemas/Category' },
          },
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
        AdList: {
          type: 'object',
          properties: {
            items: { type: 'array', items: { $ref: '#/components/schemas/Ad' } },
            total: { type: 'integer', description: 'Сколько объявлений подходит под фильтры всего', example: 36 },
            limit: { type: 'integer', example: 20 },
            offset: { type: 'integer', example: 0 },
          },
        },
        Error: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            details: {
              type: 'array',
              items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } },
            },
          },
        },
      },
      parameters: {
        AdId: { in: 'path', name: 'id', required: true, schema: { type: 'integer', minimum: 1 }, example: 1 },
      },
      responses: {
        BadRequest: errorResponse('Запрос составлен неверно: тело не JSON-объект или неверные параметры адреса', {
          message: 'Некорректные параметры запроса',
          details: [{ field: 'limit', message: 'limit — целое число от 1 до 100' }],
        }),
        Unauthorized: errorResponse('Нет токена, токен недействителен или неверные email/пароль', {
          message: 'Требуется авторизация: заголовок Authorization: Bearer <token>',
        }),
        NotFound: errorResponse('Объявление не найдено или принадлежит другому пользователю', {
          message: 'Объявление с id 999 не найдено',
        }),
        Conflict: errorResponse('Email уже занят', { message: 'Пользователь с таким email уже зарегистрирован' }),
        TooManyRequests: errorResponse('Слишком много попыток входа и регистрации', {
          message: 'Слишком много попыток, повторите через 15 минут',
        }),
        ValidationFailed: errorResponse('Данные нарушают правила', {
          message: 'Данные не прошли проверку',
          details: [{ field: 'price', message: 'Цена — целое число от 0 до 1 000 000' }],
        }),
      },
    },
  },
  // Описания путей — в JSDoc-комментариях @openapi над маршрутами.
  // Путь считается от папки, из которой запущен сервер: npm-скрипты всегда запускают его из папки server
  apis: ['./src/routes/*.js'],
});
