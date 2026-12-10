import { Routes, Route } from 'react-router';
import Layout from './components/Layout.jsx';
import RequireAuth from './features/auth/RequireAuth.jsx';
import RequireRole from './features/auth/RequireRole.jsx';
import AuthPage from './features/auth/AuthPage.jsx';
import CatalogPage from './features/ads/CatalogPage.jsx';
import AdDetailPage from './features/ads/AdDetailPage.jsx';
import NewAdPage from './features/ads/NewAdPage.jsx';
import EditAdPage from './features/ads/EditAdPage.jsx';
import MyAdsPage from './features/ads/MyAdsPage.jsx';
import ProfilePage from './features/profile/ProfilePage.jsx';
import AdminPage from './features/admin/AdminPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// Маршруты — по таблице 2.15. Чаты (/chats, /chats/:id) и вкладки админ-раздела добавит этап 5
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        {/* Открыто всем: каталог и карточка (непубличную сервер покажет только владельцу и администратору) */}
        <Route index element={<CatalogPage />} />
        <Route path="ads/:id" element={<AdDetailPage />} />

        {/* key: при переходе «Вход» ↔ «Регистрация» форма создаётся заново, с пустыми полями */}
        <Route path="login" element={<AuthPage key="login" mode="login" />} />
        <Route path="register" element={<AuthPage key="register" mode="register" />} />

        <Route element={<RequireAuth />}>
          <Route path="ads/new" element={<NewAdPage />} />
          <Route path="ads/:id/edit" element={<EditAdPage />} />
          <Route path="my/ads" element={<MyAdsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route element={<RequireRole role="admin" />}>
          <Route path="admin" element={<AdminPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
