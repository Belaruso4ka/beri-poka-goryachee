import { Navigate, Routes, Route } from 'react-router';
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
import ChatsPage from './features/chats/ChatsPage.jsx';
import ChatPage from './features/chats/ChatPage.jsx';
import AdminPage from './features/admin/AdminPage.jsx';
import ComplaintsTab from './features/admin/ComplaintsTab.jsx';
import AdsTab from './features/admin/AdsTab.jsx';
import UsersTab from './features/admin/UsersTab.jsx';
import CategoriesTab from './features/admin/CategoriesTab.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// Маршруты — по таблице 2.15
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
          <Route path="chats" element={<ChatsPage />} />
          <Route path="chats/:id" element={<ChatPage />} />
        </Route>

        {/* Админ-раздел: вкладки — вложенные маршруты, AdminPage рисует их меню и Outlet.
            /admin без вкладки открывает очередь жалоб (replace: в истории не остаётся лишнего шага) */}
        <Route element={<RequireRole role="admin" />}>
          <Route path="admin" element={<AdminPage />}>
            <Route index element={<Navigate to="complaints" replace />} />
            <Route path="complaints" element={<ComplaintsTab />} />
            <Route path="ads" element={<AdsTab />} />
            <Route path="users" element={<UsersTab />} />
            <Route path="categories" element={<CategoriesTab />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
