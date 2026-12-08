import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router';
import { selectToken } from './authSlice.js';

// Обёртка закрытых маршрутов: без токена — на страницу входа, запомнив, куда шёл пользователь
export default function RequireAuth() {
  const token = useSelector(selectToken);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}
