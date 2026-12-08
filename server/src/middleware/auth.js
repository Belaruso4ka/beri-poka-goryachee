import { verifyToken } from '../services/auth.js';
import { UnauthorizedError } from '../errors.js';

// Пропускает запрос дальше, только если в заголовке Authorization: Bearer <token> действующий токен.
// Данные пользователя из токена кладутся в req.user — по ним контроллеры отбирают «только своё»
export function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    next(new UnauthorizedError('Требуется авторизация: заголовок Authorization: Bearer <token>'));
    return;
  }

  try {
    req.user = verifyToken(header.slice('Bearer '.length));
    next();
  } catch {
    next(new UnauthorizedError('Токен недействителен или срок его действия истёк'));
  }
}
