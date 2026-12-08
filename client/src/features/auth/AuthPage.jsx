import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation } from 'react-router';
import { useLoginMutation, useRegisterMutation } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { loggedIn, selectToken } from './authSlice.js';
import { notify } from '../notifications/notificationsSlice.js';
import Field from '../../components/Field.jsx';

const TEXTS = {
  login: {
    title: 'Вход',
    submit: 'Войти',
    success: 'Вы вошли',
    switchQuestion: 'Нет аккаунта?',
    switchLink: 'Зарегистрироваться',
    switchTo: '/register',
  },
  register: {
    title: 'Регистрация',
    submit: 'Зарегистрироваться',
    success: 'Аккаунт создан, вы вошли',
    switchQuestion: 'Уже есть аккаунт?',
    switchLink: 'Войти',
    switchTo: '/login',
  },
};

// Те же правила, что у сервера: email; при регистрации — пароль от 8 символов, имя 2–50, город (если указан) 2–50
function validate({ email, password, name, city }, mode) {
  const errors = {};
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Укажите email, например anna@example.com.';
  if (mode === 'login') {
    if (password === '') errors.password = 'Введите пароль.';
    return errors;
  }
  if (password.length < 8) errors.password = 'Пароль — не короче 8 символов.';
  const trimmedName = name.trim();
  if (trimmedName.length < 2 || trimmedName.length > 50) errors.name = 'Имя — от 2 до 50 символов.';
  const trimmedCity = city.trim();
  if (trimmedCity !== '' && (trimmedCity.length < 2 || trimmedCity.length > 50)) {
    errors.city = 'Город — от 2 до 50 символов или оставьте поле пустым.';
  }
  return errors;
}

// Тело запроса: при входе — только email и пароль, при регистрации — ещё имя и необязательный город
function toRequestBody({ email, password, name, city }, mode) {
  const credentials = { email: email.trim(), password };
  if (mode === 'login') return credentials;
  const body = { ...credentials, name: name.trim() };
  if (city.trim()) body.city = city.trim();
  return body;
}

export default function AuthPage({ mode }) {
  const texts = TEXTS[mode];
  const token = useSelector(selectToken);
  const dispatch = useDispatch();
  const location = useLocation();
  const [login, loginState] = useLoginMutation();
  const [register, registerState] = useRegisterMutation();
  const [values, setValues] = useState({ email: '', password: '', name: '', city: '' });
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  // Куда вернуть после входа: адрес закрытой страницы, с которой нас перенаправил RequireAuth
  const from = location.state?.from ?? '/';
  // Уже вошли (в том числе сразу после успешного входа) — уходим со страницы входа
  if (token) return <Navigate to={from} replace />;

  const errors = validate(values, mode);
  const shownErrors = submitted ? errors : {};
  const isSending = loginState.isLoading || registerState.isLoading;

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;

    setServerError('');
    const body = toRequestBody(values, mode);
    try {
      const result = await (mode === 'login' ? login(body) : register(body)).unwrap();
      dispatch(loggedIn(result));
      dispatch(notify(texts.success));
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  }

  return (
    <>
      <h1 className="page-title">{texts.title}</h1>
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        {serverError && <p className="form-error" role="alert">{serverError}</p>}

        <Field id="email" label="Email" error={shownErrors.email}>
          <input className="field__control" type="email" id="email" name="email" autoComplete="email"
            value={values.email} onChange={handleChange} aria-invalid={Boolean(shownErrors.email)} />
        </Field>
        <Field id="password" label="Пароль" error={shownErrors.password}>
          <input className="field__control" type="password" id="password" name="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={values.password} onChange={handleChange} aria-invalid={Boolean(shownErrors.password)} />
        </Field>
        {mode === 'register' && (
          <>
            <Field id="name" label="Имя" hint="Его увидят покупатели и продавцы" error={shownErrors.name}>
              <input className="field__control" type="text" id="name" name="name" autoComplete="given-name"
                value={values.name} onChange={handleChange} aria-invalid={Boolean(shownErrors.name)} />
            </Field>
            <Field id="city" label="Город (необязательно)" error={shownErrors.city}>
              <input className="field__control" type="text" id="city" name="city" autoComplete="address-level2"
                value={values.city} onChange={handleChange} aria-invalid={Boolean(shownErrors.city)} />
            </Field>
          </>
        )}

        <div className="actions">
          <button className="button" type="submit" disabled={isSending}>
            {isSending ? 'Отправляем…' : texts.submit}
          </button>
        </div>
        <p className="auth-form__switch">
          {texts.switchQuestion} <Link to={texts.switchTo} state={location.state}>{texts.switchLink}</Link>
        </p>
      </form>
    </>
  );
}
