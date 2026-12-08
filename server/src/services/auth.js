import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config.js';
import { AccountBlockedError, ConflictError, UnauthorizedError } from '../errors.js';

// Стоимость хеширования: 2^10 раундов. Больше — надёжнее против перебора, но медленнее вход
export const BCRYPT_ROUNDS = 10;

/**
 * Выдаёт JWT. sub (subject) — стандартное поле «кому выдан токен», по стандарту строка.
 * role в токене — подсказка для клиента; сервер берёт роль из БД при каждом запросе (middleware/auth.js)
 * @param {{ id: number, role: string }} user
 */
export function issueToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, JWT_SECRET, { algorithm: 'HS256', expiresIn: JWT_EXPIRES_IN });
}

// Данные пользователя, которые видит он сам: без хеша пароля и служебных полей
export function toOwnUser(user) {
  return { id: user.id, email: user.email, name: user.name, city: user.city, role: user.role };
}

// Ответ на регистрацию и вход: токен и пользователь
function toAuthResult(user) {
  return { token: issueToken(user), user: toOwnUser(user) };
}

export async function register({ email, password, name, city }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    const user = await prisma.user.create({ data: { email, passwordHash, name, city } });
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
  // О блокировке сообщаем только после верного пароля: иначе по ответу 403 можно было бы
  // узнать, что такой email зарегистрирован и заблокирован (подраздел 2.4.4)
  if (user.isBlocked) throw new AccountBlockedError(user.id);
  return toAuthResult(user);
}

// Проверяет подпись, алгоритм и срок действия токена; при любой проблеме jwt.verify бросает исключение
export function verifyToken(token) {
  const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  return { id: Number(payload.sub) };
}
