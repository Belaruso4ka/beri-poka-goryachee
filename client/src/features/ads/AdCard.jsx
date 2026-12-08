import { Link } from 'react-router';
import StatusBadge from './StatusBadge.jsx';
import { formatDate, formatPrice } from './adFormat.js';

export default function AdCard({ ad }) {
  return (
    <li className="ad">
      <h2 className="ad__title">
        <Link className="ad__link" to={`/ads/${ad.id}`}>{ad.title}</Link>
      </h2>
      <p className="price">{formatPrice(ad.price)}</p>
      <p className="ad__meta">{ad.category?.name ?? 'Без категории'} · {ad.city}</p>
      <p className="ad__footer">
        <StatusBadge status={ad.status} />
        <span className="ad__date">{formatDate(ad.createdAt)}</span>
      </p>
    </li>
  );
}
