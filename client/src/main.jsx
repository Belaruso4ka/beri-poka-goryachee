import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router';
import { store } from './app/store.js';
import App from './App.jsx';
import './styles.css';

// useTransitions={false}: React Router 7 по умолчанию применяет смену адреса в React.startTransition, то есть
// с низким приоритетом. Фильтры каталога управляются адресом, и отмеченная галочка «Только даром» или выбранный
// пункт списка на долю секунды возвращались к старому значению. Suspense в клиенте нет, так что переходы не нужны
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter useTransitions={false}>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
