import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router';
import {
  MESSAGES_POLL_MS, useGetChatQuery, useGetMessagesInfiniteQuery, useMarkChatReadMutation, useSendMessageMutation,
} from '../../api/api.js';
import { photoSrc } from '../../api/config.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { selectUser } from '../auth/authSlice.js';
import Field from '../../components/Field.jsx';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';
import {
  MESSAGE_MAX_LENGTH, checkMessageText, flattenPages, formatMessageTime, isReadByCompanion, newestCompanionMessageId,
} from './chatFormat.js';

// Заголовок диалога: собеседник и объявление. Объявление могли удалить — переписка при этом остаётся (ad: null)
function ChatHeader({ chat }) {
  const { ad, companion } = chat;
  return (
    <div className="chat-head">
      {ad?.coverUrl && <img className="chat-head__image" src={photoSrc(ad.coverUrl)} alt="" width="800" height="600" />}
      <div>
        <h1 className="page-title chat-head__title">{companion.name}</h1>
        {ad ? (
          <p className="chat-head__ad">Объявление: <Link to={`/ads/${ad.id}`}>{ad.title}</Link></p>
        ) : (
          <p className="chat-head__ad">Объявление удалено, но переписку можно продолжить.</p>
        )}
      </div>
    </div>
  );
}

// Одно сообщение. Автор для экранного диктора — скрытым текстом: на экране его показывают сторона и цвет
function MessageItem({ message, isMine, companionName, companionLastReadAt }) {
  const isRead = isMine && isReadByCompanion(message, companionLastReadAt);
  return (
    <li className={isMine ? 'msg msg--mine' : 'msg'}>
      <p className="msg__text">
        <span className="visually-hidden">{isMine ? 'Вы' : companionName}: </span>
        {message.text}
      </p>
      <p className="msg__meta">
        <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
        {isMine && <span className="msg__state">{isRead ? ' · прочитано' : ' · отправлено'}</span>}
      </p>
    </li>
  );
}

/**
 * Лента сообщений. Данные — infinite query (api.js: getMessages): порции по 50, опрос раз в 5 с.
 * «Показать ранние» догружает следующую порцию (fetchNextPage); опрос перезапрашивает все загруженные порции
 */
function MessageLog({ chatId, chat, userId }) {
  const query = useGetMessagesInfiniteQuery(chatId, { pollingInterval: MESSAGES_POLL_MS });
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = query;
  const [markRead] = useMarkChatReadMutation();
  const logRef = useRef(null);
  const markedRef = useRef(null);

  const messages = flattenPages(data?.pages);
  // Отметка прочтения собеседника приходит с каждой порцией; самая свежая — у первой (самой новой)
  const companionLastReadAt = data?.pages[0]?.companionLastReadAt ?? null;
  const newestId = messages.at(-1)?.id ?? null;
  const newestCompanionId = newestCompanionMessageId(messages, userId);

  // Появилось новое сообщение собеседника (или диалог только открыт) — отмечаем диалог прочитанным.
  // В ref — id, для которого /read уже вызван, чтобы не повторять его на каждом опросе
  useEffect(() => {
    if (newestCompanionId !== null && newestCompanionId !== markedRef.current) {
      markedRef.current = newestCompanionId;
      markRead(chatId);
    }
  }, [newestCompanionId, chatId, markRead]);

  // Новое сообщение внизу ленты — прокручиваем к нему. Догрузка ранних сообщений newestId не меняет,
  // и прокрутка остаётся на месте (браузер удерживает видимое сообщение — scroll anchoring)
  useEffect(() => {
    const log = logRef.current;
    if (log && newestId !== null) log.scrollTop = log.scrollHeight;
  }, [newestId]);

  if (isLoading) return <Loader text="Загружаем сообщения…" />;
  if (isError) {
    return (
      <Message isError title="Не удалось загрузить сообщения" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  }

  return (
    // role="log": экранный диктор сам прочитает новые сообщения, когда они появятся внизу.
    // tabIndex: ленту с прокруткой можно прокручивать с клавиатуры стрелками
    <div className="chat-log" ref={logRef} role="log" aria-label="Сообщения диалога" tabIndex={0}>
      {hasNextPage && (
        <p className="chat-log__more">
          <button className="button button--ghost" type="button" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
            {isFetchingNextPage ? 'Загружаем…' : 'Показать ранние сообщения'}
          </button>
        </p>
      )}
      {messages.length === 0 ? (
        <p className="chat-log__empty">Сообщений пока нет. Напишите первым — например, спросите, актуально ли объявление.</p>
      ) : (
        <ol className="msgs">
          {messages.map((message) => (
            <MessageItem key={message.id} message={message} isMine={message.senderId === userId}
              companionName={chat.companion.name} companionLastReadAt={companionLastReadAt} />
          ))}
        </ol>
      )}
    </div>
  );
}

// Отправка: Enter — отправить, Shift+Enter — новая строка. После отправки лента перезапрашивается (тег Message)
function MessageForm({ chatId }) {
  const [sendMessage, { isLoading }] = useSendMessageMutation();
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  async function send() {
    if (isLoading) return;
    const problem = checkMessageText(text);
    setError(problem);
    if (problem) return;
    try {
      await sendMessage({ chatId, text: text.trim() }).unwrap();
      setText('');
    } catch (sendError) {
      setError(`Сообщение не отправлено: ${getErrorMessage(sendError)}`);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    send();
  }

  // isComposing — идёт набор через IME (например, китайская раскладка): Enter там подтверждает символ
  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <form className="chat-form" noValidate onSubmit={handleSubmit}>
      <Field id="message-text" label="Сообщение" hint="Enter — отправить, Shift+Enter — новая строка." error={error}>
        <textarea className="field__control chat-form__text" id="message-text" rows={2} maxLength={MESSAGE_MAX_LENGTH}
          value={text} onChange={(event) => setText(event.target.value)} onKeyDown={handleKeyDown}
          aria-invalid={Boolean(error)} />
      </Field>
      <button className="button chat-form__send" type="submit" disabled={isLoading}>
        {isLoading ? 'Отправляем…' : 'Отправить'}
      </button>
    </form>
  );
}

/**
 * Диалог /chats/:id: заголовок (GET /chats/:id), лента (опрос раз в 5 с) и отправка.
 * Чужой или несуществующий диалог сервер не отдаёт (404) — переписка приватна, даже для администратора
 */
export default function ChatPage() {
  const { id } = useParams();
  const user = useSelector(selectUser);
  const { data: chat, isLoading, isError, error, refetch } = useGetChatQuery(id);

  let content;
  if (isLoading) {
    content = <Loader text="Открываем диалог…" />;
  } else if (error?.status === 404) {
    content = (
      <Message title="Диалог не найден" text="Его нет или вы в нём не участвуете.">
        <Link className="button" to="/chats">Ко всем диалогам</Link>
      </Message>
    );
  } else if (isError) {
    content = (
      <Message isError title="Не удалось открыть диалог" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else {
    // key: при переходе в другой диалог лента и форма создаются заново (пустое поле, новая отметка /read)
    content = (
      <section className="chat" key={id}>
        <ChatHeader chat={chat} />
        <MessageLog chatId={id} chat={chat} userId={user.id} />
        <MessageForm chatId={id} />
      </section>
    );
  }

  return (
    <>
      <p className="back"><Link className="back__link" to="/chats">← Все диалоги</Link></p>
      {content}
    </>
  );
}
