// Сжатие фотографии в браузере перед загрузкой (алгоритм 2.4.1, шаг 1): большая сторона — до 1600 px,
// JPEG с качеством 0,85. Перекодирование через canvas заодно убирает метаданные EXIF, в том числе
// координаты съёмки: в новый файл попадают только пиксели

export const MAX_SIDE = 1600;
export const JPEG_QUALITY = 0.85;
// Какие файлы можно выбрать. Сервер принимает те же три формата (тип — по сигнатуре файла)
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// Исходник больше 20 МБ не открываем: декодирование заняло бы сотни мегабайт памяти
export const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
// Ограничение сервера на файл (multer, 413)
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/**
 * Размеры после уменьшения: пропорции сохраняются, большая сторона — не больше maxSide.
 * Маленькое изображение не увеличивается: растянутые пиксели качества не добавят
 * @param {number} width ширина исходного изображения, px
 * @param {number} height высота, px
 * @param {number} [maxSide] предел большей стороны, px
 * @returns {{ width: number, height: number }}
 */
export function fitSize(width, height, maxSide = MAX_SIDE) {
  if (!(width > 0 && height > 0)) throw new RangeError('Размеры изображения должны быть больше нуля');
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    // Не меньше 1 px: у панорамы 10000 × 3 меньшая сторона после уменьшения иначе стала бы нулевой
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Проверка файла до сжатия: тип и размер исходника.
 * @param {{ type: string, size: number }} file
 * @returns {string} текст ошибки или '' — файл подходит
 */
export function checkSourceFile(file) {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Подходят только фотографии JPEG, PNG или WebP.';
  if (file.size > MAX_SOURCE_BYTES) return 'Файл больше 20 МБ — выберите фото поменьше.';
  return '';
}

/**
 * Уменьшает фотографию и перекодирует в JPEG. Работает только в браузере (canvas).
 * createImageBitmap с imageOrientation: 'from-image' учитывает поворот из EXIF: снимок с телефона
 * не окажется лёгшим на бок после того, как EXIF будет удалён
 * @param {File} file выбранный файл
 * @returns {Promise<Blob>} JPEG
 */
export async function compressImage(file) {
  const sourceError = checkSourceFile(file);
  if (sourceError) throw new Error(sourceError);

  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Не удалось прочитать изображение: файл повреждён или формат не поддерживается.');
  }
  const { width, height } = fitSize(bitmap.width, bitmap.height);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  // У JPEG нет прозрачности: прозрачные области PNG без белого фона стали бы чёрными
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
  if (!blob) throw new Error('Не удалось сжать изображение.');
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error('Даже после сжатия фото больше 2 МБ.');
  return blob;
}
