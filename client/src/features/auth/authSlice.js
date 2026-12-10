import { createSlice } from '@reduxjs/toolkit';

const STORAGE_KEY = 'auth';
const SIGNED_OUT = { token: null, user: null };

function loadAuth() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.token) return saved;
  } catch {
    // Повреждённая запись в localStorage — считаем, что входа не было
  }
  return SIGNED_OUT;
}

export function saveAuth(auth) {
  if (auth.token) localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  else localStorage.removeItem(STORAGE_KEY);
}

const authSlice = createSlice({
  name: 'auth',
  initialState: loadAuth,
  reducers: {
    // payload — ответ сервера на вход или регистрацию: { token, user: { id, email, name, city, role } }
    loggedIn(state, action) {
      state.token = action.payload.token;
      state.user = action.payload.user;
    },
    // Профиль изменён (PATCH /users/me): новое имя сразу видно в шапке. Роль и id не меняются
    profileUpdated(state, action) {
      if (state.user) {
        state.user.name = action.payload.name;
        state.user.city = action.payload.city;
      }
    },
    loggedOut() {
      return SIGNED_OUT;
    },
  },
});

export const { loggedIn, profileUpdated, loggedOut } = authSlice.actions;
export const selectToken = (state) => state.auth.token;
export const selectUser = (state) => state.auth.user;
export const selectIsAdmin = (state) => state.auth.user?.role === 'admin';
export default authSlice.reducer;
