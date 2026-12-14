import { describe, it, expect, beforeEach } from 'vitest';
import reducer, {
  loggedIn, loggedOut, profileUpdated, saveAuth, selectIsAdmin, selectToken, selectUser,
} from './authSlice.js';

const user = { id: 7, email: 'anna@example.com', name: 'Анна', city: 'Брест', role: 'user' };
const init = { type: '@@INIT' };

beforeEach(() => localStorage.clear());

describe('authSlice: вход хранится в store и копией в localStorage', () => {
  it('начальное состояние восстанавливается из localStorage (вход переживает перезагрузку)', () => {
    localStorage.setItem('auth', JSON.stringify({ token: 'jwt', user }));
    expect(reducer(undefined, init)).toEqual({ token: 'jwt', user });
  });

  it('повреждённая запись или запись без токена — как будто входа не было', () => {
    localStorage.setItem('auth', '{не json');
    expect(reducer(undefined, init)).toEqual({ token: null, user: null });
    localStorage.setItem('auth', JSON.stringify({ user }));
    expect(reducer(undefined, init)).toEqual({ token: null, user: null });
  });

  it('вход, смена имени и города, выход', () => {
    let state = reducer(undefined, loggedIn({ token: 'jwt', user }));
    state = reducer(state, profileUpdated({ name: 'Анна П.', city: null }));
    expect(state.user).toEqual({ ...user, name: 'Анна П.', city: null });
    expect(reducer(state, loggedOut())).toEqual({ token: null, user: null });
  });

  it('смена профиля без входа ничего не делает', () => {
    expect(reducer(undefined, profileUpdated({ name: 'Анна', city: null }))).toEqual({ token: null, user: null });
  });

  it('saveAuth: с токеном — запись, без токена — удаление записи', () => {
    saveAuth({ token: 'jwt', user });
    expect(JSON.parse(localStorage.getItem('auth'))).toEqual({ token: 'jwt', user });
    saveAuth({ token: null, user: null });
    expect(localStorage.getItem('auth')).toBeNull();
  });

  it('селекторы: токен, пользователь, роль администратора', () => {
    const state = { auth: { token: 'jwt', user: { ...user, role: 'admin' } } };
    expect([selectToken(state), selectUser(state).id, selectIsAdmin(state)]).toEqual(['jwt', 7, true]);
    expect(selectIsAdmin({ auth: { token: null, user: null } })).toBe(false);
  });
});
