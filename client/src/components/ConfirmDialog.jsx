import { useId } from 'react';
import { useModalDialog } from './useModalDialog.js';

// Окно подтверждения опасного действия (удаление, блокировка, смена роли) на элементе <dialog>.
// Esc и «Отмена» вызывают onCancel. id заголовка — useId(): на странице бывает несколько таких окон
export default function ConfirmDialog({ open, title, text, confirmText, onConfirm, onCancel }) {
  const dialogRef = useModalDialog(open);
  const titleId = useId();

  return (
    <dialog className="dialog" ref={dialogRef} onClose={onCancel} aria-labelledby={titleId}>
      <div className="dialog__body">
        <h2 className="dialog__title" id={titleId}>{title}</h2>
        <p>{text}</p>
        <div className="actions">
          <button className="button button--ghost" type="button" onClick={onCancel}>Отмена</button>
          <button className="button button--danger" type="button" onClick={onConfirm}>{confirmText}</button>
        </div>
      </div>
    </dialog>
  );
}
