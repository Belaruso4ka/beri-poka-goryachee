import { prisma } from '../db.js';
import { BadRequestError, ConflictError, NotFoundError } from '../errors.js';
import { coverUrlOf, findPublicAd } from './ads.js';

// Диалоги и сообщения (подраздел 2.4.3 Проектирования). Участники диалога — покупатель (начал диалог)
// и продавец (владелец объявления). Остальным, в том числе администратору, диалог не виден: 404

// Для ответа: объявление с обложкой, оба участника и последнее сообщение
const chatInclude = {
  ad: {
    select: {
      id: true,
      title: true,
      media: { select: { filename: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 1 },
    },
  },
  buyer: { select: { id: true, name: true } },
  seller: { select: { id: true, name: true } },
  messages: { select: { text: true, createdAt: true, senderId: true }, orderBy: { id: 'desc' }, take: 1 },
};

const messageSelect = { id: true, text: true, createdAt: true, senderId: true };

/**
 * Какие поля отметок прочтения относятся к пользователю и к собеседнику: покупатель читает
 * по buyerLastReadAt, продавец — по sellerLastReadAt
 */
function readFields(conversation, userId) {
  const isBuyer = conversation.buyerId === userId;
  return {
    own: isBuyer ? 'buyerLastReadAt' : 'sellerLastReadAt',
    companion: isBuyer ? 'sellerLastReadAt' : 'buyerLastReadAt',
  };
}

// Непрочитанные — сообщения собеседника новее своей отметки; без отметки непрочитанны все его сообщения
function countUnread(conversation, userId) {
  const lastReadAt = conversation[readFields(conversation, userId).own];
  const where = { conversationId: conversation.id, senderId: { not: userId } };
  if (lastReadAt) where.createdAt = { gt: lastReadAt };
  return prisma.message.count({ where });
}

// Диалог для ответа (пример — в подразделе 2.2.3): собеседник — второй участник. Удалённое объявление — ad: null
function toChatResponse(conversation, userId, unreadCount) {
  const companion = conversation.buyerId === userId ? conversation.seller : conversation.buyer;
  const [lastMessage] = conversation.messages;
  const { ad } = conversation;
  return {
    id: conversation.id,
    ad: ad ? { id: ad.id, title: ad.title, coverUrl: coverUrlOf(ad) } : null,
    companion: { id: companion.id, name: companion.name },
    lastMessage: lastMessage ?? null,
    unreadCount,
  };
}

// Диалог, где пользователь — участник. Чужой — 404, как несуществующий: переписка приватна
async function findChatForParticipant(id, userId, include) {
  const conversation = await prisma.conversation.findUnique({ where: { id }, include });
  if (!conversation || (conversation.buyerId !== userId && conversation.sellerId !== userId)) {
    throw new NotFoundError(`Диалог с id ${id} не найден`);
  }
  return conversation;
}

// Диалог покупателя по объявлению: пара (adId, buyerId) уникальна
function findByAdAndBuyer(adId, buyerId) {
  return prisma.conversation.findUnique({ where: { adId_buyerId: { adId, buyerId } }, include: chatInclude });
}

/**
 * GET /chats: свои диалоги, где есть хотя бы одно сообщение, по времени последнего сообщения.
 * Непрочитанные считаются отдельным запросом на каждый диалог — диалогов у пользователя единицы
 */
export async function listChats(userId) {
  const conversations = await prisma.conversation.findMany({
    where: { OR: [{ buyerId: userId }, { sellerId: userId }], lastMessageAt: { not: null } },
    include: chatInclude,
    orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
  });
  const unread = await Promise.all(conversations.map((conversation) => countUnread(conversation, userId)));
  return conversations.map((conversation, index) => toChatResponse(conversation, userId, unread[index]));
}

// GET /chats/:id: заголовок страницы диалога — объявление и собеседник (в том числе у диалога без сообщений)
export async function getChat(id, userId) {
  const conversation = await findChatForParticipant(id, userId, chatInclude);
  return toChatResponse(conversation, userId, await countUnread(conversation, userId));
}

/**
 * POST /chats: найти диалог по объявлению или создать новый (алгоритм 2.4.3).
 * Объявление не публично — 404, своё — 400. Если диалог уже есть, он возвращается (200) даже по проданному
 * объявлению; новый диалог по проданному — 409.
 * Два одновременных запроса могут оба не найти диалог; тогда второй create нарушит уникальность (adId, buyerId),
 * и сервер вернёт диалог, созданный первым
 * @returns {Promise<{ chat: object, created: boolean }>}
 */
export async function startChat(userId, adId) {
  const ad = await findPublicAd(adId);
  if (ad.ownerId === userId) throw new BadRequestError('Нельзя начать диалог по своему объявлению');

  const existing = await findByAdAndBuyer(adId, userId);
  if (existing) return { chat: toChatResponse(existing, userId, await countUnread(existing, userId)), created: false };
  if (ad.status === 'sold') throw new ConflictError('Объявление продано: начать новый диалог нельзя');

  try {
    const conversation = await prisma.conversation.create({
      data: { adId, buyerId: userId, sellerId: ad.ownerId },
      include: chatInclude,
    });
    return { chat: toChatResponse(conversation, userId, 0), created: true };
  } catch (error) {
    // P2002 — диалог только что создал параллельный запрос того же покупателя
    if (error.code !== 'P2002') throw error;
    const created = await findByAdAndBuyer(adId, userId);
    return { chat: toChatResponse(created, userId, await countUnread(created, userId)), created: false };
  }
}

/**
 * GET /chats/:id/messages: порция сообщений по возрастанию времени.
 * Берётся limit + 1 сообщение раньше before: лишнее показывает, что есть более ранние (hasMore).
 * companionLastReadAt — когда собеседник последний раз открывал диалог: по нему клиент помечает свои
 * сообщения как прочитанные
 */
export async function listMessages(id, userId, { before, limit }) {
  const conversation = await findChatForParticipant(id, userId);
  const where = { conversationId: id };
  if (before) where.id = { lt: before };
  const newestFirst = await prisma.message.findMany({ where, select: messageSelect, orderBy: { id: 'desc' }, take: limit + 1 });

  return {
    items: newestFirst.slice(0, limit).reverse(),
    hasMore: newestFirst.length > limit,
    companionLastReadAt: conversation[readFields(conversation, userId).companion],
  };
}

/**
 * POST /chats/:id/messages: в одной транзакции создаётся сообщение, у диалога обновляется время
 * последнего сообщения, а отметка прочтения отправителя сдвигается на то же время — своё сообщение прочитано
 */
export async function sendMessage(id, userId, text) {
  const conversation = await findChatForParticipant(id, userId);
  const now = new Date();
  const [message] = await prisma.$transaction([
    prisma.message.create({ data: { conversationId: id, senderId: userId, text, createdAt: now }, select: messageSelect }),
    prisma.conversation.update({
      where: { id },
      data: { lastMessageAt: now, [readFields(conversation, userId).own]: now },
    }),
  ]);
  return message;
}

// POST /chats/:id/read: отметить диалог прочитанным — своя отметка прочтения ставится на текущее время
export async function markRead(id, userId) {
  const conversation = await findChatForParticipant(id, userId);
  await prisma.conversation.update({ where: { id }, data: { [readFields(conversation, userId).own]: new Date() } });
}
