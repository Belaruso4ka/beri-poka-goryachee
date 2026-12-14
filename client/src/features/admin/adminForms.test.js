import { describe, it, expect } from 'vitest';
import { COMPLAINT_FIELDS, MODERATED_AD_FIELDS, USER_FIELDS, checkCategoryName } from './adminForms.js';
import { readFilters, toApiParams } from '../ads/catalogParams.js';

describe('checkCategoryName: правило сервера — от 2 до 50 символов после обрезки пробелов', () => {
  it('границы длины', () => {
    expect(checkCategoryName('М')).not.toBe('');
    expect(checkCategoryName('Мо')).toBe('');
    expect(checkCategoryName('а'.repeat(50))).toBe('');
    expect(checkCategoryName('а'.repeat(51))).toBe('Название — от 2 до 50 символов.');
  });

  it('пробелы по краям не считаются', () => {
    expect(checkCategoryName('   М   ')).not.toBe('');
    expect(checkCategoryName('  Музыка  ')).toBe('');
  });
});

describe('Фильтры вкладок админ-раздела в адресе страницы', () => {
  it('«Жалобы»: неизвестное состояние отбрасывается — открывается очередь открытых', () => {
    expect(readFilters(new URLSearchParams('status=resolved'), COMPLAINT_FIELDS)).toEqual({ status: 'resolved' });
    expect(readFilters(new URLSearchParams('status=open'), COMPLAINT_FIELDS)).toEqual({ status: '' });
  });

  it('«Объявления»: поиск обрезается, статус модерации — только published или blocked', () => {
    const filters = readFilters(new URLSearchParams('q=  велосипед &moderationStatus=hidden'), MODERATED_AD_FIELDS);
    expect(filters).toEqual({ q: 'велосипед', moderationStatus: '' });
  });

  it('«Пользователи»: параметры запроса к API без пустых значений, страница — в offset', () => {
    const filters = readFilters(new URLSearchParams('role=admin&isBlocked=maybe&q='), USER_FIELDS);
    expect(filters).toEqual({ q: '', role: 'admin', isBlocked: '' });
    expect(toApiParams(filters, 3)).toEqual({ role: 'admin', limit: 12, offset: 24 });
  });
});
