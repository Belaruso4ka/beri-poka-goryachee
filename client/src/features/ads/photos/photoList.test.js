import { describe, it, expect } from 'vitest';
import { freeSlots, movePhoto, photosFromAd, removePhoto, toMediaIds, updatePhoto, validatePhotos } from './photoList.js';

const ready = (id) => ({ key: `k${id}`, id, url: `/uploads/${id}.jpg`, state: 'ready', isNew: true, error: '' });

describe('photosFromAd', () => {
  it('берёт фото объявления в порядке position, как прикреплённые', () => {
    const ad = { media: [{ id: 9, url: '/uploads/b.jpg', position: 1 }, { id: 4, url: '/uploads/a.jpg', position: 0 }] };
    expect(photosFromAd(ad)).toEqual([
      { key: 'media-4', id: 4, url: '/uploads/a.jpg', state: 'ready', isNew: false, error: '' },
      { key: 'media-9', id: 9, url: '/uploads/b.jpg', state: 'ready', isNew: false, error: '' },
    ]);
  });
});

describe('movePhoto: порядок до сохранения', () => {
  const photos = [ready(1), ready(2), ready(3)];

  it('меняет фото местами с соседним', () => {
    expect(toMediaIds(movePhoto(photos, 2, -1))).toEqual([1, 3, 2]);
    expect(toMediaIds(movePhoto(photos, 0, 1))).toEqual([2, 1, 3]);
  });

  it('за край списка — без изменений', () => {
    expect(movePhoto(photos, 0, -1)).toBe(photos);
    expect(movePhoto(photos, 2, 1)).toBe(photos);
  });
});

describe('updatePhoto, removePhoto, toMediaIds', () => {
  it('mediaIds — только загруженные фото в порядке показа', () => {
    const photos = [ready(5), { ...ready(null), key: 'u', state: 'uploading' }, ready(7)];
    expect(toMediaIds(photos)).toEqual([5, 7]);
    expect(toMediaIds(updatePhoto(photos, 'u', { id: 6, state: 'ready' }))).toEqual([5, 6, 7]);
    expect(toMediaIds(removePhoto(photos, 'k5'))).toEqual([7]);
  });
});

describe('freeSlots и validatePhotos', () => {
  it('не больше пяти фото; фото с ошибкой место не занимают', () => {
    expect(freeSlots([ready(1), ready(2)])).toBe(3);
    expect(freeSlots([1, 2, 3, 4, 5].map(ready))).toBe(0);
    expect(freeSlots([ready(1), { ...ready(2), state: 'error' }])).toBe(4);
  });

  it('сохранять нельзя, пока фото загружаются или есть фото с ошибкой', () => {
    expect(validatePhotos([ready(1)])).toBe('');
    expect(validatePhotos([])).toBe('');
    expect(validatePhotos([{ ...ready(1), state: 'uploading' }])).toMatch(/Дождитесь/);
    expect(validatePhotos([{ ...ready(1), state: 'error' }])).toMatch(/не загрузились/);
  });
});
