import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config.js';
import { ConflictError, UnauthorizedError } from '../errors.js';

// Стоимость хеширования: 2^10 раундов. Больше — надёжнее против перебора, но медленнее вход
const BCRYPT_ROUNDS = 10;

// sub (subject) — стандартное поле JWT «кому выдан токен»; по стандарту это строка
function issueToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Ответ на регистрацию и вход: токен и данные пользователя без хеша пароля
function toAuthResult(user) {
  return {
    token: issueToken(user),
    user: { id: user.id, email: user.email, role: user.role },
  };
}

export async function signup({ email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    const user = await prisma.user.create({ data: { email, passwordHash } });
    return toAuthResult(user);
  } catch (error) {
    // P2002 — нарушена уникальность (email @unique): такой пользователь уже есть
    if (error.code === 'P2002') throw new ConflictError('Пользователь с таким email уже зарегистрирован');
    throw error;
  }
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordMatches = user !== null && await bcrypt.compare(password, user.passwordHash);
  // Одинаковый ответ для «нет такого email» и «неверный пароль»: так нельзя узнать, кто зарегистрирован
  if (!passwordMatches) throw new UnauthorizedError('Неверный email или пароль');
  return toAuthResult(user);
}

// Проверяет подпись и срок действия токена; при любой проблеме jwt.verify бросает исключение
export function verifyToken(token) {
  const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  return { id: Number(payload.sub), role: payload.role };
}
