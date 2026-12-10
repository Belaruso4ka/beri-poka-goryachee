import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router';
import { useGetAdQuery, useGetCategoriesQuery, useUpdateAdMutation } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import AdForm from './AdForm.jsx';
import { adToForm } from './adFormData.js';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';

export default function EditAdPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const adQuery = useGetAdQuery(id);
  const categoriesQuery = useGetCategoriesQuery();
  const [updateAd, { isLoading: isSending }] = useUpdateAdMutation();
  const [serverError, setServerError] = useState('');

  async function handleSubmit(ad) {
    setServerError('');
    try {
      // PUT заменяет объявление целиком: без mediaIds сервер открепил бы все фотографии.
      // Пока в форме нет фото (этап 4), отправляем текущий набор без изменений
      const mediaIds = adQuery.data.media.map((media) => media.id);
      await updateAd({ id, ...ad, mediaIds }).unwrap();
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
        <Link className="button" to="/">К списку объявлений</Link>
      </Message>
    );
  } else if (adQuery.isError || categoriesQuery.isError) {
    content = (
      <Message isError title="Не удалось загрузить форму" text={getErrorMessage(adQuery.error ?? categoriesQuery.error)}>
        <button className="button" type="button" onClick={retry}>Повторить</button>
      </Message>
    );
  } else {
    content = (
      <AdForm initialValues={adToForm(adQuery.data)} categories={categoriesQuery.data} submitText="Сохранить изменения"
        cancelTo={`/ads/${id}`} isSending={isSending} serverError={serverError} onSubmit={handleSubmit} />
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
