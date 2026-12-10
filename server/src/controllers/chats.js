import * as chatsService from '../services/chats.js';
import { chatCreateSchema, messageSchema, messagesQuerySchema } from '../schemas/chats.js';
import { parseBody, parseQuery } from '../schemas/validate.js';
import { readId } from '../schemas/common.js';
import { logEvent } from '../logger.js';

const readChatId = (req) => readId(req, (id) => `Диалог с id ${id} не найден`);

// Все маршруты /chats закрыты (requireAuth): req.user — { id, role } из БД

export async function list(req, res) {
  res.json(await chatsService.listChats(req.user.id));
}

export async function getOne(req, res) {
  res.json(await chatsService.getChat(readChatId(req), req.user.id));
}

// Найти или создать: существующий диалог — 200, новый — 201 с адресом в Location
export async function start(req, res) {
  const { adId } = parseBody(chatCreateSchema, req.body);
  const { chat, created } = await chatsService.startChat(req.user.id, adId);
  if (!created) {
    res.json(chat);
    return;
  }
  logEvent(req, 'chat.create', { chatId: chat.id, adId, userId: req.user.id });
  res.status(201).location(`/api/chats/${chat.id}`).json(chat);
}

export async function listMessages(req, res) {
  const id = readChatId(req);
  const query = parseQuery(messagesQuerySchema, req.query);
  res.json(await chatsService.listMessages(id, req.user.id, query));
}

// Текст сообщения в журнал не пишется (таблица 2.14) — только id диалога, сообщения и отправителя
export async function sendMessage(req, res) {
  const id = readChatId(req);
  const { text } = parseBody(messageSchema, req.body);
  const message = await chatsService.sendMessage(id, req.user.id, text);
  logEvent(req, 'message.create', { chatId: id, messageId: message.id, userId: req.user.id });
  res.status(201).json(message);
}

export async function markRead(req, res) {
  await chatsService.markRead(readChatId(req), req.user.id);
  res.status(204).end();
}
