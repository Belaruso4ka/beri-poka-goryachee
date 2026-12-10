// Правила полей пользователя — те же, что у сервера (schemas/auth.js, schemas/users.js).
// Каждая функция возвращает текст ошибки или '' (ошибки нет); validate… собирают ошибки формы в объект

// bcrypt учитывает только первые 72 байта пароля; русская буква в UTF-8 занимает 2 байта
const PASSWORD_MAX_BYTES = 72;

export function checkEmail(email) {
  return /^\S+@\S+\.\S+$/.test(email.trim()) ? '' : 'Укажите email, например anna@example.com.';
}

export function checkName(name) {
  const length = name.trim().length;
  return length >= 2 && length <= 50 ? '' : 'Имя — от 2 до 50 символов.';
}

// Город необязателен: пустое поле — «не указан»
export function checkCity(city) {
  const length = city.trim().length;
  return length === 0 || (length >= 2 && length <= 50) ? '' : 'Город — от 2 до 50 символов или оставьте поле пустым.';
}

export function checkNewPassword(password) {
  if (password.length < 8) return 'Пароль — не короче 8 символов.';
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return 'Пароль слишком длинный: не больше 72 латинских или 36 русских символов.';
  }
  return '';
}

// Собирает непустые ошибки: { name: '…' }. Пустой объект — ошибок нет
function collect(checks) {
  return Object.fromEntries(Object.entries(checks).filter(([, message]) => message));
}

// Профиль: имя и необязательный город
export function validateProfile({ name, city }) {
  return collect({ name: checkName(name), city: checkCity(city) });
}

// Смена пароля: текущий, новый и повтор нового (повтор проверяется только в браузере)
export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
  return collect({
    currentPassword: currentPassword === '' ? 'Введите текущий пароль.' : '',
    newPassword: checkNewPassword(newPassword),
    confirmPassword: confirmPassword === newPassword ? '' : 'Пароли не совпадают.',
  });
}

// Профиль → тело PATCH /users/me: пустой город — null (сервер уберёт город из профиля)
export function profileToRequest({ name, city }) {
  return { name: name.trim(), city: city.trim() || null };
}
