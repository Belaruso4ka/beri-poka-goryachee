// Список фотографий в форме объявления — чистые функции над массивом, без React и запросов.
// Элемент списка:
//   { key, id, url, state, isNew, error }
//   key   — ключ для React (у фото с сервера — 'media-<id>', у нового — случайный);
//   id    — id записи Media на сервере (null, пока файл загружается);
//   url   — что показать в миниатюре: адрес /uploads/… или локальный предпросмотр (blob:);
//   state — 'ready' (на сервере), 'uploading' (сжимается или загружается), 'error' (не загрузилось);
//   isNew — загружено в этой форме и ещё не прикреплено к объявлению: при удалении из формы
//           файл сразу удаляется на сервере (DELETE /uploads/:id), а не висит сутки до очистки

export const MAX_PHOTOS = 5;

// Фотографии объявления с сервера (поле media карточки) → элементы формы. Порядок — по position
export function photosFromAd(ad) {
  return [...(ad?.media ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((media) => ({ key: `media-${media.id}`, id: media.id, url: media.url, state: 'ready', isNew: false, error: '' }));
}

// Сколько ещё можно добавить: ошибочные элементы места не занимают — их всё равно придётся убрать
export function freeSlots(photos) {
  return Math.max(0, MAX_PHOTOS - photos.filter((photo) => photo.state !== 'error').length);
}

// Сдвиг фотографии на шаг влево (-1) или вправо (+1). За край списка — без изменений
export function movePhoto(photos, index, step) {
  const target = index + step;
  if (index < 0 || index >= photos.length || target < 0 || target >= photos.length) return photos;
  const next = [...photos];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

// Изменение одного элемента по ключу (загрузка закончилась, ошибка)
export function updatePhoto(photos, key, changes) {
  return photos.map((photo) => (photo.key === key ? { ...photo, ...changes } : photo));
}

export function removePhoto(photos, key) {
  return photos.filter((photo) => photo.key !== key);
}

// id для поля mediaIds объявления — в порядке показа, первая фотография — обложка
export function toMediaIds(photos) {
  return photos.filter((photo) => photo.state === 'ready').map((photo) => photo.id);
}

/**
 * Можно ли сохранять объявление с таким списком фото.
 * @returns {string} текст ошибки или '' — можно
 */
export function validatePhotos(photos) {
  if (photos.some((photo) => photo.state === 'uploading')) return 'Дождитесь окончания загрузки фотографий.';
  if (photos.some((photo) => photo.state === 'error')) return 'Уберите фотографии, которые не загрузились.';
  if (photos.length > MAX_PHOTOS) return `Не больше ${MAX_PHOTOS} фотографий.`;
  return '';
}
