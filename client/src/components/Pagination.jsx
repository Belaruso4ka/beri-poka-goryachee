export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;

  return (
    <nav className="pagination" aria-label="Страницы списка">
      <button className="button button--ghost" type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Назад
      </button>
      <p className="pagination__info">Страница {page} из {totalPages}</p>
      <button className="button button--ghost" type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Вперёд →
      </button>
    </nav>
  );
}
