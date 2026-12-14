import { describe, it, expect } from 'vitest';
import reducer, { dismiss, notify } from './notificationsSlice.js';

describe('notificationsSlice: всплывающие сообщения', () => {
  it('notify собирает сообщение с уникальным id; тип по умолчанию — success', () => {
    const first = notify('Сохранено');
    const second = notify('Не удалось сохранить', 'error');
    expect(first.payload).toEqual({ id: expect.any(String), text: 'Сохранено', type: 'success' });
    expect(second.payload.type).toBe('error');
    expect(first.payload.id).not.toBe(second.payload.id);
  });

  it('сообщения копятся по порядку, dismiss убирает одно по id', () => {
    const first = notify('Первое');
    const second = notify('Второе');
    let state = reducer(undefined, first);
    state = reducer(state, second);
    expect(state.map((item) => item.text)).toEqual(['Первое', 'Второе']);
    expect(reducer(state, dismiss(first.payload.id))).toEqual([second.payload]);
  });
});
