import { z } from 'zod';
import { capitalizeFirst } from './common.js';

const EMAIL_ERROR = 'Укажите корректный email';
const PASSWORD_ERROR = 'Пароль — строка не короче 8 символов';
const PASSWORD_LENGTH_ERROR = 'Пароль слишком длинный: не больше 72 латинских или 36 русских символов';
const NAME_ERROR = 'Имя — строка от 2 до 50 символов';
const CITY_ERROR = 'Город — строка от 2 до 50 символов';

// bcrypt учитывает только первые 72 байта пароля; русская буква занимает 2 байта
const PASSWORD_MAX_BYTES = 72;

// Email приводится к нижнему регистру: Anna@Mail.by и anna@mail.by — один пользователь
export const email = z.string({ error: EMAIL_ERROR }).trim().toLowerCase().pipe(z.email(EMAIL_ERROR));

// Правила нового пароля: регистрация и смена пароля
export const newPassword = z.string({ error: PASSWORD_ERROR })
  .min(8, PASSWORD_ERROR)
  .refine((value) => Buffer.byteLength(value) <= PASSWORD_MAX_BYTES, PASSWORD_LENGTH_ERROR);

export const userName = z.string({ error: NAME_ERROR }).trim().min(2, NAME_ERROR).max(50, NAME_ERROR);

// Город пользователя необязателен: пустая строка (или null) — «не указан», в БД хранится NULL
export const userCity = z.string({ error: CITY_ERROR })
  .trim()
  .refine((value) => value === '' || (value.length >= 2 && value.length <= 50), CITY_ERROR)
  .transform((value) => (value === '' ? null : capitalizeFirst(value)))
  .nullable();

export const registerSchema = z.object({
  email,
  password: newPassword,
  name: userName,
  city: userCity.optional(),
}).strict();

// При входе правила нового пароля не применяются: короткий пароль просто не совпадёт с хешем (401)
export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Введите пароль' }).min(1, 'Введите пароль'),
}).strict();
