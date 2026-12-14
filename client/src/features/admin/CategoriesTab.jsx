import { useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  useCreateCategoryMutation, useDeleteCategoryMutation, useGetCategoriesQuery, useRenameCategoryMutation,
} from '../../api/api.js';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { notify } from '../notifications/notificationsSlice.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import Field from '../../components/Field.jsx';
import Loader from '../../components/Loader.jsx';
import Message from '../../components/Message.jsx';
import { checkCategoryName } from './adminForms.js';

/**
 * Форма с одним полем «Название»: создание категории и переименование.
 * onSave(name) — промис; ошибка сервера (409 «Категория с таким названием уже есть») — у поля
 */
function CategoryNameForm({ id, label, initialName = '', submitText, onSave, onCancel }) {
  const [name, setName] = useState(initialName);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const [isSaving, setSaving] = useState(false);
  const error = serverError || (submitted ? checkCategoryName(name) : '');

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setServerError('');
    if (checkCategoryName(name)) return;
    setSaving(true);
    try {
      await onSave(name.trim());
      setName(initialName);
      setSubmitted(false);
    } catch (saveError) {
      setServerError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="category-form" noValidate onSubmit={handleSubmit}>
      <Field id={id} label={label} error={error}>
        <input className="field__control" type="text" id={id} value={name} maxLength={50} autoComplete="off"
          onChange={(event) => { setName(event.target.value); setServerError(''); }} aria-invalid={Boolean(error)} />
      </Field>
      <div className="category-form__actions">
        <button className="button" type="submit" disabled={isSaving}>{isSaving ? 'Сохраняем…' : submitText}</button>
        {onCancel && <button className="button button--ghost" type="button" onClick={onCancel}>Отмена</button>}
      </div>
    </form>
  );
}

/**
 * Вкладка «Категории» (/admin/categories): создание, переименование, удаление.
 * Удаление — с подтверждением; категорию с объявлениями сервер не удаляет (409 с понятным текстом)
 */
export default function CategoriesTab() {
  const dispatch = useDispatch();
  const { data: categories, isLoading, isError, error, refetch } = useGetCategoriesQuery();
  const [createCategory] = useCreateCategoryMutation();
  const [renameCategory] = useRenameCategoryMutation();
  const [deleteCategory] = useDeleteCategoryMutation();
  const [editingId, setEditingId] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  async function create(name) {
    await createCategory(name).unwrap();
    dispatch(notify(`Категория «${name}» добавлена`));
  }

  async function rename(category, name) {
    await renameCategory({ id: category.id, name }).unwrap();
    setEditingId(null);
    dispatch(notify(`«${category.name}» → «${name}»`));
  }

  async function remove() {
    const category = toDelete;
    setToDelete(null);
    try {
      await deleteCategory(category.id).unwrap();
      dispatch(notify(`Категория «${category.name}» удалена`));
    } catch (deleteError) {
      // 409: «В категории есть объявления (N): удалите их или перенесите в другую категорию»
      dispatch(notify(`Не удалось удалить «${category.name}»: ${getErrorMessage(deleteError)}`, 'error'));
    }
  }

  let list;
  if (isLoading) {
    list = <Loader text="Загружаем категории…" />;
  } else if (isError) {
    list = (
      <Message isError title="Не удалось загрузить категории" text={getErrorMessage(error)}>
        <button className="button" type="button" onClick={refetch}>Повторить</button>
      </Message>
    );
  } else {
    list = (
      <ul className="category-list" aria-label="Категории">
        {categories.map((category) => (
          <li className="category-list__item" key={category.id}>
            {editingId === category.id ? (
              <CategoryNameForm id={`category-${category.id}`} label={`Новое название для «${category.name}»`}
                initialName={category.name} submitText="Сохранить"
                onSave={(name) => rename(category, name)} onCancel={() => setEditingId(null)} />
            ) : (
              <>
                <span className="category-list__name">{category.name}</span>
                <span className="category-list__actions">
                  {/* aria-label: у всех строк кнопки называются одинаково — диктору нужно, какую категорию меняем */}
                  <button className="button button--ghost" type="button" aria-label={`Переименовать «${category.name}»`}
                    onClick={() => setEditingId(category.id)}>Переименовать</button>
                  <button className="button button--danger" type="button" aria-label={`Удалить «${category.name}»`}
                    onClick={() => setToDelete(category)}>Удалить</button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="categories-title">
      <h2 className="section-title" id="categories-title">Категории</h2>
      <CategoryNameForm id="new-category" label="Новая категория" submitText="Добавить" onSave={create} />
      {list}
      <ConfirmDialog open={toDelete !== null} title="Удалить категорию?"
        text={`«${toDelete?.name}» исчезнет из справочника. Категорию, в которой есть объявления, удалить нельзя.`}
        confirmText="Удалить" onConfirm={remove} onCancel={() => setToDelete(null)} />
    </section>
  );
}
