import { useEffect, useRef } from 'react';

/**
 * Модальное окно на элементе <dialog>. Открыто ли оно, решает родитель (open); эффект приводит к этому
 * настоящий <dialog>: showModal() или close(). Возвращает ref для <dialog ref={…}>.
 * Что даёт браузер сам: страница под окном недоступна мыши и клавиатуре, Tab ходит только внутри окна,
 * фокус при открытии — на первом поле окна, Esc закрывает окно, после закрытия фокус возвращается на кнопку,
 * которая окно открыла
 */
export function useModalDialog(open) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return dialogRef;
}
