import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router';
import { useDeleteAdMutation, useGetAdQuery } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import { selectUser } from '../auth/authSlice.js';
import StatusBadge from './StatusBadge.jsx';
import { formatDate, formatPrice } from './adFormat.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';

export default function AdDetailPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const { data: ad, isLoading, isError, error, refetch } = useGetAdQuery(id);
  const [deleteAd, { isLoading: isDeleting }] = useDeleteAdMutation();
  const [isConfirmOpen, setConfirmOpen] = useState(false);

  async function handleDelete() {
    setConfirmOpen(false);
    try {
      await deleteAd(id).unwrap();
      dispatch(notify('Объявление удалено'));
      navigate('/');
    } catch (deleteError) {
      dispatch(notify(`Не удалось удалить: ${getErrorMessage(deleteError)}`, 'error'));
    }
  }

  let content;
  if (isLoading) {
    content = <Loader text="Загружаем объявление…" />;
  } else if (error?.status === 404) {
    // 404 — объявления нет или оно скрыто (заблокировано, а мы не владелец)
    content = (
      <Message title="Объявление не найдено" text="Скорее всего, его уже удалили.">
        <Link className="button" to="/">К списку объявлений</Link>
      </Message>
    );
  } else if (isError) {
    content = (
      <Message isError title="Не удалось загрузить объявление" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else {
    // Править и удалять может только владелец; полноценная карточка для всех ролей — этап 4
    const isOwner = ad.owner.id === user?.id;
    content = (
      <article className="detail">
        <h1 className="page-title">{ad.title}</h1>
        <p className="price">{formatPrice(ad.price)}</p>
        <dl className="details">
          <div className="details__row"><dt>Категория</dt><dd>{ad.category?.name ?? 'Без категории'}</dd></div>
          <div className="details__row"><dt>Статус</dt><dd><StatusBadge status={ad.status} /></dd></div>
          {ad.moderationStatus === 'blocked' && (
            <div className="details__row">
              <dt>Модерация</dt>
              <dd><span className="badge" data-status="blocked">Заблокировано</span> {ad.blockReason}</dd>
            </div>
          )}
          <div className="details__row"><dt>Город</dt><dd>{ad.city}</dd></div>
          <div className="details__row"><dt>Опубликовано</dt><dd>{formatDate(ad.createdAt)}</dd></div>
        </dl>
        <p className="detail__text">{ad.description || 'Описание не указано.'}</p>
        {isOwner && (
          <div className="actions">
            <Link className="button" to={`/ads/${id}/edit`}>Редактировать</Link>
            <button className="button button--danger" type="button" disabled={isDeleting} onClick={() => setConfirmOpen(true)}>
              {isDeleting ? 'Удаляем…' : 'Удалить'}
            </button>
          </div>
        )}
      </article>
    );
  }

  return (
    <>
      <p className="back"><Link className="back__link" to="/">← К списку</Link></p>
      {content}
      <ConfirmDialog
        open={isConfirmOpen}
        title="Удалить объявление?"
        text={`«${ad?.title}» исчезнет из списка. Отменить удаление будет нельзя.`}
        confirmText="Удалить"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
