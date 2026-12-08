// Ошибка RTK Query → текст для пользователя.
// fetchBaseQuery возвращает { status: 404, data: тело ответа } или, если ответа нет, { status: 'FETCH_ERROR', error }
export function getErrorMessage(error) {
  if (error.status === 'FETCH_ERROR') {
    return 'Сервер недоступен. Проверьте, что API запущен, и повторите.';
  }
  const message = error.data?.message;
  if (!message) return error.status ? `Ошибка ${error.status}` : 'Непредвиденная ошибка';

  // Сервер (ЛР05–06) кладёт ошибки отдельных полей в details: [{ field, message }]
  const details = error.data.details?.map((detail) => detail.message).join('; ');
  return details ? `${message}: ${details}` : message;
}
