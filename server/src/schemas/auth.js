import { z } from 'zod';

const EMAIL_ERROR = 'Укажите корректный email';
const PASSWORD_ERROR = 'Пароль — строка не короче 8 символов';
const PASSWORD_LENGTH_ERROR = 'Пароль слишком длинный: не больше 72 латинских или 36 русских символов';

// bcrypt учитывает только первые 72 байта пароля; русская буква занимает 2 байта
const PASSWORD_MAX_BYTES = 72;

// Email приводится к нижнему регистру: Anna@Mail.by и anna@mail.by — один пользователь
const email = z.string({ error: EMAIL_ERROR }).trim().toLowerCase().pipe(z.email(EMAIL_ERROR));

const password = z.string({ error: PASSWORD_ERROR })
  .min(8, PASSWORD_ERROR)
  .refine((value) => Buffer.byteLength(value) <= PASSWORD_MAX_BYTES, PASSWORD_LENGTH_ERROR);

export const credentialsSchema = z.object({ email, password }).strict();
