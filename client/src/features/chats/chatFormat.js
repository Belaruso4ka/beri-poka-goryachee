// Чистые функции для диалогов: счётчик непрочитанных, превью, время, лента из порций, отметки прочтения.
// Без React и запросов — их проверяют тесты (chatFormat.test.js)

export const MESSAGE_MAX_LENGTH = 1000;

/** Сколько непрочитанных во всех диалогах — число у пункта «Сообщения» в шапке */
export function totalUnread(chats = []) {
  return chats.reduce((sum, chat) => sum + chat.unreadCount, 0);
}

/**
 * Превью последнего сообщения в списке диалогов: переводы строк — пробелами, длинное обрезается,
 * своё сообщение начинается с «Вы: »
 * @param {{ text: string, senderId: number } | null} lastMessage
 * @param {number} userId текущий пользователь
 */
export function messagePreview(lastMessage, userId, maxLength = 80) {
  if (!lastMessage) return 'Сообщений пока нет';
  const text = lastMessage.text.replace(/\s+/g, ' ').trim();
  const short = text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
  return lastMessage.senderId === userId ? `Вы: ${short}` : short;
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const timeOf = (date) => date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const dayMonthOf = (date) => date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

/**
 * Время последнего сообщения в списке диалогов — коротко, как в мессенджерах:
 * сегодня — «15:32», вчера — «вчера», в этом году — «6 дек.», раньше — «06.12.2025».
 * Время сервера — UTC (ISO 8601), показывается в часовом поясе браузера
 * @param {string} isoDate
 * @param {Date} now текущий момент (в тестах — фиксированный)
 */
export function formatChatTime(isoDate, now = new Date()) {
  const date = new Date(isoDate);
  if (isSameDay(date, now)) return timeOf(date);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'вчера';
  if (date.getFullYear() === now.getFullYear()) return dayMonthOf(date);
  return date.toLocaleDateString('ru-RU');
}

/** Время у сообщения в ленте: сегодня — «15:32», в этом году — «6 дек. 15:32», раньше — «06.12.2025 15:32» */
export function formatMessageTime(isoDate, now = new Date()) {
  const date = new Date(isoDate);
  if (isSameDay(date, now)) return timeOf(date);
  const day = date.getFullYear() === now.getFullYear() ? dayMonthOf(date) : date.toLocaleDateString('ru-RU');
  return `${day} ${timeOf(date)}`;
}

/**
 * Порции infinite query → одна лента по возрастанию времени.
 * pages[0] — самые новые сообщения, каждая следующая порция — более ранние; внутри порции сообщения
 * уже идут по возрастанию. Поэтому порции переворачиваются, а сообщения внутри них — нет
 */
export function flattenPages(pages = []) {
  return [...pages].reverse().flatMap((page) => page.items);
}

/**
 * Прочитал ли собеседник своё сообщение: его отметка прочтения (companionLastReadAt) не раньше
 * времени сообщения. Нет отметки — собеседник диалог ещё не открывал
 */
export function isReadByCompanion(message, companionLastReadAt) {
  return Boolean(companionLastReadAt) && new Date(message.createdAt) <= new Date(companionLastReadAt);
}

/**
 * id самого нового сообщения собеседника или null. Страница диалога вызывает POST /chats/:id/read,
 * когда это значение меняется: пришло новое сообщение собеседника — значит, его прочитали
 */
export function newestCompanionMessageId(messages, userId) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].senderId !== userId) return messages[index].id;
  }
  return null;
}

/** Проверка текста сообщения — то же правило, что у сервера: после обрезки пробелов от 1 до 1000 символов */
export function checkMessageText(text) {
  const length = text.trim().length;
  if (length === 0) return 'Напишите сообщение.';
  if (length > MESSAGE_MAX_LENGTH) return `Сообщение — не длиннее ${MESSAGE_MAX_LENGTH} символов.`;
  return '';
}
