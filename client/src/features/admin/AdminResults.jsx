import { getErrorMessage } from '../../api/getErrorMessage.js';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';
import Pagination from '../../components/Pagination.jsx';
import { PAGE_SIZE } from '../ads/adFormat.js';

/**
 * Список во вкладке админ-раздела с состояниями loading / error / empty и пагинацией.
 * query — результат хука RTK Query со списком { items, total }; renderItem — один элемент <li>
 */
export default function AdminResults({ query, page, onPageChange, emptyTitle, emptyText, label, renderItem }) {
  const { data, isLoading, isFetching, isError, error, refetch } = query;

  let content;
  let statusText = '';
  if (isLoading) {
    content = <Loader text="Загружаем…" />;
  } else if (isError) {
    content = (
      <Message isError title="Не удалось загрузить список" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else if (data.items.length === 0) {
    content = <Message title={emptyTitle} text={emptyText} />;
  } else {
    statusText = isFetching ? 'Обновляем список…' : `Найдено: ${data.total}`;
    content = (
      <>
        <ul className="admin-list">{data.items.map(renderItem)}</ul>
        <Pagination page={page} totalPages={Math.ceil(data.total / PAGE_SIZE)} onChange={onPageChange} />
      </>
    );
  }

  return (
    <>
      <div className="status-bar">
        {isFetching && !isLoading && <span className="spinner" />}
        <p className="status-bar__text" role="status">{statusText}</p>
      </div>
      <section className="results" aria-label={label} aria-busy={isFetching}>{content}</section>
    </>
  );
}
