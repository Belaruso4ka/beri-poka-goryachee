import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { nanoid } from '@reduxjs/toolkit';
import { api } from '../../../api/api.js';
import { photoSrc } from '../../../api/config.js';
import { getErrorMessage } from '../../../api/getErrorMessage.js';
import { ACCEPTED_TYPES, compressImage } from './imageResize.js';
import { MAX_PHOTOS, freeSlots, movePhoto, removePhoto, updatePhoto } from './photoList.js';

/**
 * Фотографии в форме объявления: выбор файлов, сжатие, загрузка (POST /uploads), миниатюры,
 * порядок и удаление до сохранения. Список хранит форма (photos, setPhotos), здесь — только действия.
 * Объявление получает фото позже, при сохранении: форма отправит их id в mediaIds
 */
export default function PhotoPicker({ photos, setPhotos, error }) {
  const dispatch = useDispatch();
  const inputRef = useRef(null);
  // Локальные предпросмотры (blob:) занимают память, пока их не освободить: освобождаем при уходе со страницы
  const previewsRef = useRef(new Set());
  const [notice, setNotice] = useState('');
  const slots = freeSlots(photos);

  useEffect(() => {
    const previews = previewsRef.current;
    return () => previews.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  // Один файл: сжать → показать предпросмотр → загрузить. Ошибка остаётся у своей миниатюры
  async function processFile(key, file) {
    try {
      const blob = await compressImage(file);
      const preview = URL.createObjectURL(blob);
      previewsRef.current.add(preview);
      setPhotos((current) => updatePhoto(current, key, { url: preview }));

      // track: false — Blob в аргументе не сохраняется в store (Redux хранит только сериализуемые данные)
      const uploaded = await dispatch(api.endpoints.uploadPhoto.initiate(blob, { track: false })).unwrap();
      setPhotos((current) => updatePhoto(current, key, { id: uploaded.id, url: uploaded.url, state: 'ready' }));
    } catch (uploadError) {
      // compressImage бросает Error с текстом для пользователя, RTK Query — объект { status, data }
      const message = uploadError instanceof Error ? uploadError.message : getErrorMessage(uploadError);
      setPhotos((current) => updatePhoto(current, key, { state: 'error', error: message }));
    }
  }

  function handleSelect(event) {
    const files = [...event.target.files];
    // Сбрасываем выбор, иначе тот же файл второй раз не выбрать: change не сработает
    event.target.value = '';
    if (files.length === 0) return;

    const accepted = files.slice(0, slots);
    setNotice(files.length > slots
      ? `Можно добавить ещё ${slots} фото — лишние файлы пропущены.`
      : `Загружаем фото: ${accepted.length}.`);

    const items = accepted.map((file) => ({ key: nanoid(), file }));
    setPhotos((current) => [
      ...current,
      ...items.map(({ key }) => ({ key, id: null, url: null, state: 'uploading', isNew: true, error: '' })),
    ]);
    // Файлы обрабатываются параллельно; каждый обновляет только свою миниатюру
    items.forEach(({ key, file }) => processFile(key, file));
  }

  function handleMove(index, step) {
    setPhotos((current) => movePhoto(current, index, step));
    setNotice(`Фото ${index + 1} перемещено ${step < 0 ? 'влево' : 'вправо'}.`);
  }

  function handleRemove(photo, index) {
    setPhotos((current) => removePhoto(current, photo.key));
    setNotice(`Фото ${index + 1} убрано.`);
    // Новое (ещё не прикреплённое) фото удаляем на сервере сразу. Фото, уже прикреплённое к объявлению,
    // сервер удалит сам при сохранении формы (PUT без него в mediaIds) — до сохранения его можно вернуть «Отменой».
    // Ошибку удаления не показываем: неприкреплённый файл сервер всё равно удалит через сутки
    if (photo.isNew && photo.id) dispatch(api.endpoints.deletePhoto.initiate(photo.id, { track: false }));
    // Кнопка «Удалить» исчезла вместе с миниатюрой — переводим фокус на «Добавить фото», а не в начало страницы
    inputRef.current?.focus();
  }

  return (
    <fieldset className="photos ad-form__wide" aria-describedby="photos-hint">
      <legend className="field__label">Фотографии</legend>
      <p className="field__hint" id="photos-hint">
        До {MAX_PHOTOS} фото: JPEG, PNG или WebP. Перед загрузкой фото уменьшаются до 1600 px. Первое фото — обложка.
      </p>

      {photos.length > 0 && (
        <ol className="photos__list">
          {photos.map((photo, index) => (
            <li className="photo" key={photo.key} data-state={photo.state}>
              <div className="photo__frame">
                {photo.url
                  ? <img className="photo__image" src={photoSrc(photo.url)} alt={`Фото ${index + 1}`} />
                  : <span className="photo__placeholder" aria-hidden="true">…</span>}
                {index === 0 && <span className="photo__cover">Обложка</span>}
              </div>
              {photo.state === 'uploading' && <p className="photo__state">Загрузка…</p>}
              {photo.state === 'error' && <p className="field__error photo__state">{photo.error}</p>}
              <div className="photo__actions">
                <button className="icon-button" type="button" disabled={index === 0}
                  aria-label={`Сдвинуть фото ${index + 1} влево`} onClick={() => handleMove(index, -1)}>←</button>
                <button className="icon-button" type="button" disabled={index === photos.length - 1}
                  aria-label={`Сдвинуть фото ${index + 1} вправо`} onClick={() => handleMove(index, 1)}>→</button>
                <button className="icon-button icon-button--danger" type="button" disabled={photo.state === 'uploading'}
                  aria-label={`Удалить фото ${index + 1}`} onClick={() => handleRemove(photo, index)}>✕</button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="photos__add">
        {/* Сам input скрыт визуально, но остаётся в порядке Tab: с клавиатуры окно выбора открывает Enter или пробел.
            Видимая кнопка — это <label>: щелчок по ней открывает то же окно */}
        <input className="visually-hidden photos__input" type="file" id="ad-photos" ref={inputRef}
          accept={ACCEPTED_TYPES.join(',')} multiple disabled={slots === 0} onChange={handleSelect} />
        <label className="button button--ghost photos__button" htmlFor="ad-photos">Добавить фото</label>
        <span className="photos__count">
          {slots === 0 ? `Добавлено ${MAX_PHOTOS} из ${MAX_PHOTOS}` : `${photos.length} из ${MAX_PHOTOS}`}
        </span>
      </div>

      {error && <p className="field__error" role="alert">{error}</p>}
      <p className="visually-hidden" role="status">{notice}</p>
    </fieldset>
  );
}
