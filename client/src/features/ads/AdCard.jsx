import { Link, useLocation } from 'react-router';
import { photoSrc } from '../../api/config.js';
import StatusBadge from './StatusBadge.jsx';
import { formatDate, formatPrice } from './adFormat.js';

/**
 * Объявление в списке (каталог, «Мои объявления», «Похожие»): обложка, заголовок-ссылка, цена, категория и город.
 * children — дополнительный блок под карточкой (в «Моих объявлениях» — причина блокировки и смена состояния)
 */
export default function AdCard({ ad, headingLevel = 2, children }) {
  const location = useLocation();
  const Heading = `h${headingLevel}`;

  return (
    <li className="ad">
      <div className="ad__cover">
        {/* Обложка декоративная: всё, что на ней важно, — в заголовке рядом. Пустой alt — экранный диктор
            её пропустит и не прочитает название дважды (WCAG, техника H67) */}
        {ad.coverUrl
          ? <img className="ad__image" src={photoSrc(ad.coverUrl)} alt="" loading="lazy" width="800" height="600" />
          : <span className="ad__no-photo" aria-hidden="true">Нет фото</span>}
      </div>
      <div className="ad__body">
        <Heading className="ad__title">
          {/* state: адрес списка с фильтрами — кнопка «Назад к списку» на карточке вернёт ровно туда */}
          <Link className="ad__link" to={`/ads/${ad.id}`} state={{ backTo: location.pathname + location.search }}>
            {ad.title}
          </Link>
        </Heading>
        <p className="price">{formatPrice(ad.price)}</p>
        <p className="ad__meta">{ad.category?.name ?? 'Без категории'} · {ad.city}</p>
        <p className="ad__footer">
          <span className="ad__badges">
            <StatusBadge status={ad.status} />
            {ad.moderationStatus === 'blocked' && <StatusBadge status="blocked" />}
          </span>
          <span className="ad__date">{formatDate(ad.createdAt)}</span>
        </p>
        {children}
      </div>
    </li>
  );
}
