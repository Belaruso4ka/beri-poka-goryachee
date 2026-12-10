import { describe, it, expect } from 'vitest';
import { checkNewPassword, profileToRequest, validatePasswordChange, validateProfile } from './userValidation.js';

describe('validateProfile', () => {
  it('имя обязательно (2–50 символов), город — по желанию', () => {
    expect(validateProfile({ name: 'Анна', city: '' })).toEqual({});
    expect(validateProfile({ name: 'Анна', city: 'Брест' })).toEqual({});
    expect(Object.keys(validateProfile({ name: ' А ', city: 'Б' }))).toEqual(['name', 'city']);
  });
});

describe('checkNewPassword', () => {
  it('от 8 символов до 72 байт: русская буква — 2 байта', () => {
    expect(checkNewPassword('1234567')).toMatch(/8 символов/);
    expect(checkNewPassword('anna12345')).toBe('');
    expect(checkNewPassword('ж'.repeat(36))).toBe('');
    expect(checkNewPassword('ж'.repeat(37))).toMatch(/слишком длинный/);
  });
});

describe('validatePasswordChange', () => {
  const valid = { currentPassword: 'anna12345', newPassword: 'anna54321', confirmPassword: 'anna54321' };

  it('верные данные проходят', () => {
    expect(validatePasswordChange(valid)).toEqual({});
  });

  it('пустой текущий, короткий новый и несовпадающий повтор', () => {
    expect(validatePasswordChange({ currentPassword: '', newPassword: 'short', confirmPassword: 'other' })).toEqual({
      currentPassword: expect.any(String),
      newPassword: expect.any(String),
      confirmPassword: 'Пароли не совпадают.',
    });
  });
});

describe('profileToRequest', () => {
  it('пустой город отправляется как null, лишние пробелы убираются', () => {
    expect(profileToRequest({ name: ' Анна ', city: '  ' })).toEqual({ name: 'Анна', city: null });
    expect(profileToRequest({ name: 'Анна', city: ' Брест ' })).toEqual({ name: 'Анна', city: 'Брест' });
  });
});
