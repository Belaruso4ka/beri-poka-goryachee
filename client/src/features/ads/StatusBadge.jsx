import { STATUS_LABELS } from './adFormat.js';

// Цвет плашки задаёт CSS по атрибуту data-status
export default function StatusBadge({ status }) {
  return <span className="badge" data-status={status}>{STATUS_LABELS[status] ?? status}</span>;
}
