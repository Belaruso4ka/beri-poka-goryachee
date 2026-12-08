// Поле формы: подпись, сам элемент ввода (children), подсказка и текст ошибки — одинаково во всех формах
export default function Field({ id, label, hint, error, className = '', children }) {
  return (
    <div className={`field ${className}`}>
      <label className="field__label" htmlFor={id}>{label}</label>
      {children}
      {hint && <p className="field__hint">{hint}</p>}
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
