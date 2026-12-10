import { prisma } from '../db.js';
import { BadRequestError, ConflictError, NotFoundError } from '../errors.js';
import { coverUrlOf, findPublicAd, getAdCard } from './ads.js';

// Жалобы и модерация объявлений (алгоритм 2.4.2 Проектирования). Модерация последующая:
// объявление публикуется сразу, администратор разбирает жалобы и блокирует объявления

// Комментарий у жалоб, которые закрылись сами, потому что объявление заблокировали
export const AUTO_CLOSE_COMMENT = 'Закрыта при блокировке объявления';

const complaintInclude = {
  ad: {
    select: {
      id: true,
      title: true,
      status: true,
      moderationStatus: true,
      blockReason: true,
      owner: { select: { id: true, name: true } },
      media: { select: { filename: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 1 },
    },
  },
  author: { select: { id: true, name: true } },
  resolvedBy: { select: { id: true, name: true } },
};

// Жалоба для ответа: с краткими сведениями об объявлении — администратору хватает их, чтобы принять решение
function toComplaintResponse(complaint) {
  const { ad } = complaint;
  return {
    id: complaint.id,
    reason: complaint.reason,
    comment: complaint.comment,
    status: complaint.status,
    decisionComment: complaint.decisionComment,
    createdAt: complaint.createdAt,
    resolvedAt: complaint.resolvedAt,
    ad: {
      id: ad.id,
      title: ad.title,
      status: ad.status,
      moderationStatus: ad.moderationStatus,
      blockReason: ad.blockReason,
      coverUrl: coverUrlOf(ad),
      owner: ad.owner,
    },
    author: complaint.author,
    resolvedBy: complaint.resolvedBy,
  };
}

async function findComplaint(id) {
  return toComplaintResponse(await prisma.complaint.findUniqueOrThrow({ where: { id }, include: complaintInclude }));
}

/**
 * Блокирует объявление и закрывает все его открытые жалобы. Вызывается только внутри транзакции —
 * и при решении по жалобе, и при прямой блокировке (функция «заблокироватьОбъявление» из 2.4.2)
 * @returns {Promise<number>} сколько открытых жалоб закрыто
 */
async function blockAdInTransaction(tx, adId, adminId, reason, now) {
  await tx.ad.update({ where: { id: adId }, data: { moderationStatus: 'blocked', blockReason: reason, blockedAt: now } });
  const { count } = await tx.complaint.updateMany({
    where: { adId, status: 'open' },
    data: { status: 'resolved', decisionComment: AUTO_CLOSE_COMMENT, resolvedById: adminId, resolvedAt: now },
  });
  return count;
}

/**
 * POST /moderation/complaints. Объявление должно быть публичным (иначе 404), не своим (400).
 * Повтор той же пары (объявление, автор) нарушит уникальный индекс — 409
 */
export async function createComplaint(authorId, { adId, reason, comment }) {
  const ad = await findPublicAd(adId);
  if (ad.ownerId === authorId) throw new BadRequestError('Нельзя пожаловаться на своё объявление');

  try {
    const complaint = await prisma.complaint.create({
      data: { adId, authorId, reason, comment: comment ?? null },
      include: complaintInclude,
    });
    return toComplaintResponse(complaint);
  } catch (error) {
    if (error.code === 'P2002') throw new ConflictError('Вы уже жаловались на это объявление');
    throw error;
  }
}

/**
 * GET /moderation/complaints. Открытые — очередь: старые сверху, чтобы ни одна жалоба не залежалась.
 * Рассмотренные — история: последние решения сверху
 */
export async function listComplaints({ status, limit, offset }) {
  const where = { status };
  const orderBy = status === 'open'
    ? [{ createdAt: 'asc' }, { id: 'asc' }]
    : [{ resolvedAt: 'desc' }, { id: 'desc' }];
  const [items, total] = await Promise.all([
    prisma.complaint.findMany({ where, include: complaintInclude, orderBy, skip: offset, take: limit }),
    prisma.complaint.count({ where }),
  ]);
  return { items: items.map(toComplaintResponse), total, limit, offset };
}

/**
 * PATCH /moderation/complaints/:id: решение администратора (алгоритм 2.4.2).
 * Уже рассмотренная жалоба — 409 сразу, без транзакции. Но два администратора могут проверить жалобу
 * одновременно, поэтому в транзакции обновление условное: WHERE status = open. Если его успел сделать
 * другой запрос, count = 0 — откат и 409. При «block» объявление блокируется, остальные открытые жалобы
 * на него закрываются в той же транзакции
 * @returns {Promise<{ complaint: object, closedComplaints: number }>}
 */
export async function decideComplaint(id, adminId, { decision, comment }) {
  const complaint = await prisma.complaint.findUnique({ where: { id } });
  if (!complaint) throw new NotFoundError(`Жалоба с id ${id} не найдена`);
  if (complaint.status !== 'open') throw new ConflictError('Жалоба уже рассмотрена');

  const now = new Date();
  const closedComplaints = await prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: { id, status: 'open' },
      data: {
        status: decision === 'block' ? 'resolved' : 'rejected',
        decisionComment: comment ?? null,
        resolvedById: adminId,
        resolvedAt: now,
      },
    });
    if (count === 0) throw new ConflictError('Жалоба уже рассмотрена');
    return decision === 'block' ? blockAdInTransaction(tx, complaint.adId, adminId, comment, now) : 0;
  });
  return { complaint: await findComplaint(id), closedComplaints };
}

/**
 * PATCH /moderation/ads/:id: прямая блокировка с причиной или разблокировка.
 * Блокировка закрывает открытые жалобы так же, как решение по жалобе. Повторная блокировка заменяет причину.
 * Разблокировка возвращает объявление в каталог и очищает причину и время блокировки; жалобы не меняются
 * @returns {Promise<{ ad: object, closedComplaints: number }>}
 */
export async function setAdModeration(adId, adminId, change) {
  const ad = await prisma.ad.findUnique({ where: { id: adId }, select: { id: true } });
  if (!ad) throw new NotFoundError(`Объявление с id ${adId} не найдено`);

  let closedComplaints = 0;
  if (change.moderationStatus === 'blocked') {
    const now = new Date();
    closedComplaints = await prisma.$transaction((tx) => blockAdInTransaction(tx, adId, adminId, change.reason, now));
  } else {
    await prisma.ad.update({ where: { id: adId }, data: { moderationStatus: 'published', blockReason: null, blockedAt: null } });
  }
  return { ad: await getAdCard(adId), closedComplaints };
}
