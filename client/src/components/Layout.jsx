import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { signOut } from '../api/api.js';
import { selectUser } from '../features/auth/authSlice.js';
import { notify } from '../features/notifications/notificationsSlice.js';
import Toasts from '../features/notifications/Toasts.jsx';

// Общий каркас всех страниц: шапка (меню по таблице 2.15), подвал и место (Outlet), куда роутер подставляет страницу.
// Пункт «Сообщения» со счётчиком непрочитанных появится вместе с чатами (этап 5)
export default function Layout() {
  const user = useSelector(selectUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // После выхода — в каталог. Иначе закрытая страница отправила бы на вход и запомнила свой адрес (RequireAuth),
  // и следующий вошедший попал бы на «Мои объявления» или профиль предыдущего пользователя.
  // При истёкшей сессии (401) адрес, наоборот, запоминается: после входа пользователь вернётся туда же
  function handleSignOut() {
    dispatch(signOut());
    navigate('/');
    dispatch(notify('Вы вышли из аккаунта'));
  }

  return (
    <>
      <a className="skip-link" href="#main">Перейти к содержимому</a>

      <header className="site-header">
        <div className="container bar">
          <Link className="wordmark" to="/">Бери, <span className="wordmark__mark">пока горячее</span></Link>
          <nav className="nav" aria-label="Основное меню">
            <NavLink className="nav__link" to="/" end>Каталог</NavLink>
            {/* Гостю тоже: RequireAuth отправит на вход и вернёт обратно к форме */}
            <NavLink className="nav__link nav__link--accent" to="/ads/new">Подать объявление</NavLink>
            {user ? (
              <>
                <NavLink className="nav__link" to="/my/ads">Мои объявления</NavLink>
                <NavLink className="nav__link" to="/profile">Профиль</NavLink>
                {user.role === 'admin' && <NavLink className="nav__link" to="/admin">Админ</NavLink>}
                <span className="nav__user">{user.name}</span>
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
