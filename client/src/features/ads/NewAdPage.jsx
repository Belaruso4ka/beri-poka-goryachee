import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router';
import { useCreateAdMutation, useGetCategoriesQuery } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import AdForm from './AdForm.jsx';
import { EMPTY_FORM } from './adFormData.js';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';

export default function NewAdPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { data: categories, isLoading, isError, error, refetch } = useGetCategoriesQuery();
  const [createAd, { isLoading: isSending }] = useCreateAdMutation();
  const [serverError, setServerError] = useState('');

  async function handleSubmit(ad) {
    setServerError('');
    try {
      // id, дату публикации и владельца назначает сервер
      const saved = await createAd(ad).unwrap();
      dispatch(notify('Объявление опубликовано'));
      navigate(`/ads/${saved.id}`);
    } catch (saveError) {
      setServerError(`Не удалось сохранить: ${getErrorMessage(saveError)}`);
    }
  }

  let content;
  if (isLoading) {
    content = <Loader text="Загружаем форму…" />;
  } else if (isError) {
    content = (
      <Message isError title="Не удалось загрузить форму" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else {
    content = (
      <AdForm initialValues={EMPTY_FORM} categories={categories} submitText="Опубликовать" cancelTo="/"
        isSending={isSending} serverError={serverError} onSubmit={handleSubmit} />
    );
  }

  return (
    <>
      <p className="back"><Link className="back__link" to="/">← К списку</Link></p>
      <h1 className="page-title">Новое объявление</h1>
      {content}
    </>
  );
}
