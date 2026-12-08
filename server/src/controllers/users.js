import * as usersService from '../services/users.js';
import { passwordChangeSchema, profilePatchSchema, userAdminPatchSchema, usersListQuerySchema } from '../schemas/users.js';
import { parseBody, parseQuery } from '../schemas/validate.js';
import { readId } from '../schemas/common.js';
import { logEvent } from '../logger.js';

const readUserId = (req) => readId(req, (id) => `Пользователь с id ${id} не найден`);

// req.user заполнил middleware requireAuth: { id, role } из БД

export async function getMe(req, res) {
  res.json(await usersService.getProfile(req.user.id));
}

export async function updateMe(req, res) {
  const changes = parseBody(profilePatchSchema, req.body);
  res.json(await usersService.updateProfile(req.user.id, changes));
}

export async function changePassword(req, res) {
  const data = parseBody(passwordChangeSchema, req.body);
  await usersService.changePassword(req.user.id, data);
  res.status(204).end();
}

export async function list(req, res) {
  const query = parseQuery(usersListQuerySchema, req.query);
  res.json(await usersService.listUsers(query));
}

export async function update(req, res) {
  const userId = readUserId(req);
  const changes = parseBody(userAdminPatchSchema, req.body);
  const user = await usersService.updateUser(req.user.id, userId, changes);

  // События таблицы 2.14: user.block / user.unblock / user.role
  const adminId = req.user.id;
  if (changes.isBlocked !== undefined) {
    logEvent(req, changes.isBlocked ? 'user.block' : 'user.unblock', { userId, adminId, isBlocked: changes.isBlocked });
  }
  if (changes.role !== undefined) logEvent(req, 'user.role', { userId, adminId, role: changes.role });

  res.json(user);
}
