import { Link, useSearchParams } from 'react-router';
import { useGetCategoriesQuery, useGetMyAdsQuery } from '../../api/api.js';
import AdCard from './AdCard.jsx';
import AdResults from './AdResults.jsx';
import MyAdsFilters from './MyAdsFilters.jsx';
import StatusSelect from './StatusSelect.jsx';
import Message from '../../components/Message.jsx';
import { MY_ADS_FIELDS, hasActiveFilters, readFilters, readPage, toApiParams, toSearchParams } from './catalogParams.js';

/**
 * «Мои объявления» (Ф7): свои объявления в любом состоянии, в том числе проданные и заблокированные.
 * У заблокированного — причина блокировки, у каждого — быстрая смена состояния без перехода в форму
 */
export default function MyAdsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams, MY_ADS_FIELDS);
  const page = readPage(searchParams.get('page'));

  const myAdsQuery = useGetMyAdsQuery(toApiParams(filters, page));
  const { data: categories = [] } = useGetCategoriesQuery();

  function goToPage(nextPage) {
    setSearchParams({ ...toSearchParams(filters), page: String(nextPage) });
    document.getElementById('main')?.scrollIntoView();
  }

  const empty = hasActiveFilters(filters) || page > 1 ? (
    <Message title="Ничего не найдено" text="Попробуйте изменить запрос или сбросить фильтры.">
      <button className="button" type="button" onClick={() => setSearchParams({})}>Сбросить фильтры</button>
    </Message>
  ) : (
    <Message title="У вас пока нет объявлений" text="Подайте первое — это займёт минуту.">
      <Link className="button" to="/ads/new">Подать объявление</Link>
    </Message>
  );

  function renderCard(ad) {
    return (
      <AdCard key={ad.id} ad={ad}>
        {ad.moderationStatus === 'blocked' && (
          <p className="ad__blocked">
            <strong>Заблокировано администратором.</strong> Причина: {ad.blockReason}
          </p>
        )}
        <StatusSelect ad={ad} />
      </AdCard>
    );
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Мои объявления</h1>
        <Link className="button" to="/ads/new">Подать объявление</Link>
      </div>
      <MyAdsFilters filters={filters} categories={categories}
        onChange={(changes) => setSearchParams(toSearchParams({ ...filters, ...changes }))}
        onReset={() => setSearchParams({})} />
      <AdResults query={myAdsQuery} page={page} onPageChange={goToPage} empty={empty} label="Мои объявления"
        renderCard={renderCard} />
    </>
  );
}
