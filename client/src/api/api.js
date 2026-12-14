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
// { type: 'Ad', id: 'LIST' } — все списки объявлений (каталог, «Мои», похожие, города, админский список),
// { type: 'Ad', id: 5 } — карточка. Строка 'Ad' без id сбрасывает все теги этого типа.
// id из адреса страницы приходит строкой '5', из списка — числом 5, поэтому всегда приводится к числу
const adTag = (id) => ({ type: 'Ad', id: Number(id) });
const AD_LISTS = { type: 'Ad', id: 'LIST' };
// Список диалогов (он же — счётчик непрочитанных в шапке) и заголовок одного диалога
const CHAT_LIST = { type: 'Chat', id: 'LIST' };
const chatTag = (id) => ({ type: 'Chat', id: Number(id) });
// Лента сообщений одного диалога: все её загруженные порции — одна запись кэша
const messagesTag = (chatId) => ({ type: 'Message', id: Number(chatId) });
const COMPLAINT_LIST = { type: 'Complaint', id: 'LIST' };
const USER_LIST = { type: 'User', id: 'LIST' };
const CATEGORY_LIST = { type: 'Category', id: 'LIST' };

// Опрос (подраздел 2.4.3): лента открытого диалога — раз в 5 с, список диалогов и счётчик в шапке — раз в 15 с
export const MESSAGES_POLL_MS = 5_000;
export const CHATS_POLL_MS = 15_000;

export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithSignOut,
  tagTypes: ['Ad', 'Category', 'User', 'Chat', 'Message', 'Complaint'],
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
      providesTags: [CATEGORY_LIST],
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
    // Форма отправляет объявление целиком, вместе с mediaIds, поэтому PUT (полная замена).
    // 'Chat' — заголовок объявления показывается и в списке диалогов
    updateAd: build.mutation({
      query: ({ id, ...ad }) => ({ url: `ads/${id}`, method: 'PUT', body: ad }),
      invalidatesTags: (result, error, { id }) => [adTag(id), AD_LISTS, 'Chat'],
    }),
    // Часть полей — быстрая смена состояния («Продано») на карточке и в «Моих объявлениях»
    patchAd: build.mutation({
      query: ({ id, ...changes }) => ({ url: `ads/${id}`, method: 'PATCH', body: changes }),
      invalidatesTags: (result, error, { id }) => [adTag(id), AD_LISTS],
    }),
    // Только списки: страницу удалённого объявления перезапрашивать незачем — сервер ответит 404.
    // Диалоги по удалённому объявлению остаются с ad: null, жалобы на него удаляются вместе с ним
    deleteAd: build.mutation({
      query: (id) => ({ url: `ads/${id}`, method: 'DELETE' }),
      invalidatesTags: [AD_LISTS, 'Chat', COMPLAINT_LIST],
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
    // Имя показывается в объявлениях, у собеседников в диалогах и в списке пользователей у администратора,
    // поэтому после его смены сбрасываются все теги User, Ad и Chat
    updateProfile: build.mutation({
      query: (changes) => ({ url: 'users/me', method: 'PATCH', body: changes }),
      invalidatesTags: ['User', 'Ad', 'Chat'],
    }),
    changePassword: build.mutation({
      query: (passwords) => ({ url: 'users/me/password', method: 'PUT', body: passwords }),
    }),

    // ---------- Диалоги (подраздел 2.4.3) ----------

    // Свои диалоги с последним сообщением и числом непрочитанных. Этот же запрос даёт счётчик в шапке:
    // шапка и страница /chats подписаны на одну запись кэша, поэтому запрос уходит один
    getChats: build.query({
      query: () => 'chats',
      providesTags: [CHAT_LIST],
    }),
    // Заголовок страницы диалога: объявление и собеседник — в том числе у нового диалога без сообщений
    getChat: build.query({
      query: (id) => `chats/${id}`,
      providesTags: (result, error, id) => [chatTag(id)],
    }),
    // «Написать продавцу»: сервер находит начатый диалог (200) или создаёт новый (201) — ответ одинаковый
    startChat: build.mutation({
      query: (adId) => ({ url: 'chats', method: 'POST', body: { adId } }),
      invalidatesTags: [CHAT_LIST],
    }),
    // Лента сообщений — infinite query: одна запись кэша хранит несколько порций (pages).
    // Первая порция — самые новые 50 сообщений (без before), каждая следующая — более ранние,
    // чем первое сообщение предыдущей порции («Показать ранние»). Опрос и инвалидация тега перезапрашивают
    // все загруженные порции по очереди, начиная с самой новой: лента остаётся без пропусков
    getMessages: build.infiniteQuery({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.items[0].id : undefined),
      },
      query: ({ queryArg: chatId, pageParam }) => ({
        url: `chats/${chatId}/messages`,
        params: pageParam ? { before: pageParam } : undefined,
      }),
      providesTags: (result, error, chatId) => [messagesTag(chatId)],
    }),
    // После отправки — перезапрос ленты и списка диалогов (последнее сообщение и порядок диалогов)
    sendMessage: build.mutation({
      query: ({ chatId, text }) => ({ url: `chats/${chatId}/messages`, method: 'POST', body: { text } }),
      invalidatesTags: (result, error, { chatId }) => [messagesTag(chatId), CHAT_LIST],
    }),
    // Отметка прочтения меняет только число непрочитанных — перезапрашивается список (и счётчик в шапке)
    markChatRead: build.mutation({
      query: (chatId) => ({ url: `chats/${chatId}/read`, method: 'POST' }),
      invalidatesTags: [CHAT_LIST],
    }),

    // ---------- Жалобы и модерация (подраздел 2.4.2) ----------

    // Жалоба пользователя. 409 — уже жаловался, 400 — своё объявление (сервер присылает понятный текст)
    createComplaint: build.mutation({
      query: (complaint) => ({ url: 'moderation/complaints', method: 'POST', body: complaint }),
      invalidatesTags: [COMPLAINT_LIST],
    }),
    // Очередь жалоб (status: open — по умолчанию) и история решений (resolved, rejected)
    getComplaints: build.query({
      query: (params) => ({ url: 'moderation/complaints', params }),
      providesTags: [COMPLAINT_LIST],
    }),
    // Решение: body — { decision: 'block', comment } или { decision: 'reject' } (moderationForms.js).
    // Блокировка скрывает объявление из всех списков и закрывает остальные жалобы на него, поэтому сбрасываются
    // все теги Ad. Теги сбрасываются и при ошибке: на 409 «уже рассмотрена» очередь сама обновится
    decideComplaint: build.mutation({
      query: ({ id, body }) => ({ url: `moderation/complaints/${id}`, method: 'PATCH', body }),
      invalidatesTags: (result, error, { body }) => (body.decision === 'block' ? [COMPLAINT_LIST, 'Ad'] : [COMPLAINT_LIST]),
    }),
    // Все объявления для администратора, включая заблокированные: тот же тег списков, что у каталога
    getModerationAds: build.query({
      query: (params) => ({ url: 'moderation/ads', params }),
      providesTags: [AD_LISTS],
    }),
    // Прямая блокировка с причиной или разблокировка. Блокировка закрывает открытые жалобы — сбрасывается и очередь
    moderateAd: build.mutation({
      query: ({ id, body }) => ({ url: `moderation/ads/${id}`, method: 'PATCH', body }),
      invalidatesTags: (result, error, { id }) => [adTag(id), AD_LISTS, COMPLAINT_LIST],
    }),

    // ---------- Пользователи и категории (администратор) ----------

    getUsers: build.query({
      query: (params) => ({ url: 'users', params }),
      providesTags: [USER_LIST],
    }),
    // changes — { isBlocked } или { role }. Объявления заблокированного пользователя пропадают из каталога,
    // поэтому сбрасываются и все теги Ad
    updateUser: build.mutation({
      query: ({ id, changes }) => ({ url: `users/${id}`, method: 'PATCH', body: changes }),
      invalidatesTags: [USER_LIST, 'Ad'],
    }),
    createCategory: build.mutation({
      query: (name) => ({ url: 'categories', method: 'POST', body: { name } }),
      invalidatesTags: [CATEGORY_LIST],
    }),
    // Название категории показывается в объявлениях — сбрасываются и они
    renameCategory: build.mutation({
      query: ({ id, name }) => ({ url: `categories/${id}`, method: 'PATCH', body: { name } }),
      invalidatesTags: [CATEGORY_LIST, 'Ad'],
    }),
    // Категорию с объявлениями сервер не удаляет (409 с понятным текстом)
    deleteCategory: build.mutation({
      query: (id) => ({ url: `categories/${id}`, method: 'DELETE' }),
      invalidatesTags: [CATEGORY_LIST],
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
  useGetChatsQuery,
  useGetChatQuery,
  useStartChatMutation,
  useGetMessagesInfiniteQuery,
  useSendMessageMutation,
  useMarkChatReadMutation,
  useCreateComplaintMutation,
  useGetComplaintsQuery,
  useDecideComplaintMutation,
  useGetModerationAdsQuery,
  useModerateAdMutation,
  useGetUsersQuery,
  useUpdateUserMutation,
  useCreateCategoryMutation,
  useRenameCategoryMutation,
  useDeleteCategoryMutation,
} = api;
