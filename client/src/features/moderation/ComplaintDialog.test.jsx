import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ComplaintDialog from './ComplaintDialog.jsx';

// Окно открыто сразу (open); onSubmit — подмена родителя: в приложении это запрос POST /moderation/complaints
function renderDialog(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(<ComplaintDialog open adTitle="Санки детские" onSubmit={onSubmit} onClose={vi.fn()} />);
  return onSubmit;
}

const send = () => fireEvent.click(screen.getByRole('button', { name: 'Отправить жалобу' }));

describe('ComplaintDialog', () => {
  it('окно подписано заголовком, у каждой причины и у комментария есть подпись', () => {
    renderDialog();
    expect(screen.getByRole('dialog', { name: 'Пожаловаться на объявление' })).toBeInTheDocument();
    for (const reason of ['Спам или реклама', 'Мошенничество', 'Запрещённый товар', 'Не та категория', 'Другое']) {
      expect(screen.getByRole('radio', { name: reason })).toBeInTheDocument();
    }
    expect(screen.getByLabelText('Комментарий')).toBeInTheDocument();
  });

  it('«Другое» без комментария не отправляется: ошибка связана с полем', () => {
    const onSubmit = renderDialog();
    fireEvent.click(screen.getByRole('radio', { name: 'Другое' }));
    send();

    expect(onSubmit).not.toHaveBeenCalled();
    const comment = screen.getByLabelText('Комментарий (обязательно)');
    expect(comment).toHaveAttribute('aria-invalid', 'true');
    expect(comment).toHaveAccessibleDescription(expect.stringContaining('При причине «Другое» опишите нарушение'));
  });

  it('без выбранной причины не отправляется', () => {
    const onSubmit = renderDialog();
    send();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Выберите причину жалобы.')).toBeInTheDocument();
  });

  it('«Другое» с комментарием — передаёт причину и комментарий родителю', async () => {
    const onSubmit = renderDialog();
    fireEvent.click(screen.getByRole('radio', { name: 'Другое' }));
    fireEvent.change(screen.getByLabelText('Комментарий (обязательно)'), { target: { value: 'Фото взято из интернета' } });
    send();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ reason: 'other', comment: 'Фото взято из интернета' }));
  });

  it('ответ 409 — понятное сообщение сервера внутри окна', async () => {
    const conflict = { status: 409, data: { message: 'Вы уже жаловались на это объявление' } };
    renderDialog(vi.fn().mockRejectedValue(conflict));
    fireEvent.click(screen.getByRole('radio', { name: 'Спам или реклама' }));
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('Вы уже жаловались на это объявление');
    // Кнопка снова доступна: можно закрыть окно или поправить жалобу
    expect(screen.getByRole('button', { name: 'Отправить жалобу' })).toBeEnabled();
  });
});
