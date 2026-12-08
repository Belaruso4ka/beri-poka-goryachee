// Блок для состояний empty, error и «не найдено»; children — кнопки действий («Повторить», «К списку»)
export default function Message({ title, text, isError = false, children }) {
  return (
    <div className={isError ? 'message message--error' : 'message'} role={isError ? 'alert' : undefined}>
      <h2 className="message__title">{title}</h2>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
