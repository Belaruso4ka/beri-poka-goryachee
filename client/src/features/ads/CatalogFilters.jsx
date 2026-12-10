import { useState } from 'react';
import Field from '../../components/Field.jsx';
import { STATUS_LABELS } from './adFormat.js';
import { SORT_LABELS, isFreeOnly, validatePriceRange } from './catalogParams.js';

/**
 * Поиск, фильтры и сортировка каталога. Значения приходят из адреса страницы (filters), изменения уходят
 * родителю через onChange({ поле: значение }). Списки (категория, город, состояние, сортировка) и «только даром»
 * применяются сразу; текст поиска и цены — по Enter или кнопке «Найти», а не на каждую букву
 */
export default function CatalogFilters({ filters, categories, cities, onChange, onReset }) {
  const [priceErrors, setPriceErrors] = useState({});
  const freeOnly = isFreeOnly(filters);

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const q = form.get('q').trim();
    // Заблокированные поля (при «только даром») в FormData не попадают — цены тогда не трогаем
    if (freeOnly) {
      onChange({ q });
      return;
    }
    const prices = { priceMin: form.get('priceMin'), priceMax: form.get('priceMax') };
    const errors = validatePriceRange(prices);
    setPriceErrors(errors);
    if (Object.keys(errors).length > 0) return;
    // '007' → '7': в адрес попадает число без лишних нулей
    const normalize = (value) => (value.trim() === '' ? '' : String(Number(value)));
    onChange({ q, priceMin: normalize(prices.priceMin), priceMax: normalize(prices.priceMax) });
  }

  function handleFreeChange(event) {
    setPriceErrors({});
    onChange(event.target.checked ? { priceMin: '', priceMax: '0' } : { priceMax: '' });
  }

  function handleReset() {
    setPriceErrors({});
    onReset();
  }

  const select = (name) => (event) => onChange({ [name]: event.target.value });

  return (
    <form className="filters filters--catalog" role="search" aria-label="Поиск объявлений" noValidate onSubmit={handleSubmit}>
      {/* key: когда значение в адресе меняется («Назад», «Сбросить»), неуправляемое поле пересоздаётся с ним */}
      <Field id="q" label="Поиск" className="filters__search">
        <input className="field__control" type="search" id="q" name="q" key={`q-${filters.q}`}
          defaultValue={filters.q} placeholder="Например, велосипед" autoComplete="off" />
      </Field>
      <Field id="category-filter" label="Категория">
        <select className="field__control" id="category-filter" value={filters.categoryId} onChange={select('categoryId')}>
          <option value="">Все категории</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </Field>
      <Field id="city-filter" label="Город">
        <select className="field__control" id="city-filter" value={filters.city} onChange={select('city')}>
          <option value="">Все города</option>
          {/* Город из адреса, которого нет в списке (объявления там закончились), всё равно показываем выбранным */}
          {filters.city && !cities.includes(filters.city) && <option value={filters.city}>{filters.city}</option>}
          {cities.map((city) => <option key={city} value={city}>{city}</option>)}
        </select>
      </Field>

      <fieldset className="filters__price">
        <legend className="field__label">Цена, BYN</legend>
        <div className="filters__price-fields">
          <Field id="price-min" label="от" error={priceErrors.priceMin} className="field--inline">
            <input className="field__control" type="number" id="price-min" name="priceMin" min="0" step="1"
              inputMode="numeric" key={`min-${filters.priceMin}`} defaultValue={filters.priceMin}
              disabled={freeOnly} aria-invalid={Boolean(priceErrors.priceMin)} />
          </Field>
          <Field id="price-max" label="до" error={priceErrors.priceMax} className="field--inline">
            <input className="field__control" type="number" id="price-max" name="priceMax" min="0" step="1"
              inputMode="numeric" key={`max-${filters.priceMax}`} defaultValue={filters.priceMax}
              disabled={freeOnly} aria-invalid={Boolean(priceErrors.priceMax)} />
          </Field>
        </div>
        <div className="checkbox">
          <input className="checkbox__input" type="checkbox" id="free-only" checked={freeOnly} onChange={handleFreeChange} />
          <label className="checkbox__label" htmlFor="free-only">Только даром</label>
        </div>
      </fieldset>

      <Field id="status-filter" label="Состояние">
        <select className="field__control" id="status-filter" value={filters.status} onChange={select('status')}>
          <option value="">Активные и забронированные</option>
          <option value="active">{STATUS_LABELS.active}</option>
          <option value="reserved">{STATUS_LABELS.reserved}</option>
        </select>
      </Field>
      <Field id="sort" label="Сортировка">
        <select className="field__control" id="sort" value={filters.sort || 'new'} onChange={select('sort')}>
          {Object.entries(SORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>

      <div className="filters__actions">
        <button className="button" type="submit">Найти</button>
        <button className="button button--ghost" type="button" onClick={handleReset}>Сбросить</button>
      </div>
    </form>
  );
}
