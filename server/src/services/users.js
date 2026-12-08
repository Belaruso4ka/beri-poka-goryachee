import bcrypt from 'bcryptjs';
import { prisma } from '../db.js';
import { BadRequestError, NotFoundError, fieldError } from '../errors.js';
import { BCRYPT_ROUNDS, toOwnUser } from './auth.js';

// Поля пользователя в админском списке: без хеша пароля
const adminUserFields = { id: true, email: true, name: true, city: true, role: true, isBlocked: true, createdAt: true };

async function findUserOr404(id) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new NotFoundError(`Пользователь с id ${id} не найден`);
  return user;
}

export async function getProfile(userId) {
  const user = await findUserOr404(userId);
  return { ...toOwnUser(user), createdAt: user.createdAt };
}

export async function updateProfile(userId, changes) {
  const user = await prisma.user.update({ where: { id: userId }, data: changes });
  return { ...toOwnUser(user), createdAt: user.createdAt };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await findUserOr404(userId);
  // Неверный текущий пароль — ошибка поля (400), а не 401: токен действителен, пользователь известен
  if (!await bcrypt.compare(currentPassword, user.passwordHash)) {
    throw fieldError('currentPassword', 'Текущий пароль указан неверно');
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS) },
  });
}

export async function listUsers({ q, role, isBlocked, limit, offset }) {
  const where = { role, isBlocked };
  // email хранится в нижнем регистре; имя ищется как есть (LIKE в SQLite не понимает регистр кириллицы)
  if (q) where.OR = [{ email: { contains: q.toLowerCase() } }, { name: { contains: q } }];

  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, select: adminUserFields, orderBy: { id: 'asc' }, skip: offset, take: limit }),
    prisma.user.count({ where }),
  ]);
  return { items, total, limit, offset };
}

// Блокировка, разблокировка, смена роли. Администратор не может заблокировать себя
// или снять с себя роль: иначе в системе можно остаться без администратора
export async function updateUser(adminId, userId, changes) {
  if (userId === adminId && (changes.isBlocked === true || changes.role === 'user')) {
    throw new BadRequestError('Нельзя заблокировать себя или снять с себя роль администратора');
  }
  await findUserOr404(userId);
  return prisma.user.update({ where: { id: userId }, data: changes, select: adminUserFields });
}
