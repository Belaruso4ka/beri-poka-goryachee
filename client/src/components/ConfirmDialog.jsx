import { useEffect, useRef } from 'react';

// Окно подтверждения на элементе <dialog>. showModal() блокирует страницу под окном, Esc закрывает его.
// Открыто окно или нет, решает родитель через проп open; эффект приводит к этому настоящий <dialog>
export default function ConfirmDialog({ open, title, text, confirmText, onConfirm, onCancel }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog className="dialog" ref={dialogRef} onClose={onCancel} aria-labelledby="confirm-title">
      <div className="dialog__body">
        <h2 className="dialog__title" id="confirm-title">{title}</h2>
        <p>{text}</p>
        <div className="actions">
          <button className="button button--ghost" type="button" onClick={onCancel}>Отмена</button>
          <button className="button button--danger" type="button" onClick={onConfirm}>{confirmText}</button>
        </div>
      </div>
    </dialog>
  );
}
