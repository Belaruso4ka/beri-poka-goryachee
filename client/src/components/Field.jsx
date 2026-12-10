import { cloneElement, isValidElement } from 'react';

// Поле формы: подпись, сам элемент ввода (children), подсказка и текст ошибки — одинаково во всех формах.
// Подсказка и ошибка связаны с полем через aria-describedby: экранный диктор прочитает их вместе с подписью
export default function Field({ id, label, hint, error, className = '', children }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children) ? cloneElement(children, { 'aria-describedby': describedBy }) : children;

  return (
    <div className={`field ${className}`}>
      <label className="field__label" htmlFor={id}>{label}</label>
      {control}
      {hint && <p className="field__hint" id={hintId}>{hint}</p>}
      {error && <p className="field__error" id={errorId}>{error}</p>}
    </div>
  );
}
