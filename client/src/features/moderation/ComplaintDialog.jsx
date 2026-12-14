import { useId, useState } from 'react';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { useModalDialog } from '../../components/useModalDialog.js';
import Field from '../../components/Field.jsx';
import { COMPLAINT_REASON_LABELS, TEXT_MAX_LENGTH, validateComplaint } from './moderationForms.js';

// Форма жалобы. Создаётся при каждом открытии окна: причина и комментарий начинаются пустыми
function ComplaintForm({ titleId, adTitle, onSubmit, onCancel }) {
  const [values, setValues] = useState({ reason: '', comment: '' });
  const [submitted, setSubmitted] = useState(false);
  const [isSending, setSending] = useState(false);
  const [serverError, setServerError] = useState('');

  // Ошибки — после первой попытки отправить, дальше пересчитываются на лету (как в остальных формах)
  const errors = submitted ? validateComplaint(values) : {};
  const reasonErrorId = `${titleId}-reason-error`;
  const commentId = `${titleId}-comment`;

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateComplaint(values)).length > 0) return;
    setServerError('');
    setSending(true);
    try {
      // При успехе родитель закрывает окно, форма исчезает
      await onSubmit(values);
    } catch (submitError) {
      // 409 — уже жаловался, 404 — объявление сняли с публикации: сервер присылает понятный текст
      setServerError(getErrorMessage(submitError));
      setSending(false);
    }
  }

  return (
    <form className="dialog__body" noValidate onSubmit={handleSubmit}>
      <h2 className="dialog__title" id={titleId}>Пожаловаться на объявление</h2>
      <p>«{adTitle}». Администратор проверит объявление и, если нарушение подтвердится, заблокирует его.</p>
      {serverError && <p className="form-error" role="alert">{serverError}</p>}

      {/* Группа переключателей: legend — общий вопрос, у каждого варианта — своя подпись */}
      <fieldset className="choice-group" aria-describedby={errors.reason ? reasonErrorId : undefined}>
        <legend className="field__label">Причина</legend>
        {Object.entries(COMPLAINT_REASON_LABELS).map(([value, label]) => (
          <div className="choice" key={value}>
            <input className="choice__input" type="radio" id={`${titleId}-${value}`} name="reason" value={value}
              checked={values.reason === value} onChange={handleChange} />
            <label className="choice__label" htmlFor={`${titleId}-${value}`}>{label}</label>
          </div>
        ))}
        {errors.reason && <p className="field__error" id={reasonErrorId}>{errors.reason}</p>}
      </fieldset>

      <Field id={commentId} label={values.reason === 'other' ? 'Комментарий (обязательно)' : 'Комментарий'}
        hint="Что не так с объявлением. До 500 символов; при причине «Другое» — обязательно." error={errors.comment}>
        <textarea className="field__control" id={commentId} name="comment" rows={3} maxLength={TEXT_MAX_LENGTH}
          value={values.comment} onChange={handleChange} aria-invalid={Boolean(errors.comment)} />
      </Field>

      <div className="actions">
        <button className="button button--ghost" type="button" onClick={onCancel}>Отмена</button>
        <button className="button" type="submit" disabled={isSending}>{isSending ? 'Отправляем…' : 'Отправить жалобу'}</button>
      </div>
    </form>
  );
}

/**
 * Окно жалобы на объявление (POST /moderation/complaints). onSubmit({ reason, comment }) — промис,
 * его отклонение (ошибка RTK Query) показывается внутри окна, окно остаётся открытым
 */
export default function ComplaintDialog({ open, adTitle, onSubmit, onClose }) {
  const dialogRef = useModalDialog(open);
  const titleId = useId();

  return (
    <dialog className="dialog" ref={dialogRef} onClose={onClose} aria-labelledby={titleId}>
      {open && <ComplaintForm titleId={titleId} adTitle={adTitle} onSubmit={onSubmit} onCancel={onClose} />}
    </dialog>
  );
}
