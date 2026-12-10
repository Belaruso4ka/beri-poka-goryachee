import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { createAd, createCategory, createUser } from './helpers.js';

let seller;
let buyer;
let stranger;
let admin;
let category;
let ad;

beforeAll(async () => {
  seller = await createUser({ name: 'Анна' });
  buyer = await createUser({ name: 'Борис' });
  stranger = await createUser({ name: 'Галина' });
  admin = await createUser({ role: 'admin', name: 'Админ' });
  category = await createCategory();
  ad = await createAd(seller.user.id, category.id, { title: 'Велосипед' });
});

afterAll(() => prisma.$disconnect());

function startChat(auth, adId) {
  return request(app).post('/api/chats').set('Authorization', auth).send({ adId });
}

function send(auth, chatId, text) {
  return request(app).post(`/api/chats/${chatId}/messages`).set('Authorization', auth).send({ text });
}

// Диалог пользователя из списка GET /chats
async function chatInList(auth, chatId) {
  const response = await request(app).get('/api/chats').set('Authorization', auth);
  expect(response.status).toBe(200);
  return response.body.find((chat) => chat.id === chatId);
}

describe('Начало диалога POST /chats', () => {
  test('новый диалог — 201 и Location, повторный запрос — 200 с тем же диалогом', async () => {
    const created = await startChat(buyer.auth, ad.id);
    expect(created.status).toBe(201);
    expect(created.headers.location).toBe(`/api/chats/${created.body.id}`);
    expect(created.body).toEqual({
      id: expect.any(Number),
      ad: { id: ad.id, title: 'Велосипед', coverUrl: null },
      companion: { id: seller.user.id, name: 'Анна' },
      lastMessage: null,
      unreadCount: 0,
    });

    const again = await startChat(buyer.auth, ad.id);
    expect(again.status).toBe(200);
    expect(again.body.id).toBe(created.body.id);
  });

  test('пять параллельных запросов: один 201, остальные 200, в БД один диалог', async () => {
    const racing = await createAd(seller.user.id, category.id, { title: 'Пять запросов' });
    const responses = await Promise.all([1, 2, 3, 4, 5].map(() => startChat(stranger.auth, racing.id)));
    expect(responses.map((response) => response.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(new Set(responses.map((response) => response.body.id)).size).toBe(1);
    expect(await prisma.conversation.count({ where: { adId: racing.id, buyerId: stranger.user.id } })).toBe(1);
  });

  test('гонка: диалог создан между поиском и вставкой — нарушение уникальности, ответ 200 с этим диалогом', async () => {
    const racing = await createAd(seller.user.id, category.id, { title: 'Гонка' });
    const first = await startChat(stranger.auth, racing.id);

    // Имитация гонки: первый поиск второго запроса «не видит» диалог, будто его создали сразу после поиска.
    // Тогда create нарушит уникальность (adId, buyerId), и сервер должен найти диалог повторно
    const { conversation } = prisma;
    const original = conversation.findUnique;
    let calls = 0;
    conversation.findUnique = (...args) => {
      calls += 1;
      return calls === 1 ? Promise.resolve(null) : original.apply(conversation, args);
    };
    let second;
    try {
      second = await startChat(stranger.auth, racing.id);
    } finally {
      conversation.findUnique = original;
    }

    expect(calls).toBe(2);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);
  });

  test('своё объявление — 400', async () => {
    const response = await startChat(seller.auth, ad.id);
    expect(response.status).toBe(400);
  });

  test('заблокированное, несуществующее объявление — 404; неверное тело — 400; гость — 401', async () => {
    const blocked = await createAd(seller.user.id, category.id, { moderationStatus: 'blocked', blockReason: 'Спам' });
    const hidden = await startChat(buyer.auth, blocked.id);
    const missing = await startChat(buyer.auth, 999999);
    const invalid = await startChat(buyer.auth, 'abc');
    const guest = await request(app).post('/api/chats').send({ adId: ad.id });
    expect([hidden.status, missing.status, invalid.status, guest.status]).toEqual([404, 404, 400, 401]);
  });

  test('проданное: новый диалог — 409, а начатый раньше открывается — 200', async () => {
    const sold = await createAd(seller.user.id, category.id, { title: 'Санки' });
    const before = await startChat(buyer.auth, sold.id);
    await prisma.ad.update({ where: { id: sold.id }, data: { status: 'sold' } });

    const existing = await startChat(buyer.auth, sold.id);
    const fresh = await startChat(stranger.auth, sold.id);
    expect([existing.status, fresh.status]).toEqual([200, 409]);
    expect(existing.body.id).toBe(before.body.id);
  });
});

describe('Доступ к диалогу', () => {
  let chatId;

  beforeAll(async () => {
    chatId = (await startChat(buyer.auth, ad.id)).body.id;
  });

  test('участники видят диалог, чужой и администратор — 404', async () => {
    const statuses = [];
    for (const user of [buyer, seller, stranger, admin]) {
      statuses.push((await request(app).get(`/api/chats/${chatId}`).set('Authorization', user.auth)).status);
    }
    expect(statuses).toEqual([200, 200, 404, 404]);
  });

  test('чужой не читает сообщения, не пишет и не отмечает прочитанным — 404', async () => {
    const read = await request(app).get(`/api/chats/${chatId}/messages`).set('Authorization', stranger.auth);
    const write = await send(stranger.auth, chatId, 'Привет');
    const mark = await request(app).post(`/api/chats/${chatId}/read`).set('Authorization', admin.auth);
    expect([read.status, write.status, mark.status]).toEqual([404, 404, 404]);
  });

  test('несуществующий и неверный id — 404, гость — 401', async () => {
    const missing = await request(app).get('/api/chats/999999').set('Authorization', buyer.auth);
    const badId = await request(app).get('/api/chats/abc/messages').set('Authorization', buyer.auth);
    const guest = await request(app).get('/api/chats');
    expect([missing.status, badId.status, guest.status]).toEqual([404, 404, 401]);
  });
});

describe('Сообщения и непрочитанные', () => {
  let chatId;

  beforeAll(async () => {
    const own = await createAd(seller.user.id, category.id, { title: 'Калькулятор' });
    chatId = (await startChat(buyer.auth, own.id)).body.id;
  });

  test('диалог без сообщений в списке не показывается', async () => {
    expect(await chatInList(buyer.auth, chatId)).toBeUndefined();
  });

  test('сообщение — 201; пробелы по краям обрезаются; пустое и длиннее 1000 символов — 400', async () => {
    const ok = await send(buyer.auth, chatId, '  Здравствуйте! Ещё продаётся?  ');
    expect(ok.status).toBe(201);
    expect(ok.body).toEqual({ id: expect.any(Number), text: 'Здравствуйте! Ещё продаётся?', createdAt: expect.any(String), senderId: buyer.user.id });

    const blank = await send(buyer.auth, chatId, '   ');
    const long = await send(buyer.auth, chatId, 'а'.repeat(1001));
    expect([blank.status, long.status]).toEqual([400, 400]);
  });

  test('непрочитанные: у продавца — сообщения покупателя, у отправителя — 0; /read обнуляет', async () => {
    await send(buyer.auth, chatId, 'Можно посмотреть завтра?');

    const sellerView = await chatInList(seller.auth, chatId);
    expect(sellerView).toMatchObject({
      unreadCount: 2,
      companion: { id: buyer.user.id, name: 'Борис' },
      lastMessage: { text: 'Можно посмотреть завтра?', senderId: buyer.user.id },
    });
    expect((await chatInList(buyer.auth, chatId)).unreadCount).toBe(0);

    const mark = await request(app).post(`/api/chats/${chatId}/read`).set('Authorization', seller.auth);
    expect(mark.status).toBe(204);
    expect((await chatInList(seller.auth, chatId)).unreadCount).toBe(0);

    await send(buyer.auth, chatId, 'Жду ответа');
    expect((await chatInList(seller.auth, chatId)).unreadCount).toBe(1);
  });

  test('companionLastReadAt: покупатель видит, когда продавец открывал диалог', async () => {
    await request(app).post(`/api/chats/${chatId}/read`).set('Authorization', seller.auth).expect(204);
    const page = await request(app).get(`/api/chats/${chatId}/messages`).set('Authorization', buyer.auth);
    const lastSent = page.body.items.at(-1).createdAt;
    expect(new Date(page.body.companionLastReadAt).getTime()).toBeGreaterThanOrEqual(new Date(lastSent).getTime());
  });

  test('ответ продавца поднимает диалог в списке покупателя и даёт ему непрочитанное', async () => {
    const other = await createAd(seller.user.id, category.id, { title: 'Лыжи' });
    const otherChat = (await startChat(buyer.auth, other.id)).body.id;
    await send(buyer.auth, otherChat, 'Лыжи ещё есть?');
    await send(seller.auth, chatId, 'Да, приходите в 18:00');

    const list = (await request(app).get('/api/chats').set('Authorization', buyer.auth)).body;
    expect(list[0]).toMatchObject({ id: chatId, unreadCount: 1, lastMessage: { senderId: seller.user.id } });
  });
});

describe('Лента сообщений порциями', () => {
  let chatId;
  let sentIds;

  beforeAll(async () => {
    const own = await createAd(seller.user.id, category.id, { title: 'Шахматы' });
    chatId = (await startChat(buyer.auth, own.id)).body.id;
    sentIds = [];
    for (let i = 1; i <= 5; i += 1) sentIds.push((await send(i % 2 ? buyer.auth : seller.auth, chatId, `Сообщение ${i}`)).body.id);
  });

  test('по 2: самые новые по возрастанию, hasMore; затем более ранние через before', async () => {
    const url = `/api/chats/${chatId}/messages`;
    const first = await request(app).get(url).query({ limit: 2 }).set('Authorization', buyer.auth);
    expect(first.body.items.map((message) => message.id)).toEqual(sentIds.slice(3));
    expect(first.body.hasMore).toBe(true);

    const second = await request(app).get(url).query({ limit: 2, before: first.body.items[0].id }).set('Authorization', seller.auth);
    expect(second.body.items.map((message) => message.id)).toEqual(sentIds.slice(1, 3));
    expect(second.body.hasMore).toBe(true);

    const last = await request(app).get(url).query({ limit: 2, before: second.body.items[0].id }).set('Authorization', buyer.auth);
    expect(last.body.items.map((message) => message.id)).toEqual(sentIds.slice(0, 1));
    expect(last.body.hasMore).toBe(false);
  });

  test('неверные параметры — 400', async () => {
    const url = `/api/chats/${chatId}/messages`;
    const badBefore = await request(app).get(url).query({ before: 'x' }).set('Authorization', buyer.auth);
    const badLimit = await request(app).get(url).query({ limit: 500 }).set('Authorization', buyer.auth);
    expect([badBefore.status, badLimit.status]).toEqual([400, 400]);
  });
});

describe('Удаление объявления', () => {
  test('переписка сохраняется, ad в диалоге — null', async () => {
    const own = await createAd(seller.user.id, category.id, { title: 'Удаляемое' });
    const chatId = (await startChat(buyer.auth, own.id)).body.id;
    await send(buyer.auth, chatId, 'Беру!');
    await request(app).delete(`/api/ads/${own.id}`).set('Authorization', seller.auth).expect(204);

    const chat = await request(app).get(`/api/chats/${chatId}`).set('Authorization', buyer.auth);
    expect(chat.status).toBe(200);
    expect(chat.body.ad).toBeNull();
    expect(chat.body.lastMessage.text).toBe('Беру!');
  });
});
