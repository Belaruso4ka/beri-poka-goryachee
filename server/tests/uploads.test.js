import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { MAX_UPLOAD_BYTES, UNATTACHED_TTL_MS, cleanupUnattachedUploads } from '../src/services/uploads.js';
import { IMAGES, createAd, createCategory, createMedia, createUser, uploadExists } from './helpers.js';

let owner;
let other;
let category;

beforeAll(async () => {
  owner = await createUser({ name: 'Анна' });
  other = await createUser({ name: 'Борис' });
  category = await createCategory();
});

afterAll(() => prisma.$disconnect());

// Загрузка одного файла в поле file, как это делает браузер (multipart/form-data)
function upload(auth, buffer, { filename = 'photo.jpg', contentType = 'image/jpeg', field = 'file' } = {}) {
  const req = request(app).post('/api/uploads');
  if (auth) req.set('Authorization', auth);
  return req.attach(field, buffer, { filename, contentType });
}

// Загрузить фото и вернуть его id
async function uploadId(auth = owner.auth) {
  const response = await upload(auth, IMAGES.jpeg);
  expect(response.status).toBe(201);
  return response.body.id;
}

function newAd(auth, fields = {}) {
  return request(app).post('/api/ads').set('Authorization', auth)
    .send({ title: 'Велосипед для фото', categoryId: category.id, price: 100, city: 'Брест', ...fields });
}

describe('Загрузка POST /uploads', () => {
  test('гость — 401, файл не сохраняется', async () => {
    const before = await prisma.media.count();
    const response = await upload(undefined, IMAGES.jpeg);
    expect(response.status).toBe(401);
    expect(await prisma.media.count()).toBe(before);
  });

  test('JPEG, PNG и WebP — 201: случайное имя, файл на диске, запись без объявления', async () => {
    const cases = [['jpeg', IMAGES.jpeg, '.jpg'], ['png', IMAGES.png, '.png'], ['webp', IMAGES.webp, '.webp']];
    for (const [type, buffer, ext] of cases) {
      const response = await upload(owner.auth, buffer, { filename: `МоёФото.${type}`, contentType: `image/${type}` });
      expect(response.status).toBe(201);
      expect(response.body.url).toMatch(new RegExp(`^/uploads/[0-9a-f-]{36}\\${ext}$`));
      expect(response.headers.location).toBe(response.body.url);
      expect(uploadExists(response.body.url)).toBe(true);

      const media = await prisma.media.findUnique({ where: { id: response.body.id } });
      expect(media).toMatchObject({ ownerId: owner.user.id, adId: null, mime: `image/${type}`, size: buffer.length });
    }
  });

  test('тип — по содержимому, а не по имени и заявленному типу: текст под видом JPEG и SVG — 400', async () => {
    const text = await upload(owner.auth, Buffer.from('это не картинка'), { filename: 'photo.jpg' });
    const svg = await upload(owner.auth, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      { filename: 'photo.svg', contentType: 'image/svg+xml' });
    const empty = await upload(owner.auth, Buffer.alloc(0));
    expect([text.status, svg.status, empty.status]).toEqual([400, 400, 400]);
    expect(text.body.details).toEqual([expect.objectContaining({ field: 'file' })]);
  });

  test('файл больше 2 МБ — 413, ровно 2 МБ — 201', async () => {
    const exactly = Buffer.alloc(MAX_UPLOAD_BYTES);
    IMAGES.jpeg.copy(exactly);
    const tooBig = Buffer.concat([exactly, Buffer.from([0])]);

    const big = await upload(owner.auth, tooBig);
    expect(big.status).toBe(413);
    const ok = await upload(owner.auth, exactly);
    expect(ok.status).toBe(201);
  });

  test('нет файла, файл в другом поле, два файла, лишнее поле формы — 400', async () => {
    const noFile = await request(app).post('/api/uploads').set('Authorization', owner.auth).send({ file: 'x' });
    const wrongField = await upload(owner.auth, IMAGES.jpeg, { field: 'photo' });
    const twoFiles = await request(app).post('/api/uploads').set('Authorization', owner.auth)
      .attach('file', IMAGES.jpeg, 'a.jpg').attach('file', IMAGES.png, 'b.png');
    const extraField = await request(app).post('/api/uploads').set('Authorization', owner.auth)
      .field('adId', '1').attach('file', IMAGES.jpeg, 'a.jpg');
    expect([noFile.status, wrongField.status, twoFiles.status, extraField.status]).toEqual([400, 400, 400, 400]);
  });
});

describe('Удаление DELETE /uploads/:id', () => {
  test('своя фотография — 204: запись и файл удалены, повтор — 404', async () => {
    const { body } = await upload(owner.auth, IMAGES.png, { filename: 'a.png', contentType: 'image/png' });
    const removed = await request(app).delete(`/api/uploads/${body.id}`).set('Authorization', owner.auth);
    const again = await request(app).delete(`/api/uploads/${body.id}`).set('Authorization', owner.auth);
    expect([removed.status, again.status]).toEqual([204, 404]);
    expect(uploadExists(body.url)).toBe(false);
  });

  test('чужая фотография — 403, файл на месте; гость — 401; неверный id — 404', async () => {
    const { body } = await upload(owner.auth, IMAGES.jpeg);
    const foreign = await request(app).delete(`/api/uploads/${body.id}`).set('Authorization', other.auth);
    const guest = await request(app).delete(`/api/uploads/${body.id}`);
    const badId = await request(app).delete('/api/uploads/abc').set('Authorization', owner.auth);
    expect([foreign.status, guest.status, badId.status]).toEqual([403, 401, 404]);
    expect(uploadExists(body.url)).toBe(true);
  });
});

describe('Фотографии объявления: mediaIds', () => {
  test('публикация с фото: галерея в порядке mediaIds, обложка — в каталоге', async () => {
    const [first, second] = [await uploadId(), await uploadId()];
    const response = await newAd(owner.auth, { title: 'Самокат с фото', mediaIds: [second, first] });
    expect(response.status).toBe(201);
    expect(response.body.media.map((media) => [media.id, media.position])).toEqual([[second, 0], [first, 1]]);
    expect(response.body.media[0].url).toMatch(/^\/uploads\//);

    const catalog = await request(app).get('/api/ads').query({ categoryId: category.id, q: 'самокат с фото' });
    expect(catalog.body.items[0].coverUrl).toBe(response.body.media[0].url);
    expect(catalog.body.items[0]).not.toHaveProperty('media');
  });

  test('объявление без фото: media — пустой массив, coverUrl — null', async () => {
    const response = await newAd(owner.auth, { title: 'Стол без фото' });
    expect(response.body.media).toEqual([]);
    const own = await request(app).get('/api/ads/my').query({ q: 'стол без фото' }).set('Authorization', owner.auth);
    expect(own.body.items[0].coverUrl).toBeNull();
  });

  test('чужая фотография — 400, объявление не создаётся', async () => {
    const foreign = await uploadId(other.auth);
    const before = await prisma.ad.count();
    const response = await newAd(owner.auth, { mediaIds: [foreign] });
    expect(response.status).toBe(400);
    expect(response.body.details).toEqual([expect.objectContaining({ field: 'mediaIds' })]);
    expect(await prisma.ad.count()).toBe(before);
    expect((await prisma.media.findUnique({ where: { id: foreign } })).adId).toBeNull();
  });

  test('фото, уже прикреплённое к другому объявлению, — 400', async () => {
    const id = await uploadId();
    expect((await newAd(owner.auth, { mediaIds: [id] })).status).toBe(201);
    const response = await newAd(owner.auth, { mediaIds: [id] });
    expect(response.status).toBe(400);
    expect(response.body.details[0].message).toMatch(/другому объявлению/);
  });

  test('больше 5 фото и повторы в mediaIds — 400', async () => {
    const ids = [];
    for (let i = 0; i < 6; i += 1) ids.push(await uploadId());
    const six = await newAd(owner.auth, { mediaIds: ids });
    const duplicate = await newAd(owner.auth, { mediaIds: [ids[0], ids[0]] });
    expect([six.status, duplicate.status]).toEqual([400, 400]);
    const five = await newAd(owner.auth, { mediaIds: ids.slice(0, 5) });
    expect(five.status).toBe(201);
    expect(five.body.media).toHaveLength(5);
  });

  test('PATCH с mediaIds меняет порядок и удаляет откреплённые фото вместе с файлами', async () => {
    const [a, b, c] = [await uploadId(), await uploadId(), await uploadId()];
    const created = await newAd(owner.auth, { mediaIds: [a, b] });
    const removedUrl = created.body.media.find((media) => media.id === a).url;

    const response = await request(app).patch(`/api/ads/${created.body.id}`).set('Authorization', owner.auth)
      .send({ mediaIds: [c, b] });
    expect(response.status).toBe(200);
    expect(response.body.media.map((media) => media.id)).toEqual([c, b]);
    expect(await prisma.media.findUnique({ where: { id: a } })).toBeNull();
    expect(uploadExists(removedUrl)).toBe(false);
  });

  test('PATCH без mediaIds фото не трогает, PUT без mediaIds открепляет все', async () => {
    const id = await uploadId();
    const created = await newAd(owner.auth, { mediaIds: [id] });
    const adId = created.body.id;

    const patch = await request(app).patch(`/api/ads/${adId}`).set('Authorization', owner.auth).send({ price: 90 });
    expect(patch.body.media).toHaveLength(1);

    const put = await request(app).put(`/api/ads/${adId}`).set('Authorization', owner.auth)
      .send({ title: 'Велосипед без фото', categoryId: category.id, price: 90, city: 'Брест' });
    expect(put.status).toBe(200);
    expect(put.body.media).toEqual([]);
    expect(uploadExists(created.body.media[0].url)).toBe(false);
  });

  test('чужому объявлению свои фото не прикрепить — 403, фото остаётся свободным', async () => {
    const created = await newAd(owner.auth);
    const id = await uploadId(other.auth);
    const response = await request(app).patch(`/api/ads/${created.body.id}`).set('Authorization', other.auth)
      .send({ mediaIds: [id] });
    expect(response.status).toBe(403);
    expect((await prisma.media.findUnique({ where: { id } })).adId).toBeNull();
  });

  test('удаление объявления удаляет записи и файлы его фотографий', async () => {
    const [a, b] = [await uploadId(), await uploadId()];
    const created = await newAd(owner.auth, { mediaIds: [a, b] });
    const remove = await request(app).delete(`/api/ads/${created.body.id}`).set('Authorization', owner.auth);
    expect(remove.status).toBe(204);
    expect(await prisma.media.count({ where: { id: { in: [a, b] } } })).toBe(0);
    expect(created.body.media.map((media) => uploadExists(media.url))).toEqual([false, false]);
  });

  test('удаление фото из галереи своего объявления: обложкой становится следующее', async () => {
    const [a, b] = [await uploadId(), await uploadId()];
    const created = await newAd(owner.auth, { mediaIds: [a, b] });
    await request(app).delete(`/api/uploads/${a}`).set('Authorization', owner.auth).expect(204);

    const card = await request(app).get(`/api/ads/${created.body.id}`);
    expect(card.body.media.map((media) => media.id)).toEqual([b]);
  });
});

describe('Очистка неприкреплённых фотографий', () => {
  test('удаляются только неприкреплённые старше суток — записи и файлы', async () => {
    const ad = await createAd(owner.user.id, category.id);
    const longAgo = new Date(Date.now() - UNATTACHED_TTL_MS - 60_000);
    const stale = await createMedia(owner.user.id, { createdAt: longAgo });
    const fresh = await createMedia(owner.user.id);
    const attached = await createMedia(owner.user.id, { adId: ad.id, createdAt: longAgo });

    const removed = await cleanupUnattachedUploads();
    expect(removed).toBe(1);
    expect(await prisma.media.findUnique({ where: { id: stale.id } })).toBeNull();
    expect(uploadExists(stale.filename)).toBe(false);
    expect(await prisma.media.count({ where: { id: { in: [fresh.id, attached.id] } } })).toBe(2);
    expect([uploadExists(fresh.filename), uploadExists(attached.filename)]).toEqual([true, true]);
  });
});
