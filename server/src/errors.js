// Ошибка, о которой можно сообщить клиенту: HTTP-статус, понятный текст и необязательные
// details (ошибки отдельных полей) и code (машиночитаемый признак, например ACCOUNT_BLOCKED)
export class HttpError extends Error {
  constructor(status, message, { details, code } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

// 400: тело или параметры не прошли проверку, либо нарушено правило предметной области.
// Курсовая отказалась от пары 400/422 из лаб: все ошибки проверки — 400, а details показывает поле и причину
export class BadRequestError extends HttpError {
  constructor(message, details) {
    super(400, message, { details });
  }
}

// 400 с одним полем — частый случай: «категории нет», «неверный текущий пароль»
export function fieldError(field, message) {
  return new BadRequestError('Данные не прошли проверку', [{ field, message }]);
}

// 401: нет токена, токен недействителен или неверные email/пароль при входе
export class UnauthorizedError extends HttpError {
  constructor(message) {
    super(401, message);
  }
}

// 403: пользователь известен, но прав не хватает (не админ, чужое объявление)
export class ForbiddenError extends HttpError {
  constructor(message, code) {
    super(403, message, { code });
  }
}

// 403 с кодом ACCOUNT_BLOCKED: учётная запись заблокирована администратором. По коду клиент выходит из аккаунта.
// userId нужен только для журнала (событие auth.blocked пишет обработчик ошибок), клиенту он не отправляется
export class AccountBlockedError extends ForbiddenError {
  constructor(userId) {
    super('Учётная запись заблокирована администратором', 'ACCOUNT_BLOCKED');
    this.userId = userId;
  }
}

// 404: ресурса нет или он скрыт от того, кто спрашивает (непубличное объявление)
export class NotFoundError extends HttpError {
  constructor(message) {
    super(404, message);
  }
}

// 409: конфликт с текущим состоянием — email занят, название категории занято, в категории есть объявления,
// повторная жалоба, жалоба уже рассмотрена, диалог по проданному объявлению
export class ConflictError extends HttpError {
  constructor(message) {
    super(409, message);
  }
}

// 413: загружаемый файл больше допустимого размера (тело JSON больше 100 КБ — 413 от самого Express)
export class PayloadTooLargeError extends HttpError {
  constructor(message) {
    super(413, message);
  }
}
