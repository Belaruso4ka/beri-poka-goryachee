import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useGetUsersQuery, useUpdateUserMutation } from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { selectUser } from '../auth/authSlice.js';
import { notify } from '../notifications/notificationsSlice.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Field from '../../components/Field.jsx';
import { formatDate } from '../ads/adFormat.js';
import AdminResults from './AdminResults.jsx';
import { ROLE_LABELS, USER_FIELDS } from './adminForms.js';
import { useListParams } from './useListParams.js';

// Тексты окна подтверждения и уведомления для каждого действия над пользователем
function describeAction(user, changes) {
  if (changes.isBlocked === true) {
    return {
      title: 'Заблокировать пользователя?',
      text: `${user.name} (${user.email}) не сможет войти, его объявления пропадут из каталога.`,
      confirmText: 'Заблокировать',
      done: `${user.name}: учётная запись заблокирована`,
    };
  }
  if (changes.isBlocked === false) {
    return { done: `${user.name}: учётная запись разблокирована` };
  }
  if (changes.role === 'admin') {
    return {
      title: 'Назначить администратором?',
      text: `${user.name} получит доступ к админ-разделу: жалобам, блокировкам, пользователям и категориям.`,
      confirmText: 'Назначить',
      done: `${user.name} теперь администратор`,
    };
  }
  return {
    title: 'Снять роль администратора?',
    text: `${user.name} потеряет доступ к админ-разделу.`,
    confirmText: 'Снять роль',
    done: `${user.name} больше не администратор`,
  };
}

function UserItem({ user, isSelf, onChange }) {
  return (
    <li className="admin-item">
      <div className="admin-item__head">
        <h3 className="admin-item__title">{user.name}{isSelf && ' (это вы)'}</h3>
        <span className="ad__badges">
          {user.role === 'admin' && <span className="badge" data-status="admin">{ROLE_LABELS.admin}</span>}
          {user.isBlocked && <span className="badge" data-status="blocked">Заблокирован</span>}
        </span>
      </div>
      <dl className="details admin-item__details">
        <div className="details__row"><dt>Email</dt><dd>{user.email}</dd></div>
        <div className="details__row"><dt>Город</dt><dd>{user.city ?? '—'}</dd></div>
        <div className="details__row"><dt>Роль</dt><dd>{ROLE_LABELS[user.role]}</dd></div>
        <div className="details__row"><dt>На сайте с</dt><dd>{formatDate(user.createdAt)}</dd></div>
      </dl>
      {/* Себя заблокировать и снять с себя роль нельзя (сервер ответит 400) — кнопки сразу неактивны */}
      <div className="actions admin-item__actions">
        {user.isBlocked ? (
          <button className="button button--ghost" type="button" disabled={isSelf}
            onClick={() => onChange(user, { isBlocked: false })}>Разблокировать</button>
        ) : (
          <button className="button button--danger" type="button" disabled={isSelf}
            onClick={() => onChange(user, { isBlocked: true })}>Заблокировать</button>
        )}
        {user.role === 'admin' ? (
          <button className="button button--ghost" type="button" disabled={isSelf}
            onClick={() => onChange(user, { role: 'user' })}>Снять роль администратора</button>
        ) : (
          <button className="button button--ghost" type="button" disabled={isSelf}
            onClick={() => onChange(user, { role: 'admin' })}>Сделать администратором</button>
        )}
      </div>
      {isSelf && <p className="field__hint">Свою учётную запись блокировать и понижать нельзя.</p>}
    </li>
  );
}

/**
 * Вкладка «Пользователи» (/admin/users): поиск по email или имени, фильтры по роли и блокировке,
 * блокировка и смена роли (PATCH /users/:id). Блокировка и смена роли — через окно подтверждения,
 * разблокировка — сразу
 */
export default function UsersTab() {
  const dispatch = useDispatch();
  const currentUser = useSelector(selectUser);
  const { filters, page, apiParams, changeFilters, resetFilters, goToPage } = useListParams(USER_FIELDS);
  const query = useGetUsersQuery(apiParams);
  const [updateUser] = useUpdateUserMutation();
  // Действие, ждущее подтверждения: { user, changes } или null
  const [pending, setPending] = useState(null);
  const pendingTexts = pending ? describeAction(pending.user, pending.changes) : {};

  async function apply(user, changes) {
    setPending(null);
    try {
      await updateUser({ id: user.id, changes }).unwrap();
      dispatch(notify(describeAction(user, changes).done));
    } catch (error) {
      dispatch(notify(`Не удалось изменить: ${getErrorMessage(error)}`, 'error'));
    }
  }

  function handleChange(user, changes) {
    if (changes.isBlocked === false) apply(user, changes);
    else setPending({ user, changes });
  }

  function handleSearch(event) {
    event.preventDefault();
    changeFilters({ q: new FormData(event.currentTarget).get('q').trim() });
  }

  return (
    <section aria-labelledby="users-title">
      <h2 className="section-title" id="users-title">Пользователи</h2>
      <form className="filters filters--admin" role="search" aria-label="Поиск пользователей" onSubmit={handleSearch}>
        <Field id="users-q" label="Поиск" className="filters__search">
          <input className="field__control" type="search" id="users-q" name="q" key={`q-${filters.q}`}
            defaultValue={filters.q} placeholder="Email или имя" autoComplete="off" />
        </Field>
        <Field id="users-role" label="Роль">
          <select className="field__control" id="users-role" value={filters.role}
            onChange={(event) => changeFilters({ role: event.target.value })}>
            <option value="">Любая</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field id="users-blocked" label="Блокировка">
          <select className="field__control" id="users-blocked" value={filters.isBlocked}
            onChange={(event) => changeFilters({ isBlocked: event.target.value })}>
            <option value="">Все</option>
            <option value="false">Активные</option>
            <option value="true">Заблокированные</option>
          </select>
        </Field>
        <div className="filters__actions">
          <button className="button" type="submit">Найти</button>
          <button className="button button--ghost" type="button" onClick={resetFilters}>Сбросить</button>
        </div>
      </form>

      <AdminResults query={query} page={page} onPageChange={goToPage} label="Список пользователей"
        emptyTitle="Никого не найдено" emptyText="Измените запрос или сбросьте фильтры."
        renderItem={(user) => (
          <UserItem key={user.id} user={user} isSelf={user.id === currentUser.id} onChange={handleChange} />
        )} />

      <ConfirmDialog open={pending !== null} title={pendingTexts.title} text={pendingTexts.text}
        confirmText={pendingTexts.confirmText ?? 'Подтвердить'}
        onConfirm={() => apply(pending.user, pending.changes)} onCancel={() => setPending(null)} />
    </section>
  );
}
