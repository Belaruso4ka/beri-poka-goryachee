import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CatalogFilters from './CatalogFilters.jsx';
import { CATALOG_FIELDS, readFilters } from './catalogParams.js';

const categories = [{ id: 1, name: 'Электроника' }, { id: 3, name: 'Велосипеды и самокаты' }];
const cities = ['Брест', 'Пинск'];

function renderFilters(query = '') {
  const onChange = vi.fn();
  const filters = readFilters(new URLSearchParams(query), CATALOG_FIELDS);
  render(<CatalogFilters filters={filters} categories={categories} cities={cities} onChange={onChange} onReset={vi.fn()} />);
  return onChange;
}

describe('CatalogFilters', () => {
  it('у каждого поля есть подпись', () => {
    renderFilters();
    for (const label of ['Поиск', 'Категория', 'Город', 'от', 'до', 'Только даром', 'Состояние', 'Сортировка']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it('поиск и цены применяются по кнопке «Найти»', () => {
    const onChange = renderFilters();
    fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: '  велосипед ' } });
    fireEvent.change(screen.getByLabelText('от'), { target: { value: '010' } });
    fireEvent.change(screen.getByLabelText('до'), { target: { value: '500' } });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Найти' }));
    expect(onChange).toHaveBeenCalledWith({ q: 'велосипед', priceMin: '10', priceMax: '500' });
  });

  it('перевёрнутый диапазон цен показывает ошибку у поля и не применяется', () => {
    const onChange = renderFilters();
    fireEvent.change(screen.getByLabelText('от'), { target: { value: '300' } });
    fireEvent.change(screen.getByLabelText('до'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Найти' }));

    expect(onChange).not.toHaveBeenCalled();
    const priceMin = screen.getByLabelText('от');
    expect(priceMin).toHaveAttribute('aria-invalid', 'true');
    // Текст ошибки связан с полем через aria-describedby — его прочитает экранный диктор
    expect(priceMin).toHaveAccessibleDescription('Цена «от» больше цены «до».');
  });

  it('«Только даром» сразу задаёт priceMax = 0 и блокирует поля цены', () => {
    const onChange = renderFilters();
    fireEvent.click(screen.getByLabelText('Только даром'));
    expect(onChange).toHaveBeenCalledWith({ priceMin: '', priceMax: '0' });
  });

  it('значения из адреса показаны в полях, при «только даром» цены недоступны', () => {
    renderFilters('q=стол&city=Пинск&priceMax=0&sort=price_desc');
    expect(screen.getByLabelText('Поиск')).toHaveValue('стол');
    expect(screen.getByLabelText('Город')).toHaveValue('Пинск');
    expect(screen.getByLabelText('Только даром')).toBeChecked();
    expect(screen.getByLabelText('до')).toBeDisabled();
    expect(screen.getByLabelText('Сортировка')).toHaveValue('price_desc');
  });

  it('списки применяются сразу при выборе', () => {
    const onChange = renderFilters();
    fireEvent.change(screen.getByLabelText('Категория'), { target: { value: '3' } });
    expect(onChange).toHaveBeenCalledWith({ categoryId: '3' });
  });
});
