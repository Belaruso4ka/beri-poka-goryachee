import { prisma } from '../db.js';
import { verifyToken } from '../services/auth.js';
import { AccountBlockedError, ForbiddenError, UnauthorizedError } from '../errors.js';

// Проверяет заголовок Authorization: Bearer <token> и находит пользователя в БД.
// Роль и блокировка берутся из БД, а не из токена: блокировка и смена роли действуют сразу (подраздел 2.4.4)
async function authenticate(header) {
  if (!header.startsWith('Bearer ')) {
    throw new UnauthorizedError('Заголовок Authorization должен иметь вид: Bearer <token>');
  }

  let userId;
  try {
    userId = verifyToken(header.slice('Bearer '.length)).id;
  } catch {
    throw new UnauthorizedError('Токен недействителен или срок его действия истёк');
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, isBlocked: true } });
  if (!user) throw new UnauthorizedError('Пользователь из токена не найден');
  if (user.isBlocked) throw new AccountBlockedError(user.id);
  return { id: user.id, role: user.role };
}

// Для открытых маршрутов (каталог, карточка, категории): без заголовка запрос идёт дальше как гостевой,
// а присланный заголовок проверяется всегда — плохой токен даёт 401 и здесь (подраздел 2.2.1)
export async function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header !== undefined && !req.user) req.user = await authenticate(header);
  next();
}

// Для закрытых маршрутов: без токена — 401. Если optionalAuth уже проверил токен, второй раз в БД не ходим
export async function requireAuth(req, res, next) {
  if (!req.user) {
    const header = req.headers.authorization;
    if (header === undefined) throw new UnauthorizedError('Требуется авторизация: заголовок Authorization: Bearer <token>');
    req.user = await authenticate(header);
  }
  next();
}

// Ставится после requireAuth: пропускает только пользователей с нужной ролью, остальным — 403
export function requireRole(role) {
  return function checkRole(req, res, next) {
    if (req.user?.role !== role) throw new ForbiddenError('Недостаточно прав: операция доступна только администратору');
    next();
  };
}
