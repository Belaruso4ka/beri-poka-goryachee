import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet } from 'react-router';
import { signOut } from '../api/api.js';
import { selectUser } from '../features/auth/authSlice.js';
import { notify } from '../features/notifications/notificationsSlice.js';
import Toasts from '../features/notifications/Toasts.jsx';

// Общий каркас всех страниц: шапка, подвал и место (Outlet), куда роутер подставляет текущую страницу
export default function Layout() {
  const user = useSelector(selectUser);
  const dispatch = useDispatch();

  // На страницу входа перенаправит RequireAuth: без токена закрытые маршруты не открываются
  function handleSignOut() {
    dispatch(signOut());
    dispatch(notify('Вы вышли из аккаунта'));
  }

  return (
    <>
      <a className="skip-link" href="#main">Перейти к содержимому</a>

      <header className="site-header">
        <div className="container bar">
          <Link className="wordmark" to="/">Бери, <span className="wordmark__mark">пока горячее</span></Link>
          <nav className="nav" aria-label="Основное меню">
            {user ? (
              <>
                <NavLink className="nav__link" to="/" end>Мои объявления</NavLink>
                <NavLink className="nav__link nav__link--accent" to="/ads/new">Подать объявление</NavLink>
                <span className="nav__user">{user.name ?? user.email}</span>
                <button className="nav__button" type="button" onClick={handleSignOut}>Выйти</button>
              </>
            ) : (
              <>
                <NavLink className="nav__link" to="/login">Вход</NavLink>
                <NavLink className="nav__link" to="/register">Регистрация</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="container main" id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          <p className="site-footer__text">
            Учебный проект «Бери, пока горячее». Курсовая работа по дисциплине «Веб-технологии», БрГТУ, 2026.
          </p>
        </div>
      </footer>

      <Toasts />
    </>
  );
}
