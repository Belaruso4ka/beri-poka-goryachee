import { Link, useLocation } from 'react-router';
import Message from '../components/Message.jsx';

export default function NotFoundPage() {
  const location = useLocation();

  return (
    <Message title="Страница не найдена">
      <p>Адрес <code className="code">{location.pathname}</code> не соответствует ни одному экрану.</p>
      <Link className="button" to="/">На главную</Link>
    </Message>
  );
}
