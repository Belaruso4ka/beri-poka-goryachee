// Объявлений на странице любого списка (каталог, «Мои объявления»): сетка 4 × 3 или 3 × 4
export const PAGE_SIZE = 12;

export const STATUS_LABELS = {
  active: 'Активно',
  reserved: 'Забронировано',
  sold: 'Продано',
};

export const MODERATION_LABELS = {
  published: 'Опубликовано',
  blocked: 'Заблокировано',
};

export function formatPrice(price) {
  return price === 0 ? 'Даром' : `${price.toLocaleString('ru-RU')} BYN`;
}

export function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString('ru-RU');
}
