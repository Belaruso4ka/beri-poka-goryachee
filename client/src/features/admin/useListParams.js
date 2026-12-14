import { useSearchParams } from 'react-router';
import { readFilters, readPage, toApiParams, toSearchParams } from '../ads/catalogParams.js';

/**
 * Фильтры и страница вкладки админ-раздела — в адресе страницы, как в каталоге: переживают F5 и «Назад».
 * fields — правила чтения параметров (adminForms.js). Возвращает фильтры, номер страницы, готовые параметры
 * запроса к API и функции смены фильтров и страницы
 */
export function useListParams(fields) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams, fields);
  const page = readPage(searchParams.get('page'));

  return {
    filters,
    page,
    apiParams: toApiParams(filters, page),
    // Новый фильтр — с первой страницы: toSearchParams номер страницы не переносит
    changeFilters: (changes) => setSearchParams(toSearchParams({ ...filters, ...changes })),
    resetFilters: () => setSearchParams({}),
    goToPage: (nextPage) => {
      setSearchParams({ ...toSearchParams(filters), page: String(nextPage) });
      document.getElementById('main')?.scrollIntoView();
    },
  };
}
