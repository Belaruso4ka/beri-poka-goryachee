import { useSelector } from 'react-redux';
import { Link } from 'react-router';
import { CHATS_POLL_MS, useGetChatsQuery } from '../../api/api.js';
import { photoSrc } from '../../api/config.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { selectUser } from '../auth/authSlice.js';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';
import { formatChatTime, messagePreview } from './chatFormat.js';

function ChatItem({ chat, userId }) {
  const { ad, companion, lastMessage, unreadCount } = chat;

  return (
    <li className={unreadCount > 0 ? 'chat-item chat-item--unread' : 'chat-item'}>
      <div className="chat-item__cover">
        {/* Обложка декоративная: название объявления есть в тексте ссылки */}
        {ad?.coverUrl
          ? <img className="chat-item__image" src={photoSrc(ad.coverUrl)} alt="" loading="lazy" width="800" height="600" />
          : <span className="chat-item__no-photo" aria-hidden="true">—</span>}
      </div>
      <div className="chat-item__body">
        {/* Вся строка кликабельна (::after у ссылки), но ссылка одна: имя собеседника и объявление */}
        <Link className="chat-item__link" to={`/chats/${chat.id}`}>
          <span className="chat-item__name">{companion.name}</span>
          <span className="chat-item__ad">{ad ? ad.title : 'Объявление удалено'}</span>
        </Link>
        <p className="chat-item__preview">{messagePreview(lastMessage, userId)}</p>
      </div>
      <div className="chat-item__side">
        {lastMessage && (
          <time className="chat-item__time" dateTime={lastMessage.createdAt}>{formatChatTime(lastMessage.createdAt)}</time>
        )}
        {unreadCount > 0 && (
          <span className="count-badge"><span className="visually-hidden">Непрочитанных: </span>{unreadCount}</span>
        )}
      </div>
    </li>
  );
}

/**
 * Диалоги /chats: собеседник, объявление, последнее сообщение, число непрочитанных.
 * Список обновляется раз в 15 с (pollingInterval) — тем же запросом, что и счётчик в шапке.
 * refetchOnMountOrArgChange: при открытии страницы список запрашивается заново, а не берётся из кэша
 * до следующего опроса — иначе новый диалог появлялся бы с задержкой до 15 с
 */
export default function ChatsPage() {
  const user = useSelector(selectUser);
  const { data: chats, isLoading, isError, error, refetch } = useGetChatsQuery(undefined, {
    pollingInterval: CHATS_POLL_MS,
    refetchOnMountOrArgChange: true,
  });

  let content;
  if (isLoading) {
    content = <Loader text="Загружаем диалоги…" />;
  } else if (isError) {
    content = (
      <Message isError title="Не удалось загрузить диалоги" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else if (chats.length === 0) {
    content = (
      <Message title="Диалогов пока нет" text="Найдите объявление в каталоге и нажмите «Написать продавцу».">
        <Link className="button" to="/">В каталог</Link>
      </Message>
    );
  } else {
    content = (
      <ul className="chat-list" aria-label="Диалоги">
        {chats.map((chat) => <ChatItem key={chat.id} chat={chat} userId={user.id} />)}
      </ul>
    );
  }

  return (
    <>
      <h1 className="page-title">Сообщения</h1>
      {content}
    </>
  );
}
