// Ошибка RTK Query → текст для пользователя.
// fetchBaseQuery возвращает { status: 404, data: тело ответа } или, если ответа нет, { status: 'FETCH_ERROR', error }
export function getErrorMessage(error) {
  if (error.status === 'FETCH_ERROR') {
    return 'Сервер недоступен. Проверьте, что API запущен, и повторите.';
  }
  const message = error.data?.message;
  if (!message) return error.status ? `Ошибка ${error.status}` : 'Непредвиденная ошибка';

  // Сервер кладёт ошибки отдельных полей в details: [{ field, message }]
  const details = error.data.details?.map((detail) => detail.message).join('; ');
  return details ? `${message}: ${details}` : message;
}

/**
 * Ошибки отдельных полей из ответа 400 → { имяПоля: текст }, чтобы показать их рядом с полями формы.
 * Пример: неверный текущий пароль — details [{ field: 'currentPassword', message: '…' }].
 * Если ошибок полей нет, возвращает пустой объект
 */
export function getFieldErrors(error) {
  const errors = {};
  for (const detail of error?.data?.details ?? []) {
    if (detail.field && !errors[detail.field]) errors[detail.field] = detail.message;
  }
  return errors;
}
