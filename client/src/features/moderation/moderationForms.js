// Жалобы и модерация: подписи значений, проверка форм и сборка тел запросов — по правилам сервера
// (schemas/moderation.js). Чистые функции, их проверяют тесты (moderationForms.test.js)

export const TEXT_MAX_LENGTH = 500;
export const TEXT_MIN_LENGTH = 5;

// Причины жалобы — перечисление ComplaintReason (таблица 2.8); порядок — как в окне жалобы
export const COMPLAINT_REASON_LABELS = {
  spam: 'Спам или реклама',
  fraud: 'Мошенничество',
  prohibited: 'Запрещённый товар',
  wrong_category: 'Не та категория',
  other: 'Другое',
};

export const COMPLAINT_STATUS_LABELS = {
  open: 'На рассмотрении',
  resolved: 'Удовлетворена',
  rejected: 'Отклонена',
};

/**
 * Окно жалобы: причина обязательна; комментарий — до 500 символов, при причине «Другое» — обязателен
 * (от 5 символов): иначе администратору непонятно, что не так
 * @param {{ reason: string, comment: string }} values
 * @returns {{ reason?: string, comment?: string }} пустой объект — ошибок нет
 */
export function validateComplaint({ reason, comment }) {
  const errors = {};
  if (!reason) errors.reason = 'Выберите причину жалобы.';
  const length = comment.trim().length;
  if (length > TEXT_MAX_LENGTH) {
    errors.comment = `Комментарий — не длиннее ${TEXT_MAX_LENGTH} символов.`;
  } else if (reason === 'other' && length < TEXT_MIN_LENGTH) {
    errors.comment = 'При причине «Другое» опишите нарушение — от 5 символов.';
  }
  return errors;
}

/** Окно жалобы → тело POST /moderation/complaints. Пустой комментарий не отправляется */
export function toComplaintBody(adId, { reason, comment }) {
  const body = { adId: Number(adId), reason };
  const text = comment.trim();
  if (text) body.comment = text;
  return body;
}

/** Причина блокировки (и решение «заблокировать» по жалобе, и прямая блокировка): от 5 до 500 символов */
export function checkBlockReason(reason) {
  const length = reason.trim().length;
  return length >= TEXT_MIN_LENGTH && length <= TEXT_MAX_LENGTH
    ? ''
    : `Причина блокировки — от ${TEXT_MIN_LENGTH} до ${TEXT_MAX_LENGTH} символов.`;
}

/**
 * Решение по жалобе → тело PATCH /moderation/complaints/:id.
 * block — комментарий обязателен, сервер сделает его причиной блокировки; reject — без комментария
 * @param {'block' | 'reject'} decision
 */
export function toDecisionBody(decision, comment = '') {
  const text = comment.trim();
  return text ? { decision, comment: text } : { decision };
}

/** Прямая модерация → тело PATCH /moderation/ads/:id: блокировка с причиной или разблокировка */
export function toAdModerationBody(block, reason = '') {
  return block ? { moderationStatus: 'blocked', reason: reason.trim() } : { moderationStatus: 'published' };
}
