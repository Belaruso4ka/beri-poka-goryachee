import { NavLink, Outlet } from 'react-router';

// Вкладки — обычные ссылки (у каждой свой адрес, её можно открыть по ссылке и вернуться кнопкой «Назад»),
// поэтому это навигация с aria-current, а не ARIA-вкладки role="tab"
const TABS = [
  { to: 'complaints', label: 'Жалобы' },
  { to: 'ads', label: 'Объявления' },
  { to: 'users', label: 'Пользователи' },
  { to: 'categories', label: 'Категории' },
];

/**
 * Админ-раздел /admin (таблица 2.15). Доступ проверяет RequireRole в App.jsx — это удобство интерфейса,
 * права на каждый запрос проверяет сервер (requireRole). Содержимое вкладки роутер подставляет в Outlet
 */
export default function AdminPage() {
  return (
    <>
      <h1 className="page-title">Администрирование</h1>
      <nav className="tabs" aria-label="Разделы администрирования">
        {TABS.map((tab) => (
          <NavLink key={tab.to} className="tabs__link" to={tab.to}>{tab.label}</NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
