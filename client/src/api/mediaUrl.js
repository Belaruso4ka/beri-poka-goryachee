/**
 * Адрес фотографии для <img src>. Сервер отдаёт путь без хоста: '/uploads/seed-1-0.svg' (файлы лежат вне /api).
 * Путь дополняется хостом API: при разработке API — http://localhost:3000/api, клиент — на порту 5173,
 * и путь без хоста браузер запросил бы у Vite. Если API_URL относительный ('/api' за nginx или Ingress),
 * получится адрес того же сайта — так тоже правильно.
 * @param {string | null} path путь от сервера или null (фотографий нет)
 * @param {string} apiUrl базовый адрес API (VITE_API_URL)
 * @param {string} pageUrl адрес текущей страницы — от него считается относительный apiUrl
 * @returns {string | null}
 */
export function mediaUrl(path, apiUrl, pageUrl = globalThis.location?.href) {
  if (!path) return null;
  return new URL(path, new URL(apiUrl, pageUrl)).href;
}
