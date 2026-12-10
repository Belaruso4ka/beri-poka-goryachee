import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router';
import { useGetAdQuery, useGetCategoriesQuery, useUpdateAdMutation } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import { selectUser } from '../auth/authSlice.js';
import AdForm from './AdForm.jsx';
import { adToForm } from './adFormData.js';
import { photosFromAd } from './photos/photoList.js';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';

export default function EditAdPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const adQuery = useGetAdQuery(id);
  const categoriesQuery = useGetCategoriesQuery();
  const [updateAd, { isLoading: isSending }] = useUpdateAdMutation();
  const [serverError, setServerError] = useState('');

  async function handleSubmit(ad) {
    setServerError('');
    try {
      // PUT заменяет объявление целиком, mediaIds — текущий список фото формы в порядке показа.
      // Фото, убранные из формы, сервер открепит и удалит в той же операции
      await updateAd({ id, ...ad }).unwrap();
      dispatch(notify('Изменения сохранены'));
      navigate(`/ads/${id}`);
    } catch (saveError) {
      setServerError(`Не удалось сохранить: ${getErrorMessage(saveError)}`);
    }
  }

  function retry() {
    adQuery.refetch();
    categoriesQuery.refetch();
  }

  let content;
  if (adQuery.isLoading || categoriesQuery.isLoading) {
    content = <Loader text="Загружаем форму…" />;
  } else if (adQuery.error?.status === 404) {
    content = (
      <Message title="Объявление не найдено" text="Редактировать нечего: объявление уже удалено.">
        <Link className="button" to="/my/ads">К моим объявлениям</Link>
      </Message>
    );
  } else if (adQuery.isError || categoriesQuery.isError) {
    content = (
      <Message isError title="Не удалось загрузить форму" text={getErrorMessage(adQuery.error ?? categoriesQuery.error)}>
        <button className="button" type="button" onClick={retry}>Повторить</button>
      </Message>
    );
  } else if (adQuery.data.owner.id !== user?.id) {
    // Сервер всё равно ответит 403 на чужое объявление; здесь — понятное сообщение вместо формы
    content = (
      <Message isError title="Нет доступа" text="Редактировать объявление может только его владелец.">
        <Link className="button" to={`/ads/${id}`}>К объявлению</Link>
      </Message>
    );
  } else {
    content = (
      <AdForm initialValues={adToForm(adQuery.data)} initialPhotos={photosFromAd(adQuery.data)}
        categories={categoriesQuery.data} submitText="Сохранить изменения" cancelTo={`/ads/${id}`}
        isSending={isSending} serverError={serverError} onSubmit={handleSubmit} />
    );
  }

  return (
    <>
      <p className="back"><Link className="back__link" to={`/ads/${id}`}>← К объявлению</Link></p>
      <h1 className="page-title">Редактирование объявления</h1>
      {content}
    </>
  );
}
