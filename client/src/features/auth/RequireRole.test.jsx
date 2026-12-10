import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import authReducer from './authSlice.js';
import RequireRole from './RequireRole.jsx';

// Маршрут /admin под RequireRole и страница входа — как в App.jsx, но без сервера и остальных страниц
function renderAt(user) {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { token: user ? 'token' : null, user } },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/login" element={<p>Страница входа</p>} />
          <Route element={<RequireRole role="admin" />}>
            <Route path="/admin" element={<p>Админ-раздел</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('RequireRole', () => {
  it('гостя переводит на страницу входа', () => {
    renderAt(null);
    expect(screen.getByText('Страница входа')).toBeInTheDocument();
    expect(screen.queryByText('Админ-раздел')).not.toBeInTheDocument();
  });

  it('пользователю без роли показывает «Нет доступа»', () => {
    renderAt({ id: 1, name: 'Анна', role: 'user' });
    expect(screen.getByRole('alert')).toHaveTextContent('Нет доступа');
    expect(screen.getByRole('link', { name: 'В каталог' })).toHaveAttribute('href', '/');
    expect(screen.queryByText('Админ-раздел')).not.toBeInTheDocument();
  });

  it('администратору открывает вложенный маршрут', () => {
    renderAt({ id: 3, name: 'Администратор', role: 'admin' });
    expect(screen.getByText('Админ-раздел')).toBeInTheDocument();
  });
});
