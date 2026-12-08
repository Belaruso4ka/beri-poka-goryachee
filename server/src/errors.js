// Ошибка, о которой можно сообщить клиенту: у неё есть HTTP-статус и понятный текст
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.details = details;
  }
}

// 400: запрос составлен неправильно — тело не JSON-объект, неверные параметры в адресе
export class BadRequestError extends HttpError {
  constructor(message, details) {
    super(400, message, details);
  }
}

// 401: нет токена, токен недействителен или неверные email/пароль при входе
export class UnauthorizedError extends HttpError {
  constructor(message) {
    super(401, message);
  }
}

// 404: в том числе чужое объявление — сервер не сообщает, что оно вообще существует
export class NotFoundError extends HttpError {
  constructor(message) {
    super(404, message);
  }
}

// 409: пользователь с таким email уже зарегистрирован
export class ConflictError extends HttpError {
  constructor(message) {
    super(409, message);
  }
}

// 422: формат запроса верный, но данные нарушают правила (длина, диапазон, нет такой категории)
export class ValidationError extends HttpError {
  constructor(message, details) {
    super(422, message, details);
  }
}
