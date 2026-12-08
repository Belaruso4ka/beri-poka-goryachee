import { STATUS_LABELS } from './adFormat.js';

// Поиск и фильтры списка. Значения приходят из адреса страницы, изменения уходят родителю через onChange
export default function AdFilters({ filters, categories, onChange, onRefresh }) {
  // Поле поиска не управляется React: строка применяется по Enter или кнопке «Найти», а не на каждую букву
  function handleSearch(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('q').trim();
    onChange({ q: query });
  }

  return (
    <form className="filters" role="search" aria-label="Поиск объявлений" onSubmit={handleSearch}>
      <div className="field">
        <label className="field__label" htmlFor="q">Поиск</label>
        {/* key: когда q в адресе меняется («Назад», «Сбросить фильтры»), поле пересоздаётся с новым значением */}
        <input className="field__control" type="search" id="q" name="q" key={filters.q}
          defaultValue={filters.q} placeholder="Например, велосипед" autoComplete="off" />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="category-filter">Категория</label>
        <select className="field__control" id="category-filter" value={filters.categoryId}
          onChange={(event) => onChange({ categoryId: event.target.value })}>
          <option value="">Все категории</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="status-filter">Статус</label>
        <select className="field__control" id="status-filter" value={filters.status}
          onChange={(event) => onChange({ status: event.target.value })}>
          <option value="">Любой</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>
      <div className="filters__actions">
        <button className="button" type="submit">Найти</button>
        <button className="button button--ghost" type="button" onClick={onRefresh}>Обновить</button>
      </div>
    </form>
  );
}
