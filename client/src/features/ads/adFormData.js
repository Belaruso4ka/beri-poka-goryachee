const MAX_PRICE = 1_000_000;

// Значения полей формы — всегда строки: так их отдают <input> и <select>
export const EMPTY_FORM = {
  title: '',
  categoryId: '',
  price: '',
  status: 'active',
  city: '',
  description: '',
};

// Объявление с сервера → значения полей формы. Категория приходит вложенным объектом { id, name }
export function adToForm(ad) {
  return {
    title: ad.title,
    categoryId: String(ad.category.id),
    price: String(ad.price),
    status: ad.status,
    city: ad.city,
    description: ad.description ?? '',
  };
}

// Значения формы → тело запроса: на сервере categoryId и price — числа, а лишние пробелы не нужны
export function formToAd(values) {
  return {
    title: values.title.trim(),
    categoryId: Number(values.categoryId),
    price: Number(values.price),
    status: values.status,
    city: values.city.trim(),
    description: values.description.trim(),
  };
}

// Те же правила, что у сервера (ЛР05–06). Ключи — имена полей, порядок — как на экране. Пустой объект — ошибок нет
export function validateAd(values) {
  const errors = {};
  const title = values.title.trim();
  const price = values.price.trim();
  const city = values.city.trim();
  const description = values.description.trim();

  if (title.length < 3 || title.length > 100) {
    errors.title = 'Заголовок — от 3 до 100 символов.';
  }
  if (values.categoryId === '') {
    errors.categoryId = 'Выберите категорию.';
  }
  if (price === '') {
    errors.price = 'Укажите цену. Если отдаёте бесплатно — 0.';
  } else if (!/^\d+$/.test(price) || Number(price) > MAX_PRICE) {
    errors.price = 'Цена — целое число от 0 до 1 000 000.';
  }
  if (city.length < 2 || city.length > 50) {
    errors.city = 'Город — от 2 до 50 символов.';
  }
  if (description.length > 1000) {
    errors.description = `Описание — не длиннее 1000 символов (сейчас ${description.length}).`;
  }
  return errors;
}
