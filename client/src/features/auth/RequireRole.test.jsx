import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import authReducer from './authSlice.js';
import RequireRole from './RequireRole.jsx';

// Страница входа показывает, куда вернуть пользователя после входа (state.from от RequireRole)
function LoginProbe() {
  const location = useLocation();
  return <p>Страница входа, вернуть на {location.state?.from ?? '—'}</p>;
}

// Маршруты /admin под RequireRole и страница входа — как в App.jsx, но без сервера и остальных страниц
function renderAt(user, path = '/admin') {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { token: user ? 'token' : null, user } },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route element={<RequireRole role="admin" />}>
            <Route path="/admin" element={<p>Админ-раздел</p>} />
            <Route path="/admin/users" element={<p>Вкладка «Пользователи»</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('RequireRole', () => {
  it('гостя переводит на страницу входа', () => {
    renderAt(null);
    expect(screen.getByText(/Страница входа/)).toBeInTheDocument();
    expect(screen.queryByText('Админ-раздел')).not.toBeInTheDocument();
  });

  it('пользователю без роли показывает «Нет доступа»', () => {
    renderAt({ id: 1, name: 'Анна', role: 'user' });
    expect(screen.getByRole('alert')).toHaveTextContent('Нет доступа');
    expect(screen.getByRole('link', { name: 'В каталог' })).toHaveAttribute('href', '/');
    expect(screen.queryByText('Админ-раздел')).not.toBeInTheDocument();
  });

  it('гость со вкладки админ-раздела после входа вернётся на неё же', () => {
    renderAt(null, '/admin/users?q=anna');
    expect(screen.getByText('Страница входа, вернуть на /admin/users?q=anna')).toBeInTheDocument();
  });

  it('пользователю без роли не открывает и вкладки', () => {
    renderAt({ id: 2, name: 'Борис', role: 'user' }, '/admin/users');
    expect(screen.getByRole('alert')).toHaveTextContent('Нет доступа');
    expect(screen.queryByText('Вкладка «Пользователи»')).not.toBeInTheDocument();
  });

  it('администратору открывает вложенный маршрут', () => {
    renderAt({ id: 3, name: 'Администратор', role: 'admin' });
    expect(screen.getByText('Админ-раздел')).toBeInTheDocument();
  });
});
