import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import AdCard from './AdCard.jsx';

const ad = {
  id: 7,
  title: 'Учебник по физике',
  price: 0,
  status: 'reserved',
  moderationStatus: 'published',
  city: 'Брест',
  createdAt: '2026-10-26T06:40:00Z',
  category: { id: 2, name: 'Учебники и книги' },
  coverUrl: '/uploads/seed-7-0.svg',
};

// Link работает только внутри роутера, поэтому карточка рендерится в MemoryRouter (роутер без адресной строки)
function renderCard(props) {
  return render(
    <MemoryRouter initialEntries={['/?q=учебник']}>
      <ul>
        <AdCard ad={ad} {...props} />
      </ul>
    </MemoryRouter>,
  );
}

describe('AdCard', () => {
  it('показывает данные объявления и ссылку на его страницу', () => {
    renderCard();
    expect(screen.getByRole('link', { name: 'Учебник по физике' })).toHaveAttribute('href', '/ads/7');
    expect(screen.getByText('Даром')).toBeInTheDocument();
    expect(screen.getByText('Забронировано')).toHaveAttribute('data-status', 'reserved');
    expect(screen.getByText('Учебники и книги · Брест')).toBeInTheDocument();
  });

  it('обложка — с адреса API и с пустым alt: название уже есть в заголовке', () => {
    const { container } = renderCard();
    const cover = container.querySelector('.ad__image');
    expect(cover).toHaveAttribute('src', 'http://localhost:3000/uploads/seed-7-0.svg');
    expect(cover).toHaveAttribute('alt', '');
    // Декоративное изображение не попадает в дерево доступности как картинка
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('без фото — заглушка, заблокированное — плашка «Заблокировано»', () => {
    renderCard({ ad: { ...ad, coverUrl: null, moderationStatus: 'blocked' } });
    expect(screen.getByText('Нет фото')).toBeInTheDocument();
    expect(screen.getByText('Заблокировано')).toHaveAttribute('data-status', 'blocked');
  });
});
