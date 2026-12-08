import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { dismiss } from './notificationsSlice.js';

const NOTICE_MS = 4000;

function Toast({ notification }) {
  const dispatch = useDispatch();

  useEffect(() => {
    const timer = setTimeout(() => dispatch(dismiss(notification.id)), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [dispatch, notification.id]);

  return <p className={`toast toast--${notification.type}`}>{notification.text}</p>;
}

// Уведомления лежат в store, а не в экране, поэтому переживают переход на другую страницу
export default function Toasts() {
  const notifications = useSelector((state) => state.notifications);

  return (
    <div className="toasts" role="status">
      {notifications.map((notification) => (
        <Toast key={notification.id} notification={notification} />
      ))}
    </div>
  );
}
