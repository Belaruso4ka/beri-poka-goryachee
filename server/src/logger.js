import pino from 'pino';
import { LOG_LEVEL, NODE_ENV } from './config.js';
import { countEvent } from './metrics.js';

// Журнал сервера в формате JSON: одна строка — одна запись. Такой журнал читают и человек, и программы
// (kubectl logs, сборщики логов). При ручном запуске в терминале строки раскрашивает pino-pretty —
// он стоит только в devDependencies, поэтому в production-образе не используется
const prettyInTerminal = NODE_ENV === 'development' && process.stdout.isTTY;

export const logger = pino({
  // При тестах журнал не нужен: он смешался бы с выводом Jest
  level: NODE_ENV === 'test' ? 'silent' : LOG_LEVEL,
  transport: prettyInTerminal
    ? { target: 'pino-pretty', options: { translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' } }
    : undefined,
});

/**
 * Записывает в журнал ключевое событие из таблицы 2.14 Проектирования.
 * req.log — дочерний логгер pino-http: в записи будет id запроса, по нему событие связывается с запросом.
 * Событие вне запроса (очистка фотографий по таймеру) передаёт req = null и пишется общим логгером.
 * Пароли, токены и тексты сообщений сюда не передаются. Каждое событие ещё и считается в метрике beri_events_total.
 * @param {import('express').Request | null} req
 * @param {string} event например 'ad.create'
 * @param {object} [data] id объектов и другие безопасные поля
 * @param {'info' | 'warn'} [level]
 */
export function logEvent(req, event, data = {}, level = 'info') {
  (req?.log ?? logger)[level]({ event, ...data }, event);
  countEvent(event);
}
