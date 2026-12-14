import { useId, useState } from 'react';
import { getErrorMessage } from '../../api/getErrorMessage.js';
import { useModalDialog } from '../../components/useModalDialog.js';
import Field from '../../components/Field.jsx';
import { TEXT_MAX_LENGTH, checkBlockReason } from './moderationForms.js';

// Форма внутри окна. Она создаётся при каждом открытии окна, поэтому поле всегда начинается пустым
function ReasonForm({ titleId, title, text, confirmText, onSubmit, onCancel }) {
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSending, setSending] = useState(false);
  const [serverError, setServerError] = useState('');
  const error = submitted ? checkBlockReason(reason) : '';
  const fieldId = `${titleId}-reason`;

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (checkBlockReason(reason)) return;
    setServerError('');
    setSending(true);
    try {
      // При успехе родитель закрывает окно, и форма исчезает — состояние после этого не меняем
      await onSubmit(reason);
    } catch (submitError) {
      setServerError(getErrorMessage(submitError));
      setSending(false);
    }
  }

  return (
    <form className="dialog__body" noValidate onSubmit={handleSubmit}>
      <h2 className="dialog__title" id={titleId}>{title}</h2>
      <p>{text}</p>
      {serverError && <p className="form-error" role="alert">{serverError}</p>}
      <Field id={fieldId} label="Причина блокировки" error={error}
        hint="От 5 до 500 символов. Владелец увидит её в «Моих объявлениях».">
        <textarea className="field__control" id={fieldId} rows={3} maxLength={TEXT_MAX_LENGTH}
          value={reason} onChange={(event) => setReason(event.target.value)} aria-invalid={Boolean(error)} />
      </Field>
      <div className="actions">
        <button className="button button--ghost" type="button" onClick={onCancel}>Отмена</button>
        <button className="button button--danger" type="submit" disabled={isSending}>
          {isSending ? 'Блокируем…' : confirmText}
        </button>
      </div>
    </form>
  );
}

/**
 * Окно «Заблокировать объявление» с обязательной причиной: решение по жалобе в очереди
 * и прямая блокировка (вкладка «Объявления», карточка объявления у администратора).
 * onSubmit(reason) — промис; ошибка сервера (например, 409 «Жалоба уже рассмотрена») показывается в окне
 */
export default function BlockReasonDialog({ open, title, text, confirmText = 'Заблокировать', onSubmit, onClose }) {
  const dialogRef = useModalDialog(open);
  const titleId = useId();

  return (
    <dialog className="dialog" ref={dialogRef} onClose={onClose} aria-labelledby={titleId}>
      {open && (
        <ReasonForm titleId={titleId} title={title} text={text} confirmText={confirmText}
          onSubmit={onSubmit} onCancel={onClose} />
      )}
    </dialog>
  );
}
