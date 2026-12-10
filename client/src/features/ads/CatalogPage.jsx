import { Link, useSearchParams } from 'react-router';
import { useGetCatalogQuery, useGetCategoriesQuery, useGetCitiesQuery } from '../../api/api.js';
import AdCard from './AdCard.jsx';
import AdResults from './AdResults.jsx';
import CatalogFilters from './CatalogFilters.jsx';
import Message from '../../components/Message.jsx';
import { CATALOG_FIELDS, hasActiveFilters, readFilters, readPage, toApiParams, toSearchParams } from './catalogParams.js';

/**
 * Публичный каталог «/» (Ф1, Ф2): открыт гостю. Поиск, фильтры, сортировка и страница — в адресе,
 * с теми же именами, что у API: ?q=…&categoryId=…&city=…&priceMin=…&priceMax=…&status=…&sort=…&page=…
 */
export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams, CATALOG_FIELDS);
  const page = readPage(searchParams.get('page'));

  const catalogQuery = useGetCatalogQuery(toApiParams(filters, page));
  const { data: categories = [] } = useGetCategoriesQuery();
  const { data: cities = [] } = useGetCitiesQuery();

  function changeFilters(changes) {
    setSearchParams(toSearchParams({ ...filters, ...changes }));
  }

  function goToPage(nextPage) {
    setSearchParams({ ...toSearchParams(filters), page: String(nextPage) });
    // Кнопки страниц — под списком: возвращаемся к началу результатов
    document.getElementById('main')?.scrollIntoView();
  }

  const empty = hasActiveFilters(filters) || page > 1 ? (
    <Message title="Ничего не найдено" text="Попробуйте изменить запрос или сбросить фильтры.">
      <button className="button" type="button" onClick={() => setSearchParams({})}>Сбросить фильтры</button>
    </Message>
  ) : (
    <Message title="Объявлений пока нет" text="Станьте первым — подайте объявление.">
      <Link className="button" to="/ads/new">Подать объявление</Link>
    </Message>
  );

  return (
    <>
      <h1 className="page-title">Объявления</h1>
      <p className="lead">От велосипеда до учебника — отдают даром или продают недорого.</p>
      <CatalogFilters filters={filters} categories={categories} cities={cities}
        onChange={changeFilters} onReset={() => setSearchParams({})} />
      <AdResults query={catalogQuery} page={page} onPageChange={goToPage} empty={empty} label="Каталог объявлений"
        renderCard={(ad) => <AdCard key={ad.id} ad={ad} />} />
    </>
  );
}
