import { z } from 'zod';
import { Role } from '@prisma/client';
import { newPassword, userCity, userName } from './auth.js';
import { pagination, textQuery } from './common.js';

// Допустимые роли берутся из перечисления схемы Prisma: значения описаны в одном месте
export const ROLES = Object.values(Role);
const ROLE_ERROR = `Роль — одно из значений: ${ROLES.join(', ')}`;
const BLOCKED_ERROR = 'isBlocked — true или false';

// PATCH /users/me: имя и город; city: null — убрать город из профиля
export const profilePatchSchema = z.object({
  name: userName,
  city: userCity,
}).partial().strict();

// PUT /users/me/password
export const passwordChangeSchema = z.object({
  currentPassword: z.string({ error: 'Введите текущий пароль' }).min(1, 'Введите текущий пароль'),
  newPassword,
}).strict();

// GET /users (админ): поиск по email или имени, фильтры по роли и блокировке.
// Символ _ здесь не убирается: он часто встречается в email (лишнее совпадение безобиднее пропуска)
export const usersListQuerySchema = z.object({
  q: textQuery,
  role: z.enum(ROLES, { error: ROLE_ERROR }).optional(),
  // В адресе только строки: 'true' / 'false' → boolean
  isBlocked: z.enum(['true', 'false'], { error: BLOCKED_ERROR }).transform((value) => value === 'true').optional(),
  ...pagination,
});

// PATCH /users/:id (админ): хотя бы одно поле
export const userAdminPatchSchema = z.object({
  isBlocked: z.boolean({ error: BLOCKED_ERROR }),
  role: z.enum(ROLES, { error: ROLE_ERROR }),
}).partial().strict().refine(
  (changes) => changes.isBlocked !== undefined || changes.role !== undefined,
  'Передайте хотя бы одно поле: isBlocked или role',
);
