import { useSelector } from 'react-redux';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { selectUser } from './authSlice.js';
import Message from '../../components/Message.jsx';

/**
 * Обёртка маршрутов для одной роли (таблица 2.15): гостя — на вход, пользователя без роли — «Нет доступа».
 * Роль берётся из ответа сервера при входе. Это только удобство интерфейса: права всё равно проверяет
 * сервер по роли из базы данных (requireRole), и запрос без прав получит 403
 */
export default function RequireRole({ role }) {
  const user = useSelector(selectUser);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (user.role !== role) {
    return (
      <Message isError title="Нет доступа" text="Этот раздел доступен только администратору.">
        <Link className="button" to="/">В каталог</Link>
      </Message>
    );
  }
  return <Outlet />;
}
