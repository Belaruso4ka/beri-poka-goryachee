import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { loggedOut } from '../features/auth/authSlice.js';
import { notify } from '../features/notifications/notificationsSlice.js';
import { API_URL } from './config.js';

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

// Теги кэша (подраздел 2.6): после изменения RTK Query сам перезапрашивает запросы с теми же тегами.
// { type: 'Ad', id: 'LIST' } — все списки объявлений (каталог, «Мои», похожие, города), { type: 'Ad', id: 5 } — карточка.
// id объявления всегда приводится к числу: из адреса страницы он приходит строкой '5', из списка — числом 5.
// Теги Chat, Message и Complaint появятся вместе с чатами и админ-разделом (этап 5)
const adTag = (id) => ({ type: 'Ad', id: Number(id) });
const AD_LISTS = { type: 'Ad', id: 'LIST' };

export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithSignOut,
  tagTypes: ['Ad', 'Category', 'User'],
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
      providesTags: [{ type: 'Category', id: 'LIST' }],
    }),

    // Публичный каталог. params — уже готовые параметры адреса (catalogParams.js: toApiParams)
    getCatalog: build.query({
      query: (params) => ({ url: 'ads', params }),
      providesTags: [AD_LISTS],
    }),
    // Города для фильтра: меняются вместе с объявлениями, поэтому тот же тег списков
    getCities: build.query({
      query: () => 'ads/cities',
      providesTags: [AD_LISTS],
    }),
    // «Мои объявления» (GET /ads/my): свои в любом состоянии, в том числе проданные и заблокированные
    getMyAds: build.query({
      query: (params) => ({ url: 'ads/my', params }),
      providesTags: [AD_LISTS],
    }),
    getAd: build.query({
      query: (id) => `ads/${id}`,
      providesTags: (result, error, id) => [adTag(id)],
    }),
    // Похожие (до 4): после изменения любого объявления список может стать другим
    getSimilarAds: build.query({
      query: (id) => `ads/${id}/similar`,
      providesTags: [AD_LISTS],
    }),

    createAd: build.mutation({
      query: (ad) => ({ url: 'ads', method: 'POST', body: ad }),
      invalidatesTags: [AD_LISTS],
    }),
    // Форма отправляет объявление целиком, вместе с mediaIds, поэтому PUT (полная замена)
    updateAd: build.mutation({
      query: ({ id, ...ad }) => ({ url: `ads/${id}`, method: 'PUT', body: ad }),
      invalidatesTags: (result, error, { id }) => [adTag(id), AD_LISTS],
    }),
    // Часть полей — быстрая смена состояния («Продано») на карточке и в «Моих объявлениях»
    patchAd: build.mutation({
      query: ({ id, ...changes }) => ({ url: `ads/${id}`, method: 'PATCH', body: changes }),
      invalidatesTags: (result, error, { id }) => [adTag(id), AD_LISTS],
    }),
    // Только списки: страницу удалённого объявления перезапрашивать незачем — сервер ответит 404
    deleteAd: build.mutation({
      query: (id) => ({ url: `ads/${id}`, method: 'DELETE' }),
      invalidatesTags: [AD_LISTS],
    }),

    // Загрузка одной фотографии (multipart/form-data, поле file). body — Blob после сжатия в браузере.
    // fetchBaseQuery передаёт FormData как есть, а заголовок Content-Type с границей частей ставит сам браузер.
    // Вызывается через initiate(blob, { track: false }) (PhotoPicker): Blob не сериализуется,
    // поэтому запрос не записывается в store. Тегов нет: фото попадает в объявление только при его сохранении
    uploadPhoto: build.mutation({
      query: (blob) => {
        const body = new FormData();
        body.append('file', blob, 'photo.jpg');
        return { url: 'uploads', method: 'POST', body };
      },
    }),
    deletePhoto: build.mutation({
      query: (id) => ({ url: `uploads/${id}`, method: 'DELETE' }),
    }),

    getProfile: build.query({
      query: () => 'users/me',
      providesTags: [{ type: 'User', id: 'ME' }],
    }),
    // Имя продавца показывается в объявлениях, поэтому после его смены сбрасываются все теги Ad
    updateProfile: build.mutation({
      query: (changes) => ({ url: 'users/me', method: 'PATCH', body: changes }),
      invalidatesTags: [{ type: 'User', id: 'ME' }, 'Ad'],
    }),
    changePassword: build.mutation({
      query: (passwords) => ({ url: 'users/me/password', method: 'PUT', body: passwords }),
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
  useGetCatalogQuery,
  useGetCitiesQuery,
  useGetMyAdsQuery,
  useGetAdQuery,
  useGetSimilarAdsQuery,
  useCreateAdMutation,
  useUpdateAdMutation,
  usePatchAdMutation,
  useDeleteAdMutation,
  useDeletePhotoMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
} = api;
