import { describe, it, expect } from 'vitest';
import { getFieldErrors } from './getErrorMessage.js';
import { mediaUrl } from './mediaUrl.js';

describe('mediaUrl: путь фото от сервера → адрес для <img>', () => {
  it('при разработке дополняет путь хостом API (клиент и API на разных портах)', () => {
    expect(mediaUrl('/uploads/seed-1-0.svg', 'http://localhost:3000/api', 'http://localhost:5173/ads/1'))
      .toBe('http://localhost:3000/uploads/seed-1-0.svg');
  });

  it('при относительном API (nginx, Ingress) — адрес того же сайта', () => {
    expect(mediaUrl('/uploads/a.jpg', '/api', 'http://beri.local/ads/1')).toBe('http://beri.local/uploads/a.jpg');
  });

  it('локальный предпросмотр blob: и отсутствие фото', () => {
    expect(mediaUrl('blob:http://localhost:5173/x', 'http://localhost:3000/api', 'http://localhost:5173/'))
      .toBe('blob:http://localhost:5173/x');
    expect(mediaUrl(null, '/api', 'http://beri.local/')).toBeNull();
  });
});

describe('getFieldErrors: ошибки полей из ответа 400', () => {
  it('раскладывает details по полям, первое сообщение на поле', () => {
    const error = {
      status: 400,
      data: {
        message: 'Данные не прошли проверку',
        details: [
          { field: 'currentPassword', message: 'Текущий пароль указан неверно' },
          { field: 'currentPassword', message: 'второе' },
        ],
      },
    };
    expect(getFieldErrors(error)).toEqual({ currentPassword: 'Текущий пароль указан неверно' });
  });

  it('без details — пустой объект', () => {
    expect(getFieldErrors({ status: 'FETCH_ERROR' })).toEqual({});
    expect(getFieldErrors(undefined)).toEqual({});
  });
});
