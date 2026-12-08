import { describe, it, expect } from 'vitest';
import { adToForm, validateAd, formToAd } from './adFormData.js';

const validValues = {
  title: 'Велосипед Stels',
  categoryId: '3',
  price: '0',
  status: 'active',
  city: 'Брест',
  description: '',
};

describe('validateAd', () => {
  it('корректное объявление проходит без ошибок', () => {
    expect(validateAd(validValues)).toEqual({});
  });

  it('находит ошибку в каждом неверном поле', () => {
    const errors = validateAd({
      ...validValues,
      title: '  аб  ',
      categoryId: '',
      price: '-5',
      city: 'Б',
      description: 'x'.repeat(1001),
    });
    expect(Object.keys(errors)).toEqual(['title', 'categoryId', 'price', 'city', 'description']);
  });

  it('проверяет границы цены', () => {
    expect(validateAd({ ...validValues, price: '' }).price).toMatch(/Укажите цену/);
    expect(validateAd({ ...validValues, price: '1.5' }).price).toBeDefined();
    expect(validateAd({ ...validValues, price: '1000001' }).price).toBeDefined();
    expect(validateAd({ ...validValues, price: '1000000' }).price).toBeUndefined();
  });
});

describe('adToForm', () => {
  it('берёт категорию из вложенного объекта ответа сервера', () => {
    const ad = {
      id: 7, title: 'Санки', price: 0, status: 'active', city: 'Брест', description: '',
      category: { id: 7, name: 'Детские товары' }, owner: { id: 1, name: 'Анна', city: 'Брест' },
    };
    expect(adToForm(ad)).toEqual({
      title: 'Санки', categoryId: '7', price: '0', status: 'active', city: 'Брест', description: '',
    });
  });
});

describe('formToAd', () => {
  it('переводит строки формы в типы API и убирает лишние пробелы', () => {
    expect(formToAd({ ...validValues, title: '  Велосипед  ', price: '120' })).toEqual({
      title: 'Велосипед',
      categoryId: 3,
      price: 120,
      status: 'active',
      city: 'Брест',
      description: '',
    });
  });
});
