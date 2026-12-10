import { getErrorMessage } from '../../api/getErrorMessage.js';
import Message from '../../components/Message.jsx';
import Pagination from '../../components/Pagination.jsx';
import { PAGE_SIZE } from './adFormat.js';

const SKELETON_CARDS = 6;

function SkeletonList() {
  return (
    <ul className="ads" aria-hidden="true">
      {Array.from({ length: SKELETON_CARDS }, (_, index) => (
        <li className="ad ad--skeleton" key={index}>
          <span className="skeleton skeleton--cover" />
          <span className="skeleton skeleton--title" />
          <span className="skeleton skeleton--price" />
          <span className="skeleton skeleton--short" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Результаты списка объявлений с состояниями loading / error / empty — общий для каталога и «Моих объявлений».
 * query — результат хука RTK Query; empty — что показать, если ничего нет; renderCard — карточка одного объявления
 */
export default function AdResults({ query, page, onPageChange, empty, renderCard, label }) {
  const { data, isLoading, isFetching, isError, error, refetch } = query;

  let statusText;
  let content;
  if (isLoading) {
    statusText = 'Загружаем объявления…';
    content = <SkeletonList />;
  } else if (isError) {
    statusText = 'Ошибка загрузки';
    content = (
      <Message isError title="Не удалось загрузить объявления" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else if (data.items.length === 0) {
    statusText = 'Объявлений не найдено';
    content = empty;
  } else {
    statusText = isFetching ? 'Обновляем список…' : `Найдено: ${data.total}`;
    content = (
      <>
        <ul className="ads">{data.items.map(renderCard)}</ul>
        <Pagination page={page} totalPages={Math.ceil(data.total / PAGE_SIZE)} onChange={onPageChange} />
      </>
    );
  }

  return (
    <>
      <div className="status-bar">
        {isFetching && <span className="spinner" />}
        <p className="status-bar__text" role="status">{statusText}</p>
      </div>
      {/* Пока идёт запрос новой страницы или фильтра, старый список остаётся на экране, но бледнеет */}
      <section className="results" aria-label={label} aria-busy={isFetching}>
        {content}
      </section>
    </>
  );
}
