import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router';
import { useChangePasswordMutation, useGetProfileQuery, useUpdateProfileMutation } from '../../api/api.js';
import { getErrorMessage, getFieldErrors } from '../../api/getErrorMessage.js';
import { profileUpdated } from '../auth/authSlice.js';
import { notify } from '../notifications/notificationsSlice.js';
import { profileToRequest, validatePasswordChange, validateProfile } from '../auth/userValidation.js';
import { formatDate } from '../ads/adFormat.js';
import Field from '../../components/Field.jsx';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';

const ROLE_LABELS = { user: 'пользователь', admin: 'администратор' };
const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

// Имя и город (PATCH /users/me). Email и роль здесь не меняются
function ProfileForm({ profile }) {
  const dispatch = useDispatch();
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();
  const [values, setValues] = useState({ name: profile.name, city: profile.city ?? '' });
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  const errors = submitted ? validateProfile(values) : {};

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateProfile(values)).length > 0) return;
    setServerError('');
    try {
      const saved = await updateProfile(profileToRequest(values)).unwrap();
      // Имя в шапке берётся из среза auth — обновляем его тоже
      dispatch(profileUpdated(saved));
      dispatch(notify('Профиль сохранён'));
    } catch (saveError) {
      setServerError(`Не удалось сохранить: ${getErrorMessage(saveError)}`);
    }
  }

  return (
    <form className="profile-form" noValidate onSubmit={handleSubmit} aria-labelledby="profile-form-title">
      <h2 className="section-title" id="profile-form-title">Имя и город</h2>
      {serverError && <p className="form-error" role="alert">{serverError}</p>}
      <Field id="profile-name" label="Имя" hint="Его видят покупатели и продавцы" error={errors.name}>
        <input className="field__control" type="text" id="profile-name" name="name" autoComplete="given-name"
          value={values.name} onChange={handleChange} aria-invalid={Boolean(errors.name)} />
      </Field>
      <Field id="profile-city" label="Город (необязательно)" hint="Подставляется в новое объявление" error={errors.city}>
        <input className="field__control" type="text" id="profile-city" name="city" autoComplete="address-level2"
          value={values.city} onChange={handleChange} aria-invalid={Boolean(errors.city)} />
      </Field>
      <div className="actions">
        <button className="button" type="submit" disabled={isLoading}>{isLoading ? 'Сохраняем…' : 'Сохранить'}</button>
      </div>
    </form>
  );
}

// Смена пароля (PUT /users/me/password). Неверный текущий пароль сервер возвращает ошибкой поля (400)
function PasswordForm() {
  const dispatch = useDispatch();
  const [changePassword, { isLoading }] = useChangePasswordMutation();
  const [values, setValues] = useState(EMPTY_PASSWORDS);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const errors = submitted ? { ...serverErrors, ...validatePasswordChange(values) } : {};

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    // Ошибка сервера относится к прежнему значению поля — после правки её убираем
    setServerErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setServerErrors({});
    setServerError('');
    if (Object.keys(validatePasswordChange(values)).length > 0) return;
    try {
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword }).unwrap();
      setValues(EMPTY_PASSWORDS);
      setSubmitted(false);
      dispatch(notify('Пароль изменён'));
    } catch (saveError) {
      const fieldErrors = getFieldErrors(saveError);
      setServerErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) setServerError(`Не удалось изменить пароль: ${getErrorMessage(saveError)}`);
    }
  }

  return (
    <form className="profile-form" noValidate onSubmit={handleSubmit} aria-labelledby="password-form-title">
      <h2 className="section-title" id="password-form-title">Смена пароля</h2>
      {serverError && <p className="form-error" role="alert">{serverError}</p>}
      <Field id="current-password" label="Текущий пароль" error={errors.currentPassword}>
        <input className="field__control" type="password" id="current-password" name="currentPassword"
          autoComplete="current-password" value={values.currentPassword} onChange={handleChange}
          aria-invalid={Boolean(errors.currentPassword)} />
      </Field>
      <Field id="new-password" label="Новый пароль" hint="Не короче 8 символов" error={errors.newPassword}>
        <input className="field__control" type="password" id="new-password" name="newPassword"
          autoComplete="new-password" value={values.newPassword} onChange={handleChange}
          aria-invalid={Boolean(errors.newPassword)} />
      </Field>
      <Field id="confirm-password" label="Новый пароль ещё раз" error={errors.confirmPassword}>
        <input className="field__control" type="password" id="confirm-password" name="confirmPassword"
          autoComplete="new-password" value={values.confirmPassword} onChange={handleChange}
          aria-invalid={Boolean(errors.confirmPassword)} />
      </Field>
      <div className="actions">
        <button className="button" type="submit" disabled={isLoading}>{isLoading ? 'Меняем…' : 'Изменить пароль'}</button>
      </div>
    </form>
  );
}

/** Профиль /profile (Ф10): имя, город, смена пароля и ссылка на «Мои объявления» */
export default function ProfilePage() {
  const { data: profile, isLoading, isError, error, refetch } = useGetProfileQuery();

  let content;
  if (isLoading) {
    content = <Loader text="Загружаем профиль…" />;
  } else if (isError) {
    content = (
      <Message isError title="Не удалось загрузить профиль" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else {
    content = (
      <>
        <dl className="details profile-summary">
          <div className="details__row"><dt>Email</dt><dd>{profile.email}</dd></div>
          <div className="details__row"><dt>Роль</dt><dd>{ROLE_LABELS[profile.role] ?? profile.role}</dd></div>
          <div className="details__row"><dt>На сайте с</dt><dd>{formatDate(profile.createdAt)}</dd></div>
        </dl>
        <p><Link to="/my/ads">Мои объявления →</Link></p>
        <div className="profile-forms">
          {/* key: после сохранения форма берёт новые значения с сервера */}
          <ProfileForm key={profile.name + (profile.city ?? '')} profile={profile} />
          <PasswordForm />
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">Профиль</h1>
      {content}
    </>
  );
}
