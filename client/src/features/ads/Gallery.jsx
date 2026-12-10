import { useState } from 'react';
import { photoSrc } from '../../api/config.js';

/**
 * Галерея карточки: большое фото и ряд миниатюр-кнопок. Миниатюры — обычные <button>:
 * переключаются Tab и Enter, выбранная отмечена aria-current. Без фото — заглушка
 */
export default function Gallery({ media, title }) {
  const [current, setCurrent] = useState(0);
  const photos = [...media].sort((a, b) => a.position - b.position);

  if (photos.length === 0) {
    return <div className="gallery gallery--empty"><span className="gallery__no-photo">Фото нет</span></div>;
  }

  // Если фото стало меньше (после правки), а выбрано было последнее — показываем первое
  const index = current < photos.length ? current : 0;
  const total = photos.length;

  return (
    <div className="gallery">
      <div className="gallery__main">
        <img className="gallery__image" src={photoSrc(photos[index].url)} width="800" height="600"
          alt={total > 1 ? `${title} — фото ${index + 1} из ${total}` : title} />
      </div>
      {total > 1 && (
        <ul className="gallery__thumbs" aria-label="Фотографии объявления">
          {photos.map((photo, photoIndex) => (
            <li key={photo.id}>
              <button className="gallery__thumb" type="button" onClick={() => setCurrent(photoIndex)}
                aria-current={photoIndex === index ? 'true' : undefined} aria-label={`Показать фото ${photoIndex + 1} из ${total}`}>
                <img src={photoSrc(photo.url)} alt="" loading="lazy" width="800" height="600" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
