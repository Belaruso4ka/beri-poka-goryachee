import { describe, it, expect } from 'vitest';
import {
  CATALOG_FIELDS, MY_ADS_FIELDS, hasActiveFilters, isFreeOnly, readFilters, readPage,
  toApiParams, toSearchParams, validatePriceRange,
} from './catalogParams.js';

const params = (query) => new URLSearchParams(query);

describe('readFilters: адрес страницы → фильтры', () => {
  it('читает все параметры каталога, отсутствующие — пустые строки', () => {
    expect(readFilters(params('q=велосипед&categoryId=3&city=Брест&priceMax=0&sort=price_asc'), CATALOG_FIELDS)).toEqual({
      q: 'велосипед', categoryId: '3', city: 'Брест', priceMin: '', priceMax: '0', status: '', sort: 'price_asc',
    });
  });

  it('молча убирает неверные значения, чтобы сервер не ответил 400', () => {
    const filters = readFilters(
      params('categoryId=abc&priceMin=-5&priceMax=2000000&status=sold&sort=cheap'),
      CATALOG_FIELDS,
    );
    // sold в каталоге не бывает, сортировки cheap нет, цена вне 0…1 000 000
    expect(filters).toMatchObject({ categoryId: '', priceMin: '', priceMax: '', status: '', sort: '' });
  });

  it('при «от» больше «до» отбрасывает «от»', () => {
    expect(readFilters(params('priceMin=500&priceMax=100'), CATALOG_FIELDS)).toMatchObject({ priceMin: '', priceMax: '100' });
  });

  it('приводит цену к числу без лишних нулей', () => {
    expect(readFilters(params('priceMin=007'), CATALOG_FIELDS).priceMin).toBe('7');
  });

  it('для «Моих объявлений» принимает sold и статус модерации', () => {
    expect(readFilters(params('status=sold&moderationStatus=blocked&priceMax=0'), MY_ADS_FIELDS)).toEqual({
      q: '', categoryId: '', status: 'sold', moderationStatus: 'blocked',
    });
  });
});

describe('readPage', () => {
  it.each([
    ['3', 3], [null, 1], ['0', 1], ['-2', 1], ['1.5', 1], ['abc', 1],
  ])('page=%s → %i', (value, page) => {
    expect(readPage(value)).toBe(page);
  });
});

describe('toSearchParams и toApiParams: фильтры → адрес и запрос', () => {
  const filters = {
    q: 'стол', categoryId: '', city: 'Брест', priceMin: '', priceMax: '0', status: '', sort: 'new',
  };

  it('в адрес попадают только заданные фильтры, сортировка по умолчанию не пишется', () => {
    expect(toSearchParams(filters)).toEqual({ q: 'стол', city: 'Брест', priceMax: '0' });
    expect(toSearchParams({ ...filters, sort: 'price_desc' })).toMatchObject({ sort: 'price_desc' });
  });

  it('страница превращается в limit и offset (12 на странице)', () => {
    expect(toApiParams(filters, 1)).toEqual({ q: 'стол', city: 'Брест', priceMax: '0', limit: 12, offset: 0 });
    expect(toApiParams(filters, 3)).toMatchObject({ limit: 12, offset: 24 });
  });

  it('адрес → фильтры → адрес даёт тот же набор параметров', () => {
    const query = 'q=велосипед&categoryId=3&priceMin=10&priceMax=500&status=reserved&sort=price_desc';
    const roundTrip = toSearchParams(readFilters(params(query), CATALOG_FIELDS));
    expect(roundTrip).toEqual(Object.fromEntries(params(query)));
  });
});

describe('hasActiveFilters и isFreeOnly', () => {
  const empty = readFilters(params(''), CATALOG_FIELDS);

  it('сортировка фильтром не считается', () => {
    expect(hasActiveFilters(empty)).toBe(false);
    expect(hasActiveFilters({ ...empty, sort: 'price_asc' })).toBe(false);
    expect(hasActiveFilters({ ...empty, city: 'Пинск' })).toBe(true);
  });

  it('«только даром» — это priceMax = 0', () => {
    expect(isFreeOnly({ ...empty, priceMax: '0' })).toBe(true);
    expect(isFreeOnly({ ...empty, priceMax: '10' })).toBe(false);
    expect(isFreeOnly(empty)).toBe(false);
  });
});

describe('validatePriceRange: поля цены в форме фильтров', () => {
  it('пустые поля и верный диапазон — без ошибок', () => {
    expect(validatePriceRange({ priceMin: '', priceMax: '' })).toEqual({});
    expect(validatePriceRange({ priceMin: '10', priceMax: '10' })).toEqual({});
  });

  it('находит неверное число и перевёрнутый диапазон', () => {
    expect(validatePriceRange({ priceMin: '1.5', priceMax: '' })).toHaveProperty('priceMin');
    expect(validatePriceRange({ priceMin: '', priceMax: '1000001' })).toHaveProperty('priceMax');
    expect(validatePriceRange({ priceMin: '300', priceMax: '100' }).priceMin).toMatch(/больше/);
  });
});
