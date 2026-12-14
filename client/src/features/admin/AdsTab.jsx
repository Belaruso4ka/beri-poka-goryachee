import { useState } from 'react';
import { useGetModerationAdsQuery } from '../../api/api.js';
import Field from '../../components/Field.jsx';
import Message from '../../components/Message.jsx';
import AdCard from '../ads/AdCard.jsx';
import AdResults from '../ads/AdResults.jsx';
import { MODERATION_LABELS } from '../ads/adFormat.js';
import AdModerationDialogs from '../moderation/AdModerationDialogs.jsx';
import { MODERATED_AD_FIELDS } from './adminForms.js';
import { useListParams } from './useListParams.js';

/**
 * Вкладка «Объявления» (/admin/ads): все объявления, включая заблокированные, проданные и объявления
 * заблокированных пользователей (GET /moderation/ads). Поиск, фильтр по модерации, блокировка с причиной
 * и разблокировка. Список и карточки — те же, что в каталоге
 */
export default function AdsTab() {
  const { filters, page, apiParams, changeFilters, resetFilters, goToPage } = useListParams(MODERATED_AD_FIELDS);
  const query = useGetModerationAdsQuery(apiParams);
  // Окно модерации: { action: 'block' | 'unblock', ad } или null
  const [moderation, setModeration] = useState(null);

  function handleSearch(event) {
    event.preventDefault();
    changeFilters({ q: new FormData(event.currentTarget).get('q').trim() });
  }

  function renderCard(ad) {
    const isBlocked = ad.moderationStatus === 'blocked';
    return (
      <AdCard key={ad.id} ad={ad} headingLevel={3}>
        <p className="ad__meta">Продавец: {ad.owner.name}</p>
        {isBlocked && <p className="ad__blocked"><strong>Причина блокировки:</strong> {ad.blockReason}</p>}
        <div className="actions ad__actions">
          {isBlocked ? (
            <button className="button button--ghost" type="button"
              onClick={() => setModeration({ action: 'unblock', ad })}>Разблокировать</button>
          ) : (
            <button className="button button--danger" type="button"
              onClick={() => setModeration({ action: 'block', ad })}>Заблокировать</button>
          )}
        </div>
      </AdCard>
    );
  }

  const empty = <Message title="Ничего не найдено" text="Измените запрос или сбросьте фильтры." />;

  return (
    <section aria-labelledby="admin-ads-title">
      <h2 className="section-title" id="admin-ads-title">Все объявления</h2>
      <form className="filters filters--admin" role="search" aria-label="Поиск объявлений" onSubmit={handleSearch}>
        <Field id="admin-ads-q" label="Поиск" className="filters__search">
          <input className="field__control" type="search" id="admin-ads-q" name="q" key={`q-${filters.q}`}
            defaultValue={filters.q} placeholder="Заголовок, описание, город" autoComplete="off" />
        </Field>
        <Field id="admin-ads-moderation" label="Модерация">
          <select className="field__control" id="admin-ads-moderation" value={filters.moderationStatus}
            onChange={(event) => changeFilters({ moderationStatus: event.target.value })}>
            <option value="">Любая</option>
            {Object.entries(MODERATION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <div className="filters__actions">
          <button className="button" type="submit">Найти</button>
          <button className="button button--ghost" type="button" onClick={resetFilters}>Сбросить</button>
        </div>
      </form>

      <AdResults query={query} page={page} onPageChange={goToPage} empty={empty} label="Список объявлений"
        renderCard={renderCard} />
      <AdModerationDialogs target={moderation} onClose={() => setModeration(null)} />
    </section>
  );
}
