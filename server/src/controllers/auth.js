import * as authService from '../services/auth.js';
import { loginSchema, registerSchema } from '../schemas/auth.js';
import { parseBody } from '../schemas/validate.js';
import { UnauthorizedError } from '../errors.js';
import { logEvent } from '../logger.js';

export async function register(req, res) {
  const data = parseBody(registerSchema, req.body);
  const result = await authService.register(data);
  logEvent(req, 'auth.register', { userId: result.user.id });
  res.status(201).json(result);
}

export async function login(req, res) {
  const credentials = parseBody(loginSchema, req.body);
  try {
    const result = await authService.login(credentials);
    logEvent(req, 'auth.login', { userId: result.user.id });
    res.json(result);
  } catch (error) {
    // Пароль в журнал не пишется. Вход заблокированного (403) журналирует обработчик ошибок как auth.blocked
    if (error instanceof UnauthorizedError) {
      logEvent(req, 'auth.login_failed', { email: credentials.email, ip: req.ip }, 'warn');
    }
    throw error;
  }
}
