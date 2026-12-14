import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router';
import { useCreateComplaintMutation, useStartChatMutation } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { selectUser } from '../auth/authSlice.js';
import { notify } from '../notifications/notificationsSlice.js';
import ComplaintDialog from '../moderation/ComplaintDialog.jsx';
import { toComplaintBody } from '../moderation/moderationForms.js';

/**
 * Кнопки покупателя на карточке чужого опубликованного объявления: «Написать продавцу» и «Пожаловаться».
 * Гостя обе кнопки ведут на вход, после входа он вернётся на эту карточку
 */
export default function AdContactActions({ ad }) {
  const user = useSelector(selectUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [startChat, { isLoading: isStarting }] = useStartChatMutation();
  const [createComplaint] = useCreateComplaintMutation();
  const [isComplaintOpen, setComplaintOpen] = useState(false);

  // Тот же приём, что у RequireAuth: страница входа вернёт по адресу из state.from
  function goToLogin() {
    navigate('/login', { state: { from: location.pathname } });
  }

  // POST /chats находит начатый диалог или создаёт новый — в обоих случаях открываем его.
  // По проданному объявлению новый диалог не начать: сервер отвечает 409 с понятным текстом
  async function handleWrite() {
    if (!user) {
      goToLogin();
      return;
    }
    try {
      const chat = await startChat(ad.id).unwrap();
      navigate(`/chats/${chat.id}`);
    } catch (error) {
      dispatch(notify(`Не удалось начать диалог: ${getErrorMessage(error)}`, 'error'));
    }
  }

  function handleComplain() {
    if (user) setComplaintOpen(true);
    else goToLogin();
  }

  // Ошибку (409 «Вы уже жаловались…») покажет само окно: unwrap() передаёт её в форму
  async function submitComplaint(values) {
    await createComplaint(toComplaintBody(ad.id, values)).unwrap();
    setComplaintOpen(false);
    dispatch(notify('Жалоба отправлена — администратор её рассмотрит'));
  }

  return (
    <section className="contact" aria-label="Связь с продавцом">
      <div className="actions">
        <button className="button" type="button" disabled={isStarting} onClick={handleWrite}>
          {isStarting ? 'Открываем диалог…' : 'Написать продавцу'}
        </button>
        <button className="button button--ghost" type="button" onClick={handleComplain}>Пожаловаться</button>
      </div>
      <ComplaintDialog open={isComplaintOpen} adTitle={ad.title} onSubmit={submitComplaint}
        onClose={() => setComplaintOpen(false)} />
    </section>
  );
}
