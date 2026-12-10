import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { prisma } from '../db.js';
import { UPLOADS_DIR } from '../config.js';
import { ForbiddenError, NotFoundError, fieldError } from '../errors.js';
import { logEvent, logger } from '../logger.js';

// Фотографии объявлений (подраздел 2.4.1 Проектирования): загрузка до сохранения объявления,
// удаление своей фотографии, удаление файлов и очистка неприкреплённых загрузок

// 2 МБ: столько multer пропускает в память (middleware/upload.js), больше — 413
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

// Фото, не прикреплённое к объявлению за сутки, удаляется; очистка запускается раз в час
export const UNATTACHED_TTL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

// Сигнатура PNG — первые 8 байт любого PNG-файла
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Тип изображения по первым байтам файла (сигнатуре), а не по имени и не по типу, который заявил клиент:
 * их подделать легко. SVG не принимается: в нём может быть скрипт.
 * @param {Buffer} buffer содержимое файла
 * @returns {{ mime: string, ext: string } | null} null — не JPEG, не PNG и не WebP
 */
export function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { mime: 'image/png', ext: '.png' };
  }
  // WebP — контейнер RIFF: «RIFF», 4 байта длины, затем «WEBP»
  if (buffer.length >= 12 && buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') {
    return { mime: 'image/webp', ext: '.webp' };
  }
  return null;
}

// Адрес файла в БД не хранится: он вычисляется из имени (сервер отдаёт каталог uploads по адресу /uploads)
export function mediaUrl(filename) {
  return `/uploads/${filename}`;
}

/**
 * Удаляет файлы фотографий с диска. Вызывается после того, как записи уже удалены из БД:
 * если файла нет — не страшно, другая ошибка только пишется в журнал (лишний файл безвреден).
 * Имена берутся из БД (UUID или seed-…), поэтому выйти за пределы каталога uploads они не могут
 * @param {string[]} filenames
 */
export async function removeFiles(filenames) {
  await Promise.all(filenames.map(async (filename) => {
    try {
      await unlink(join(UPLOADS_DIR, filename));
    } catch (error) {
      if (error.code !== 'ENOENT') logger.warn({ err: error, filename }, 'Не удалось удалить файл фотографии');
    }
  }));
}

/**
 * POST /uploads: проверяет сигнатуру, сохраняет файл под случайным именем и создаёт запись Media без объявления.
 * multer уже проверил размер и держит файл в памяти, поэтому на диск попадает только картинка
 * @param {number} ownerId кто загрузил
 * @param {{ buffer: Buffer, size: number }} file файл от multer
 */
export async function saveUpload(ownerId, file) {
  const type = detectImageType(file.buffer);
  if (!type) {
    throw fieldError('file', 'Допустимы только изображения JPEG, PNG и WebP (тип определяется по содержимому файла)');
  }

  // Случайное имя: файлы не перезаписывают друг друга, а адрес нельзя угадать перебором
  const filename = `${randomUUID()}${type.ext}`;
  await mkdir(UPLOADS_DIR, { recursive: true });
  // flag 'wx' — ошибка, если такой файл вдруг уже есть, вместо молчаливой перезаписи
  await writeFile(join(UPLOADS_DIR, filename), file.buffer, { flag: 'wx' });

  try {
    return await prisma.media.create({
      data: { filename, mime: type.mime, size: file.size, ownerId },
      select: { id: true, filename: true, mime: true, size: true },
    });
  } catch (error) {
    // Запись не создалась — файл без записи никто бы не удалил
    await removeFiles([filename]);
    throw error;
  }
}

/**
 * DELETE /uploads/:id: удалить свою фотографию — и ещё не прикреплённую, и из галереи своего объявления.
 * Чужая — 403 (таблица 2.13)
 * @returns {Promise<{ adId: number | null }>} объявление, из галереи которого ушло фото (для журнала)
 */
export async function deleteUpload(id, userId) {
  const media = await prisma.media.findUnique({ where: { id } });
  if (!media) throw new NotFoundError(`Фотография с id ${id} не найдена`);
  if (media.ownerId !== userId) throw new ForbiddenError('Удалить фотографию может только тот, кто её загрузил');

  await prisma.media.delete({ where: { id } });
  await removeFiles([media.filename]);
  return { adId: media.adId };
}

/**
 * Удаляет фотографии, которые дольше суток не прикреплены к объявлению: и записи, и файлы.
 * Удаление условное (WHERE id = … AND adId IS NULL): если фото прикрепили к объявлению
 * между поиском и удалением, оно останется
 * @param {{ now?: Date, ttlMs?: number }} [options] now и ttlMs подменяются в тестах
 * @returns {Promise<number>} сколько фотографий удалено
 */
export async function cleanupUnattachedUploads({ now = new Date(), ttlMs = UNATTACHED_TTL_MS } = {}) {
  const stale = await prisma.media.findMany({
    where: { adId: null, createdAt: { lt: new Date(now.getTime() - ttlMs) } },
    select: { id: true, filename: true },
  });

  let removed = 0;
  for (const media of stale) {
    const { count } = await prisma.media.deleteMany({ where: { id: media.id, adId: null } });
    if (count === 1) {
      await removeFiles([media.filename]);
      removed += 1;
    }
  }
  return removed;
}

/**
 * Запускает очистку при старте сервера и затем раз в час (вызывается из server.js, в тестах не работает).
 * unref(): таймер не мешает процессу завершиться
 */
export function startUploadsCleanup() {
  async function run() {
    try {
      const removed = await cleanupUnattachedUploads();
      logEvent(null, 'upload.cleanup', { removed });
    } catch (error) {
      logger.error({ err: error }, 'Очистка неприкреплённых фотографий не удалась');
    }
  }

  run();
  const timer = setInterval(run, CLEANUP_INTERVAL_MS);
  timer.unref();
  return timer;
}
