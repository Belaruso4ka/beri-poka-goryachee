import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { AUTO_CLOSE_COMMENT } from '../src/services/moderation.js';
import { IMAGES, createAd, createCategory, createUser } from './helpers.js';

let owner;
let author;
let secondAuthor;
let admin;
let category;

beforeAll(async () => {
  owner = await createUser({ name: 'Анна' });
  author = await createUser({ name: 'Борис' });
  secondAuthor = await createUser({ name: 'Галина' });
  admin = await createUser({ role: 'admin', name: 'Админ' });
  category = await createCategory();
});

afterAll(() => prisma.$disconnect());

function complain(auth, body) {
  return request(app).post('/api/moderation/complaints').set('Authorization', auth).send(body);
}

function decide(auth, complaintId, body) {
  return request(app).patch(`/api/moderation/complaints/${complaintId}`).set('Authorization', auth).send(body);
}

function moderateAd(auth, adId, body) {
  return request(app).patch(`/api/moderation/ads/${adId}`).set('Authorization', auth).send(body);
}

// Есть ли объявление в публичном каталоге (поиск в категории этого файла)
async function inCatalog(adId) {
  const response = await request(app).get('/api/ads').query({ categoryId: category.id, limit: 100 });
  return response.body.items.some((item) => item.id === adId);
}

describe('Жалоба POST /moderation/complaints', () => {
  let ad;

  beforeAll(async () => {
    ad = await createAd(owner.user.id, category.id, { title: 'Коляска' });
  });

  test('жалоба на чужое объявление — 201, состояние open', async () => {
    const response = await complain(author.auth, { adId: ad.id, reason: 'spam' });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      reason: 'spam', comment: null, status: 'open', decisionComment: null, resolvedBy: null,
      ad: { id: ad.id, title: 'Коляска', moderationStatus: 'published', owner: { id: owner.user.id, name: 'Анна' } },
      author: { id: author.user.id, name: 'Борис' },
    });
  });

  test('повторная жалоба того же пользователя — 409', async () => {
    const response = await complain(author.auth, { adId: ad.id, reason: 'fraud' });
    expect(response.status).toBe(409);
  });

  test('на своё объявление — 400', async () => {
    const response = await complain(owner.auth, { adId: ad.id, reason: 'spam' });
    expect(response.status).toBe(400);
  });

  test('на невидимое объявление — 404: заблокированное, у заблокированного продавца, несуществующее', async () => {
    const blocked = await createAd(owner.user.id, category.id, { moderationStatus: 'blocked', blockReason: 'Мошенничество' });
    const blockedSeller = await createUser({ isBlocked: true });
    const hidden = await createAd(blockedSeller.user.id, category.id);
    const statuses = [];
    for (const adId of [blocked.id, hidden.id, 999999]) statuses.push((await complain(author.auth, { adId, reason: 'spam' })).status);
    expect(statuses).toEqual([404, 404, 404]);
  });

  test('проверка тела: причина other без комментария, неизвестная причина, лишнее поле — 400; гость — 401', async () => {
    const other = await complain(secondAuthor.auth, { adId: ad.id, reason: 'other' });
    const unknown = await complain(secondAuthor.auth, { adId: ad.id, reason: 'boring' });
    const extra = await complain(secondAuthor.auth, { adId: ad.id, reason: 'spam', status: 'resolved' });
    const guest = await request(app).post('/api/moderation/complaints').send({ adId: ad.id, reason: 'spam' });
    expect([other.status, unknown.status, extra.status, guest.status]).toEqual([400, 400, 400, 401]);
    expect(other.body.details).toEqual([expect.objectContaining({ field: 'comment' })]);
  });
});

describe('Права: модерация только для администратора', () => {
  test('пользователь — 403 на очередь, решение, список и блокировку; гость — 401', async () => {
    const ad = await createAd(owner.user.id, category.id);
    const { body: complaint } = await complain(author.auth, { adId: ad.id, reason: 'spam' });
    const asUser = [
      await request(app).get('/api/moderation/complaints').set('Authorization', author.auth),
      await decide(author.auth, complaint.id, { decision: 'reject' }),
      await request(app).get('/api/moderation/ads').set('Authorization', owner.auth),
      await moderateAd(owner.auth, ad.id, { moderationStatus: 'blocked', reason: 'Сам себя' }),
    ];
    expect(asUser.map((response) => response.status)).toEqual([403, 403, 403, 403]);
    const guest = await request(app).get('/api/moderation/complaints');
    expect(guest.status).toBe(401);
  });
});

describe('Решение по жалобе PATCH /moderation/complaints/:id', () => {
  test('block: объявление заблокировано с причиной, все открытые жалобы на него закрыты', async () => {
    const ad = await createAd(owner.user.id, category.id, { title: 'Шкаф' });
    const { body: first } = await complain(author.auth, { adId: ad.id, reason: 'fraud', comment: 'Просит предоплату' });
    const { body: second } = await complain(secondAuthor.auth, { adId: ad.id, reason: 'spam' });

    const response = await decide(admin.auth, first.id, { decision: 'block', comment: 'Просьба о предоплате на карту' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'resolved',
      decisionComment: 'Просьба о предоплате на карту',
      resolvedBy: { id: admin.user.id },
      ad: { moderationStatus: 'blocked', blockReason: 'Просьба о предоплате на карту' },
    });
    expect(response.body.resolvedAt).toEqual(expect.any(String));

    const closed = await prisma.complaint.findUnique({ where: { id: second.id } });
    expect(closed).toMatchObject({ status: 'resolved', decisionComment: AUTO_CLOSE_COMMENT, resolvedById: admin.user.id });

    // Объявление пропало из каталога, по ссылке гостю — 404, владелец видит причину в «Моих объявлениях»
    expect(await inCatalog(ad.id)).toBe(false);
    expect((await request(app).get(`/api/ads/${ad.id}`)).status).toBe(404);
    const own = await request(app).get('/api/ads/my').query({ moderationStatus: 'blocked', categoryId: category.id })
      .set('Authorization', owner.auth);
    expect(own.body.items.find((item) => item.id === ad.id).blockReason).toBe('Просьба о предоплате на карту');
  });

  test('повторное решение по рассмотренной жалобе — 409', async () => {
    const ad = await createAd(owner.user.id, category.id);
    const { body: complaint } = await complain(author.auth, { adId: ad.id, reason: 'spam' });
    const first = await decide(admin.auth, complaint.id, { decision: 'reject' });
    const again = await decide(admin.auth, complaint.id, { decision: 'block', comment: 'Передумал, блокирую' });
    expect([first.status, again.status]).toEqual([200, 409]);
    expect((await prisma.ad.findUnique({ where: { id: ad.id } })).moderationStatus).toBe('published');
  });

  test('условное обновление: жалобу прочитали открытой, но решение уже принято — 409, ничего не меняется', async () => {
    const ad = await createAd(owner.user.id, category.id);
    const { body: complaint } = await complain(author.auth, { adId: ad.id, reason: 'spam' });
    await decide(admin.auth, complaint.id, { decision: 'reject', comment: 'Нарушений нет' }).expect(200);

    // Имитация двух администраторов: второй прочитал жалобу до того, как первый зафиксировал решение.
    // Проверку до транзакции он прошёл, остановить его должно только условие WHERE status = open
    const { complaint: delegate } = prisma;
    const original = delegate.findUnique;
    delegate.findUnique = async (...args) => ({ ...(await original.apply(delegate, args)), status: 'open' });
    let late;
    try {
      late = await decide(admin.auth, complaint.id, { decision: 'block', comment: 'Блокирую по жалобе' });
    } finally {
      delegate.findUnique = original;
    }

    expect(late.status).toBe(409);
    expect(await prisma.complaint.findUnique({ where: { id: complaint.id } }))
      .toMatchObject({ status: 'rejected', decisionComment: 'Нарушений нет' });
    expect((await prisma.ad.findUnique({ where: { id: ad.id } })).moderationStatus).toBe('published');
  });

  test('два администратора одновременно: одно решение применяется, второе — 409', async () => {
    const otherAdmin = await createUser({ role: 'admin' });
    const ad = await createAd(owner.user.id, category.id);
    const { body: complaint } = await complain(author.auth, { adId: ad.id, reason: 'spam' });
    const responses = await Promise.all([
      decide(admin.auth, complaint.id, { decision: 'block', comment: 'Спам в объявлении' }),
      decide(otherAdmin.auth, complaint.id, { decision: 'reject' }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
  });

  test('reject: жалоба отклонена, объявление остаётся в каталоге', async () => {
    const ad = await createAd(owner.user.id, category.id, { title: 'Кроссовки' });
    const { body: complaint } = await complain(author.auth, { adId: ad.id, reason: 'other', comment: 'Похоже на подделку' });
    const response = await decide(admin.auth, complaint.id, { decision: 'reject', comment: 'Нарушений не найдено' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'rejected', decisionComment: 'Нарушений не найдено', ad: { moderationStatus: 'published' } });
    expect(await inCatalog(ad.id)).toBe(true);
  });

  test('block без комментария — 400, неизвестная жалоба — 404', async () => {
    const ad = await createAd(owner.user.id, category.id);
    const { body: complaint } = await complain(author.auth, { adId: ad.id, reason: 'spam' });
    const noComment = await decide(admin.auth, complaint.id, { decision: 'block' });
    const missing = await decide(admin.auth, 999999, { decision: 'reject' });
    expect([noComment.status, missing.status]).toEqual([400, 404]);
  });
});

describe('Очередь жалоб GET /moderation/complaints', () => {
  test('по умолчанию — открытые, старые сверху; фильтр по состоянию; неверное состояние — 400', async () => {
    const ad = await createAd(owner.user.id, category.id);
    const { body: older } = await complain(author.auth, { adId: ad.id, reason: 'spam' });
    const { body: newer } = await complain(secondAuthor.auth, { adId: ad.id, reason: 'wrong_category' });

    const open = await request(app).get('/api/moderation/complaints').query({ limit: 100 }).set('Authorization', admin.auth);
    expect(open.status).toBe(200);
    expect(open.body.items.every((item) => item.status === 'open')).toBe(true);
    const ids = open.body.items.map((item) => item.id);
    expect(ids.indexOf(older.id)).toBeLessThan(ids.indexOf(newer.id));

    const rejected = await request(app).get('/api/moderation/complaints').query({ status: 'rejected' }).set('Authorization', admin.auth);
    expect(rejected.body.items.every((item) => item.status === 'rejected')).toBe(true);

    const invalid = await request(app).get('/api/moderation/complaints').query({ status: 'closed' }).set('Authorization', admin.auth);
    expect(invalid.status).toBe(400);
  });
});

describe('Объявления для администратора /moderation/ads', () => {
  test('прямая блокировка закрывает открытые жалобы; разблокировка возвращает объявление в каталог', async () => {
    const ad = await createAd(owner.user.id, category.id, { title: 'Платье' });
    const { body: complaint } = await complain(author.auth, { adId: ad.id, reason: 'prohibited' });

    const block = await moderateAd(admin.auth, ad.id, { moderationStatus: 'blocked', reason: 'Запрещённый товар' });
    expect(block.status).toBe(200);
    expect(block.body).toMatchObject({ id: ad.id, moderationStatus: 'blocked', blockReason: 'Запрещённый товар' });
    expect(await prisma.complaint.findUnique({ where: { id: complaint.id } }))
      .toMatchObject({ status: 'resolved', decisionComment: AUTO_CLOSE_COMMENT });
    expect(await inCatalog(ad.id)).toBe(false);

    const unblock = await moderateAd(admin.auth, ad.id, { moderationStatus: 'published' });
    expect(unblock.status).toBe(200);
    expect(unblock.body).toMatchObject({ moderationStatus: 'published', blockReason: null });
    expect(await inCatalog(ad.id)).toBe(true);
    expect((await prisma.ad.findUnique({ where: { id: ad.id } })).blockedAt).toBeNull();
  });

  test('блокировка без причины и лишние поля — 400, несуществующее объявление — 404', async () => {
    const ad = await createAd(owner.user.id, category.id);
    const noReason = await moderateAd(admin.auth, ad.id, { moderationStatus: 'blocked' });
    const extra = await moderateAd(admin.auth, ad.id, { moderationStatus: 'published', reason: 'Лишнее' });
    const unknown = await moderateAd(admin.auth, ad.id, { moderationStatus: 'hidden' });
    const missing = await moderateAd(admin.auth, 999999, { moderationStatus: 'published' });
    expect([noReason.status, extra.status, unknown.status, missing.status]).toEqual([400, 400, 400, 404]);
  });

  test('список: заблокированные, проданные и объявления заблокированных продавцов тоже видны', async () => {
    const blockedSeller = await createUser({ isBlocked: true });
    const hidden = await createAd(blockedSeller.user.id, category.id, { title: 'Ноутбук заблокированного' });
    const sold = await createAd(owner.user.id, category.id, { title: 'Проданный ноутбук', status: 'sold' });
    const blocked = await createAd(owner.user.id, category.id, { title: 'Заблокированный ноутбук', moderationStatus: 'blocked', blockReason: 'Спам' });

    const all = await request(app).get('/api/moderation/ads').query({ q: 'ноутбук', limit: 100 }).set('Authorization', admin.auth);
    expect(all.status).toBe(200);
    expect(all.body.items.map((item) => item.id)).toEqual(expect.arrayContaining([hidden.id, sold.id, blocked.id]));

    const onlyBlocked = await request(app).get('/api/moderation/ads').query({ moderationStatus: 'blocked', q: 'ноутбук' })
      .set('Authorization', admin.auth);
    expect(onlyBlocked.body.items.map((item) => item.id)).toEqual([blocked.id]);
  });
});

describe('Сценарий приёмки: публикация → жалоба → модерация', () => {
  test('объявление с фото публикуется, после жалобы и блокировки исчезает из каталога, владелец видит причину', async () => {
    // 1. Анна загружает фото и публикует объявление
    const photo = await request(app).post('/api/uploads').set('Authorization', owner.auth)
      .attach('file', IMAGES.jpeg, { filename: 'sanki.jpg', contentType: 'image/jpeg' });
    expect(photo.status).toBe(201);
    const published = await request(app).post('/api/ads').set('Authorization', owner.auth)
      .send({ title: 'Санки деревянные', categoryId: category.id, price: 0, city: 'Брест', mediaIds: [photo.body.id] });
    expect(published.status).toBe(201);
    const adId = published.body.id;

    // 2. Борис находит объявление в каталоге и жалуется
    const found = await request(app).get('/api/ads').query({ q: 'санки деревянные' });
    expect(found.body.items.map((item) => item.id)).toContain(adId);
    const complaint = await complain(author.auth, { adId, reason: 'fraud', comment: 'Просит предоплату' });
    expect(complaint.status).toBe(201);

    // 3. Администратор видит жалобу в очереди и блокирует объявление
    const queue = await request(app).get('/api/moderation/complaints').query({ limit: 100 }).set('Authorization', admin.auth);
    expect(queue.body.items.map((item) => item.id)).toContain(complaint.body.id);
    const decision = await decide(admin.auth, complaint.body.id, { decision: 'block', comment: 'Мошенничество: предоплата' });
    expect(decision.status).toBe(200);

    // 4. Объявления нет в каталоге, гостю и Борису — 404, Анна видит причину блокировки
    const after = await request(app).get('/api/ads').query({ q: 'санки деревянные' });
    expect(after.body.items.map((item) => item.id)).not.toContain(adId);
    expect((await request(app).get(`/api/ads/${adId}`).set('Authorization', author.auth)).status).toBe(404);
    const own = await request(app).get(`/api/ads/${adId}`).set('Authorization', owner.auth);
    expect(own.body).toMatchObject({ moderationStatus: 'blocked', blockReason: 'Мошенничество: предоплата' });
    expect(own.body.media).toHaveLength(1);
  });
});
