import { configureStore } from '@reduxjs/toolkit';
import { api } from '../api/api.js';
import authReducer, { saveAuth } from '../features/auth/authSlice.js';
import notificationsReducer from '../features/notifications/notificationsSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    notifications: notificationsReducer,
    [api.reducerPath]: api.reducer,
  },
  // Middleware RTK Query: выполняет запросы, ведёт кэш и перезапрашивает данные после инвалидации тегов
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
});

// Вход переживает перезагрузку страницы: когда меняется срез auth, его копия записывается в localStorage
let savedAuth = store.getState().auth;
store.subscribe(() => {
  const { auth } = store.getState();
  if (auth !== savedAuth) {
    savedAuth = auth;
    saveAuth(auth);
  }
});
