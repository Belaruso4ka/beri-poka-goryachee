import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import AdCard from './AdCard.jsx';

const ad = {
  id: 7,
  title: 'Учебник по физике',
  price: 0,
  status: 'reserved',
  city: 'Брест',
  createdAt: '2026-10-26T06:40:00Z',
  category: { id: 2, name: 'Учебники и книги' },
};

describe('AdCard', () => {
  it('показывает данные объявления и ссылку на его страницу', () => {
    // Link работает только внутри роутера, поэтому карточка рендерится в MemoryRouter (роутер без адресной строки)
    render(
      <MemoryRouter>
        <ul>
          <AdCard ad={ad} />
        </ul>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Учебник по физике' })).toHaveAttribute('href', '/ads/7');
    expect(screen.getByText('Даром')).toBeInTheDocument();
    expect(screen.getByText('Забронировано')).toHaveAttribute('data-status', 'reserved');
    expect(screen.getByText('Учебники и книги · Брест')).toBeInTheDocument();
  });
});
