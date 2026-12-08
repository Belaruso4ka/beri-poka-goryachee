import { Link, useSearchParams } from 'react-router';
import { PAGE_SIZE, useGetCategoriesQuery, useGetMyAdsQuery } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import AdCard from './AdCard.jsx';
import AdFilters from './AdFilters.jsx';
import Message from '../../components/Message.jsx';
import Pagination from '../../components/Pagination.jsx';

const SKELETON_CARDS = 6;

function readPage(value) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function SkeletonList() {
  return (
    <ul className="ads" aria-hidden="true">
      {Array.from({ length: SKELETON_CARDS }, (_, index) => (
        <li className="ad ad--skeleton" key={index}>
          <span className="skeleton skeleton--title" />
          <span className="skeleton skeleton--price" />
          <span className="skeleton" />
          <span className="skeleton skeleton--short" />
        </li>
      ))}
    </ul>
  );
}

export default function AdsListPage() {
  // Фильтры и номер страницы живут в адресе (?q=…&status=…&page=2): переживают F5 и кнопку «Назад»
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = {
    q: searchParams.get('q') ?? '',
    categoryId: searchParams.get('categoryId') ?? '',
    status: searchParams.get('status') ?? '',
  };
  const page = readPage(searchParams.get('page'));
  const hasFilters = Boolean(filters.q || filters.categoryId || filters.status);

  // Пустая строка означает «фильтр не задан»: undefined не попадает в адрес запроса
  const { data, isLoading, isFetching, isError, error, refetch } = useGetMyAdsQuery({
    q: filters.q || undefined,
    categoryId: filters.categoryId || undefined,
    status: filters.status || undefined,
    page,
  });
  const { data: categories = [] } = useGetCategoriesQuery();

  // Новый фильтр — снова с первой страницы, поэтому page в адрес не переносится
  function changeFilters(changes) {
    const next = { ...filters, ...changes };
    const params = {};
    for (const [name, value] of Object.entries(next)) {
      if (value) params[name] = value;
    }
    setSearchParams(params);
  }

  function goToPage(nextPage) {
    const params = new URLSearchParams(searchParams);
    params.set('page', nextPage);
    setSearchParams(params);
  }

  let statusText = '';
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
    content = hasFilters || page > 1 ? (
      <Message title="Ничего не найдено" text="Попробуйте изменить запрос или сбросить фильтры.">
        <button className="button" type="button" onClick={() => setSearchParams({})}>Сбросить фильтры</button>
      </Message>
    ) : (
      <Message title="У вас пока нет объявлений" text="Подайте первое — это займёт минуту.">
        <Link className="button" to="/ads/new">Подать объявление</Link>
      </Message>
    );
  } else {
    statusText = isFetching ? 'Обновляем список…' : `Найдено: ${data.total}`;
    content = (
      <>
        <ul className="ads">
          {data.items.map((ad) => <AdCard key={ad.id} ad={ad} />)}
        </ul>
        <Pagination page={page} totalPages={Math.ceil(data.total / PAGE_SIZE)} onChange={goToPage} />
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">Мои объявления</h1>
      <AdFilters filters={filters} categories={categories} onChange={changeFilters} onRefresh={refetch} />

      <div className="status-bar">
        {isFetching && <span className="spinner" />}
        <p className="status-bar__text" role="status">{statusText}</p>
      </div>

      {/* Пока идёт запрос новой страницы или фильтра, старый список остаётся на экране, но бледнеет */}
      <section className="results" aria-label="Список объявлений" aria-busy={isFetching}>
        {content}
      </section>
    </>
  );
}
