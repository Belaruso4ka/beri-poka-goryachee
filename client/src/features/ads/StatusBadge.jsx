import { STATUS_LABELS } from './adFormat.js';

// Плашка состояния: активно, забронировано, продано — и «Заблокировано» (статус модерации).
// Цвет задаёт CSS по атрибуту data-status, текст всегда есть: цвет не единственный носитель смысла
const LABELS = { ...STATUS_LABELS, blocked: 'Заблокировано' };

export default function StatusBadge({ status }) {
  return <span className="badge" data-status={status}>{LABELS[status] ?? status}</span>;
}
