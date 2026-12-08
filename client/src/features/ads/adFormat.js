export const STATUS_LABELS = {
  active: 'Активно',
  reserved: 'Забронировано',
  sold: 'Продано',
  moderation: 'На модерации',
};

export function formatPrice(price) {
  return price === 0 ? 'Даром' : `${price.toLocaleString('ru-RU')} BYN`;
}

export function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString('ru-RU');
}
