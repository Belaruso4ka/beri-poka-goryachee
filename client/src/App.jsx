import { Routes, Route } from 'react-router';
import Layout from './components/Layout.jsx';
import RequireAuth from './features/auth/RequireAuth.jsx';
import AuthPage from './features/auth/AuthPage.jsx';
import AdsListPage from './features/ads/AdsListPage.jsx';
import AdDetailPage from './features/ads/AdDetailPage.jsx';
import NewAdPage from './features/ads/NewAdPage.jsx';
import EditAdPage from './features/ads/EditAdPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        {/* key: при переходе «Вход» ↔ «Регистрация» форма создаётся заново, с пустыми полями */}
        <Route path="login" element={<AuthPage key="login" mode="login" />} />
        <Route path="register" element={<AuthPage key="register" mode="register" />} />

        <Route element={<RequireAuth />}>
          <Route index element={<AdsListPage />} />
          <Route path="ads/new" element={<NewAdPage />} />
          <Route path="ads/:id" element={<AdDetailPage />} />
          <Route path="ads/:id/edit" element={<EditAdPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
