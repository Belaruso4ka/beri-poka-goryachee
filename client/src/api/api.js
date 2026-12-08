import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { loggedOut } from '../features/auth/authSlice.js';
import { notify } from '../features/notifications/notificationsSlice.js';

export const PAGE_SIZE = 12;

const API_URL = import.meta.env.VITE_API_URL;
if (!API_URL) {
  throw new Error('VITE_API_URL не задан: скопируйте client/.env.example в client/.env и перезапустите npm run dev');
}

const baseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  // Токен хранится в одном месте — в store; отсюда он попадает в заголовок каждого запроса
  prepareHeaders(headers, { getState }) {
    const { token } = getState().auth;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

// 401 на запрос с токеном значит, что токен истёк или недействителен: выходим,
// и RequireAuth сам перенаправит на страницу входа. Неверный пароль при входе (запрос без токена) сюда не попадает.
// 403 с кодом ACCOUNT_BLOCKED — администратор заблокировал учётную запись: тоже выходим
async function baseQueryWithSignOut(args, queryApi, extraOptions) {
  const result = await baseQuery(args, queryApi, extraOptions);
  if (!queryApi.getState().auth.token) return result;

  if (result.error?.status === 401) {
    queryApi.dispatch(signOut());
    queryApi.dispatch(notify('Сессия истекла, войдите снова', 'error'));
  } else if (result.error?.status === 403 && result.error.data?.code === 'ACCOUNT_BLOCKED') {
    queryApi.dispatch(signOut());
    queryApi.dispatch(notify('Учётная запись заблокирована администратором', 'error'));
  }
  return result;
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithSignOut,
  // Тег 'Ad' с id 'LIST' — все списки объявлений, с числом — одно объявление
  tagTypes: ['Ad'],
  endpoints: (build) => ({
    login: build.mutation({
      query: (credentials) => ({ url: 'auth/login', method: 'POST', body: credentials }),
    }),
    // Тело: { email, password, name, city? }
    register: build.mutation({
      query: (user) => ({ url: 'auth/register', method: 'POST', body: user }),
    }),

    getCategories: build.query({
      query: () => 'categories',
    }),

    // «Мои объявления» (GET /ads/my). Публичный каталог GET /ads подключится к клиенту на этапе 4
    getMyAds: build.query({
      // Параметры со значением undefined fetchBaseQuery в адрес не добавляет
      query: ({ q, categoryId, status, page }) => ({
        url: 'ads/my',
        params: { q, categoryId, status, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
      }),
      providesTags: [{ type: 'Ad', id: 'LIST' }],
    }),
    getAd: build.query({
      query: (id) => `ads/${id}`,
      providesTags: (result, error, id) => [{ type: 'Ad', id }],
    }),

    createAd: build.mutation({
      query: (ad) => ({ url: 'ads', method: 'POST', body: ad }),
      invalidatesTags: [{ type: 'Ad', id: 'LIST' }],
    }),
    // Форма отправляет объявление целиком, поэтому PUT (полная замена), а не PATCH
    updateAd: build.mutation({
      query: ({ id, ...ad }) => ({ url: `ads/${id}`, method: 'PUT', body: ad }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Ad', id }, { type: 'Ad', id: 'LIST' }],
    }),
    // Только списки: страницу удалённого объявления перезапрашивать незачем — сервер ответит 404
    deleteAd: build.mutation({
      query: (id) => ({ url: `ads/${id}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'Ad', id: 'LIST' }],
    }),
  }),
});

// Выход: забыть токен и очистить кэш запросов, чтобы следующий вошедший не увидел чужие объявления.
// Сначала токен: иначе открытые экраны успели бы перезапросить данные со старым токеном
export function signOut() {
  return (dispatch) => {
    dispatch(loggedOut());
    dispatch(api.util.resetApiState());
  };
}

export const {
  useLoginMutation,
  useRegisterMutation,
  useGetCategoriesQuery,
  useGetMyAdsQuery,
  useGetAdQuery,
  useCreateAdMutation,
  useUpdateAdMutation,
  useDeleteAdMutation,
} = api;
