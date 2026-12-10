import { mediaUrl } from './mediaUrl.js';

// Базовый адрес API из client/.env. Без него клиент не работает вовсе, поэтому ошибка — сразу при запуске.
// В тестах адрес задаёт vite.config.js (test.env), файл .env для них не нужен
export const API_URL = import.meta.env.VITE_API_URL;

if (!API_URL) {
  throw new Error('VITE_API_URL не задан: скопируйте client/.env.example в client/.env и перезапустите npm run dev');
}

// Адрес фотографии для <img src>: путь '/uploads/…' от сервера → полный адрес (подробнее — mediaUrl.js)
export function photoSrc(path) {
  return mediaUrl(path, API_URL);
}
