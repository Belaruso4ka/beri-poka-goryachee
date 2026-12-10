import Field from '../../components/Field.jsx';
import { MODERATION_LABELS, STATUS_LABELS } from './adFormat.js';

// Фильтры «Моих объявлений»: поиск, категория, состояние (в том числе «Продано») и модерация.
// Как и в каталоге, значения — из адреса страницы, списки применяются сразу, поиск — по Enter или «Найти»
export default function MyAdsFilters({ filters, categories, onChange, onReset }) {
  function handleSearch(event) {
    event.preventDefault();
    onChange({ q: new FormData(event.currentTarget).get('q').trim() });
  }

  const select = (name) => (event) => onChange({ [name]: event.target.value });

  return (
    <form className="filters filters--my" role="search" aria-label="Поиск по моим объявлениям" onSubmit={handleSearch}>
      <Field id="my-q" label="Поиск" className="filters__search">
        <input className="field__control" type="search" id="my-q" name="q" key={`q-${filters.q}`}
          defaultValue={filters.q} placeholder="Заголовок, описание, город" autoComplete="off" />
      </Field>
      <Field id="my-category" label="Категория">
        <select className="field__control" id="my-category" value={filters.categoryId} onChange={select('categoryId')}>
          <option value="">Все категории</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </Field>
      <Field id="my-status" label="Состояние">
        <select className="field__control" id="my-status" value={filters.status} onChange={select('status')}>
          <option value="">Любое</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      <Field id="my-moderation" label="Модерация">
        <select className="field__control" id="my-moderation" value={filters.moderationStatus}
          onChange={select('moderationStatus')}>
          <option value="">Любая</option>
          {Object.entries(MODERATION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      <div className="filters__actions">
        <button className="button" type="submit">Найти</button>
        <button className="button button--ghost" type="button" onClick={onReset}>Сбросить</button>
      </div>
    </form>
  );
}
