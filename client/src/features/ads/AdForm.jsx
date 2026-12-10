import { useState } from 'react';
import { Link } from 'react-router';
import Field from '../../components/Field.jsx';
import PhotoPicker from './photos/PhotoPicker.jsx';
import { toMediaIds, validatePhotos } from './photos/photoList.js';
import { STATUS_LABELS } from './adFormat.js';
import { formToAd, validateAd } from './adFormData.js';

// Общая форма создания и редактирования. Что делать с данными, решает страница через onSubmit:
// она получает тело запроса — поля объявления и mediaIds в порядке показа
export default function AdForm({
  initialValues, initialPhotos = [], categories, submitText, cancelTo, isSending, serverError, onSubmit,
}) {
  const [values, setValues] = useState(initialValues);
  const [photos, setPhotos] = useState(initialPhotos);
  const [submitted, setSubmitted] = useState(false);

  // Ошибки пересчитываются при каждом вводе, а показываются после первой попытки отправить форму
  const errors = validateAd(values);
  const photosError = validatePhotos(photos);
  const shownErrors = submitted ? errors : {};
  const isUploading = photos.some((photo) => photo.state === 'uploading');

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length === 0 && !photosError) {
      onSubmit({ ...formToAd(values), mediaIds: toMediaIds(photos) });
    }
  }

  return (
    <form className="ad-form" noValidate onSubmit={handleSubmit}>
      {serverError && <p className="form-error ad-form__wide" role="alert">{serverError}</p>}

      <Field id="ad-title" label="Заголовок" error={shownErrors.title} className="ad-form__wide">
        <input className="field__control" type="text" id="ad-title" name="title" placeholder="Например, велосипед Stels"
          value={values.title} onChange={handleChange} aria-invalid={Boolean(shownErrors.title)} />
      </Field>
      <Field id="ad-category" label="Категория" error={shownErrors.categoryId}>
        <select className="field__control" id="ad-category" name="categoryId"
          value={values.categoryId} onChange={handleChange} aria-invalid={Boolean(shownErrors.categoryId)}>
          <option value="">Выберите категорию</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </Field>
      <Field id="ad-price" label="Цена, BYN" hint="0 — отдать даром" error={shownErrors.price}>
        <input className="field__control" type="number" id="ad-price" name="price" min="0" step="1" inputMode="numeric"
          value={values.price} onChange={handleChange} aria-invalid={Boolean(shownErrors.price)} />
      </Field>
      <Field id="ad-status" label="Состояние">
        <select className="field__control" id="ad-status" name="status" value={values.status} onChange={handleChange}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </Field>
      <Field id="ad-city" label="Город" error={shownErrors.city}>
        <input className="field__control" type="text" id="ad-city" name="city" autoComplete="address-level2"
          value={values.city} onChange={handleChange} aria-invalid={Boolean(shownErrors.city)} />
      </Field>
      <Field id="ad-description" label="Описание" error={shownErrors.description} className="ad-form__wide">
        <textarea className="field__control" id="ad-description" name="description" rows="5"
          value={values.description} onChange={handleChange} aria-invalid={Boolean(shownErrors.description)} />
      </Field>

      {/* Ошибку списка фото («дождитесь загрузки») показываем только после попытки сохранить */}
      <PhotoPicker photos={photos} setPhotos={setPhotos} error={submitted ? photosError : ''} />

      <div className="actions ad-form__wide">
        <button className="button" type="submit" disabled={isSending}>
          {isSending ? 'Сохраняем…' : submitText}
        </button>
        <Link className="button button--ghost" to={cancelTo}>Отмена</Link>
        {isUploading && <p className="actions__note">Фото ещё загружаются…</p>}
      </div>
    </form>
  );
}
