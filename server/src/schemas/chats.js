import { z } from 'zod';

const AD_ID_ERROR = 'adId — целое положительное число';
const TEXT_ERROR = 'Сообщение — от 1 до 1000 символов';
const BEFORE_ERROR = 'before — id сообщения, целое положительное число';
const LIMIT_ERROR = 'limit — целое число от 1 до 100';

// POST /chats: начать диалог по объявлению
export const chatCreateSchema = z.object({
  adId: z.int({ error: AD_ID_ERROR }).positive(AD_ID_ERROR),
}).strict();

// POST /chats/:id/messages: пробелы по краям обрезаются, пустое сообщение — ошибка
export const messageSchema = z.object({
  text: z.string({ error: TEXT_ERROR }).trim().min(1, TEXT_ERROR).max(1000, TEXT_ERROR),
}).strict();

// GET /chats/:id/messages: порция сообщений раньше сообщения before (без before — самые новые), по 50
export const messagesQuerySchema = z.object({
  before: z.coerce.number({ error: BEFORE_ERROR }).int(BEFORE_ERROR).positive(BEFORE_ERROR).optional(),
  limit: z.coerce.number({ error: LIMIT_ERROR }).int(LIMIT_ERROR).min(1, LIMIT_ERROR).max(100, LIMIT_ERROR).default(50),
});
