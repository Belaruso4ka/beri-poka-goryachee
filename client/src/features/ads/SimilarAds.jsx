import { useGetSimilarAdsQuery } from '../../api/api.js';
import AdCard from './AdCard.jsx';

/**
 * Блок «Похожие объявления» (рекомендации, бонус варианта): до 4 объявлений той же категории,
 * порядок — по баллу сходства на сервере (формула 2.1). Нет похожих или ошибка — блок просто не показывается:
 * карточка объявления важнее, а ошибка рекомендаций не мешает ею пользоваться
 */
export default function SimilarAds({ adId }) {
  const { data: similar, isLoading, isError } = useGetSimilarAdsQuery(adId);

  if (isError || (!isLoading && similar.length === 0)) return null;

  return (
    <section className="similar" aria-labelledby="similar-title" aria-busy={isLoading}>
      <h2 className="similar__title" id="similar-title">Похожие объявления</h2>
      {isLoading ? (
        <p className="loading" role="status"><span className="spinner" /> Подбираем похожие…</p>
      ) : (
        <ul className="ads ads--compact">
          {similar.map((ad) => <AdCard key={ad.id} ad={ad} headingLevel={3} />)}
        </ul>
      )}
    </section>
  );
}
