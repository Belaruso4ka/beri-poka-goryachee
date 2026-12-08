import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation } from 'react-router';
import { useLoginMutation, useSignupMutation } from '../../api/api.js';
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
    switchTo: '/signup',
  },
  signup: {
    title: 'Регистрация',
    submit: 'Зарегистрироваться',
    success: 'Аккаунт создан, вы вошли',
    switchQuestion: 'Уже есть аккаунт?',
    switchLink: 'Войти',
    switchTo: '/login',
  },
};

// Те же правила, что у сервера (ЛР06): email и пароль от 8 символов
function validateCredentials({ email, password }) {
  const errors = {};
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Укажите email, например anna@example.com.';
  if (password.length < 8) errors.password = 'Пароль — не короче 8 символов.';
  return errors;
}

export default function AuthPage({ mode }) {
  const texts = TEXTS[mode];
  const token = useSelector(selectToken);
  const dispatch = useDispatch();
  const location = useLocation();
  const [login, loginState] = useLoginMutation();
  const [signup, signupState] = useSignupMutation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  // Куда вернуть после входа: адрес закрытой страницы, с которой нас перенаправил RequireAuth
  const from = location.state?.from ?? '/';
  // Уже вошли (в том числе сразу после успешного входа) — уходим со страницы входа
  if (token) return <Navigate to={from} replace />;

  const errors = validateCredentials(values);
  const shownErrors = submitted ? errors : {};
  const isSending = loginState.isLoading || signupState.isLoading;

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;

    setServerError('');
    const credentials = { email: values.email.trim(), password: values.password };
    try {
      const result = await (mode === 'login' ? login(credentials) : signup(credentials)).unwrap();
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
