import { createSlice, nanoid } from '@reduxjs/toolkit';

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: [],
  reducers: {
    notify: {
      reducer(state, action) {
        state.push(action.payload);
      },
      // prepare собирает payload до редьюсера: dispatch(notify('Сохранено')) → { id, text, type }.
      // Случайный id создаётся здесь, потому что сам редьюсер должен быть чистой функцией
      prepare(text, type = 'success') {
        return { payload: { id: nanoid(), text, type } };
      },
    },
    dismiss(state, action) {
      return state.filter((notification) => notification.id !== action.payload);
    },
  },
});

export const { notify, dismiss } = notificationsSlice.actions;
export default notificationsSlice.reducer;
