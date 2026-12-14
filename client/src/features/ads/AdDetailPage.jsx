import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useDeleteAdMutation, useGetAdQuery } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import { selectUser } from '../auth/authSlice.js';
import Gallery from './Gallery.jsx';
import SimilarAds from './SimilarAds.jsx';
import StatusBadge from './StatusBadge.jsx';
import StatusSelect from './StatusSelect.jsx';
import { formatDate, formatPrice } from './adFormat.js';
import AdContactActions from './AdContactActions.jsx';
import AdModerationDialogs from '../moderation/AdModerationDialogs.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';

/**
 * Карточка объявления /ads/:id (Ф3): галерея, цена, описание, продавец, отметки «Продано» и «Заблокировано»,
 * похожие объявления. Остальным (и гостю) у опубликованного — «Написать продавцу» и «Пожаловаться».
 * Владельцу — правка, смена состояния и удаление; администратору — блокировка, разблокировка и удаление
 */
export default function AdDetailPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector(selectUser);
  const { data: ad, isLoading, isError, error, refetch } = useGetAdQuery(id);
  const [deleteAd, { isLoading: isDeleting }] = useDeleteAdMutation();
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  // Окно модерации: { action: 'block' | 'unblock', ad } или null
  const [moderation, setModeration] = useState(null);

  // Куда вести «Назад»: список, с которого пришли (с фильтрами), иначе — каталог
  const backTo = location.state?.backTo ?? '/';

  // Переход на похожее объявление меняет только id в адресе: страница та же, поэтому прокрутку сбрасываем сами
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const isOwner = Boolean(ad && user && ad.owner.id === user.id);
  const isAdmin = user?.role === 'admin';
  const isBlocked = ad?.moderationStatus === 'blocked';

  async function handleDelete() {
    setConfirmOpen(false);
    try {
      await deleteAd(id).unwrap();
      dispatch(notify('Объявление удалено'));
      navigate(isOwner ? '/my/ads' : backTo);
    } catch (deleteError) {
      dispatch(notify(`Не удалось удалить: ${getErrorMessage(deleteError)}`, 'error'));
    }
  }

  let content;
  if (isLoading) {
    content = <Loader text="Загружаем объявление…" />;
  } else if (error?.status === 404) {
    // 404 — объявления нет или оно скрыто: заблокировано либо продавец заблокирован, а мы не владелец и не админ
    content = (
      <Message title="Объявление не найдено" text="Его удалили или сняли с публикации.">
        <Link className="button" to="/">В каталог</Link>
      </Message>
    );
  } else if (isError) {
    content = (
      <Message isError title="Не удалось загрузить объявление" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else {
    content = (
      <>
        <article className="detail">
          <div className="detail__media">
            {/* key: на другом объявлении галерея начинается с первого фото */}
            <Gallery key={ad.id} media={ad.media} title={ad.title} />
          </div>

          <div className="detail__info">
            <h1 className="page-title detail__title">{ad.title}</h1>
            <p className="price detail__price">{formatPrice(ad.price)}</p>
            <p className="detail__badges">
              <StatusBadge status={ad.status} />
              {ad.moderationStatus === 'blocked' && <StatusBadge status="blocked" />}
            </p>

            {/* Заблокированное видят только владелец и администратор (остальным сервер отвечает 404) */}
            {ad.moderationStatus === 'blocked' && (
              <div className="notice notice--danger" role="note">
                <p className="notice__title">Заблокировано: {ad.blockReason}</p>
                <p>Объявление скрыто из каталога и поиска. {isOwner && 'Видите его только вы и администратор.'}</p>
              </div>
            )}
            {ad.status === 'sold' && ad.moderationStatus !== 'blocked' && (
              <div className="notice" role="note">
                <p>Продано: объявление не показывается в каталоге, но открывается по ссылке.</p>
              </div>
            )}

            <dl className="details">
              <div className="details__row"><dt>Категория</dt><dd>{ad.category?.name ?? 'Без категории'}</dd></div>
              <div className="details__row"><dt>Город</dt><dd>{ad.city}</dd></div>
              <div className="details__row">
                <dt>Продавец</dt>
                <dd>{ad.owner.name}{ad.owner.city && ad.owner.city !== ad.city ? `, ${ad.owner.city}` : ''}</dd>
              </div>
              <div className="details__row"><dt>Опубликовано</dt><dd>{formatDate(ad.createdAt)}</dd></div>
            </dl>

            {/* Заблокированное объявление чужим не видно, а сервер не дал бы ни написать, ни пожаловаться (404) */}
            {!isOwner && !isBlocked && <AdContactActions ad={ad} />}

            {isOwner && (
              <section className="owner-panel" aria-labelledby="owner-panel-title">
                <h2 className="owner-panel__title" id="owner-panel-title">Ваше объявление</h2>
                <StatusSelect ad={ad} id="detail-status" />
                <div className="actions">
                  <Link className="button" to={`/ads/${ad.id}/edit`}>Редактировать</Link>
                  <button className="button button--danger" type="button" disabled={isDeleting}
                    onClick={() => setConfirmOpen(true)}>
                    {isDeleting ? 'Удаляем…' : 'Удалить'}
                  </button>
                </div>
              </section>
            )}
            {isAdmin && (
              <section className="owner-panel owner-panel--admin" aria-labelledby="admin-panel-title">
                <h2 className="owner-panel__title" id="admin-panel-title">Администратор</h2>
                <div className="actions">
                  {isBlocked ? (
                    <button className="button button--ghost" type="button"
                      onClick={() => setModeration({ action: 'unblock', ad })}>Разблокировать</button>
                  ) : (
                    <button className="button button--danger" type="button"
                      onClick={() => setModeration({ action: 'block', ad })}>Заблокировать</button>
                  )}
                  {/* Своё объявление администратор удаляет кнопкой из панели владельца выше */}
                  {!isOwner && (
                    <button className="button button--danger" type="button" disabled={isDeleting}
                      onClick={() => setConfirmOpen(true)}>
                      {isDeleting ? 'Удаляем…' : 'Удалить объявление'}
                    </button>
                  )}
                </div>
              </section>
            )}
          </div>

          <section className="detail__description" aria-labelledby="description-title">
            <h2 className="detail__subtitle" id="description-title">Описание</h2>
            <p className="detail__text">{ad.description || 'Продавец не добавил описание.'}</p>
          </section>
        </article>

        <SimilarAds adId={ad.id} />
      </>
    );
  }

  return (
    <>
      <p className="back">
        <Link className="back__link" to={backTo}>{backTo === '/' ? '← В каталог' : '← Назад к списку'}</Link>
      </p>
      {content}
      <ConfirmDialog
        open={isConfirmOpen}
        title="Удалить объявление?"
        text={`«${ad?.title}» исчезнет вместе с фотографиями. Отменить удаление будет нельзя.`}
        confirmText="Удалить"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
      <AdModerationDialogs target={moderation} onClose={() => setModeration(null)} />
    </>
  );
}
