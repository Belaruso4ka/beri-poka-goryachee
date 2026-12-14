import { describe, it, expect } from 'vitest';
import {
  checkMessageText, flattenPages, formatChatTime, formatMessageTime, isReadByCompanion, messagePreview,
  newestCompanionMessageId, totalUnread,
} from './chatFormat.js';

// Даты задаются в местном времени (new Date(год, месяц, …)): тогда ожидаемые «15:32» верны в любом часовом поясе
const NOW = new Date(2026, 11, 12, 18, 0);
const at = (...parts) => new Date(...parts).toISOString();

describe('totalUnread: число у пункта «Сообщения» в шапке', () => {
  it('складывает непрочитанные всех диалогов', () => {
    expect(totalUnread([{ unreadCount: 1 }, { unreadCount: 0 }, { unreadCount: 3 }])).toBe(4);
  });

  it('диалогов нет или список ещё не загружен — ноль', () => {
    expect(totalUnread([])).toBe(0);
    expect(totalUnread(undefined)).toBe(0);
  });
});

describe('messagePreview', () => {
  it('своё сообщение — с «Вы: », чужое — как есть', () => {
    expect(messagePreview({ text: 'Можно завтра?', senderId: 2 }, 1)).toBe('Можно завтра?');
    expect(messagePreview({ text: 'Да', senderId: 1 }, 1)).toBe('Вы: Да');
  });

  it('переводы строк — пробелами, длинный текст обрезается с многоточием', () => {
    expect(messagePreview({ text: 'Рама\n18 дюймов', senderId: 2 }, 1)).toBe('Рама 18 дюймов');
    const preview = messagePreview({ text: 'а'.repeat(200), senderId: 2 }, 1, 80);
    expect(preview).toHaveLength(80);
    expect(preview.endsWith('…')).toBe(true);
  });

  it('диалог без сообщений', () => {
    expect(messagePreview(null, 1)).toBe('Сообщений пока нет');
  });
});

describe('formatChatTime: время в списке диалогов', () => {
  it('сегодня — часы и минуты, вчера — «вчера»', () => {
    expect(formatChatTime(at(2026, 11, 12, 15, 32), NOW)).toBe('15:32');
    expect(formatChatTime(at(2026, 11, 11, 23, 59), NOW)).toBe('вчера');
  });

  it('в этом году — день и месяц, раньше — полная дата', () => {
    expect(formatChatTime(at(2026, 11, 6, 16, 5), NOW)).toBe('6 дек.');
    expect(formatChatTime(at(2025, 11, 6, 16, 5), NOW)).toBe('06.12.2025');
  });

  it('1 января «вчера» — это 31 декабря прошлого года', () => {
    expect(formatChatTime(at(2026, 11, 31, 22, 0), new Date(2027, 0, 1, 9, 0))).toBe('вчера');
  });
});

describe('formatMessageTime: время у сообщения', () => {
  it('сегодня — только время, иначе — дата и время', () => {
    expect(formatMessageTime(at(2026, 11, 12, 9, 5), NOW)).toBe('09:05');
    expect(formatMessageTime(at(2026, 11, 6, 16, 5), NOW)).toBe('6 дек. 16:05');
    expect(formatMessageTime(at(2025, 0, 2, 7, 0), NOW)).toBe('02.01.2025 07:00');
  });
});

describe('flattenPages: порции infinite query → лента', () => {
  it('сначала более ранние порции, внутри порции порядок сохраняется', () => {
    const pages = [
      { items: [{ id: 51 }, { id: 52 }] }, // самая новая порция
      { items: [{ id: 1 }, { id: 2 }] }, // загружена кнопкой «Показать ранние»
    ];
    expect(flattenPages(pages).map((message) => message.id)).toEqual([1, 2, 51, 52]);
  });

  it('не меняет исходный массив и выдерживает отсутствие данных', () => {
    const pages = [{ items: [{ id: 2 }] }, { items: [{ id: 1 }] }];
    flattenPages(pages);
    expect(pages[0].items[0].id).toBe(2);
    expect(flattenPages(undefined)).toEqual([]);
  });
});

describe('isReadByCompanion: отметка «прочитано» у своих сообщений', () => {
  const message = { createdAt: '2026-12-06T15:32:00.000Z' };

  it('собеседник открыл диалог после сообщения или в тот же момент — прочитано', () => {
    expect(isReadByCompanion(message, '2026-12-06T16:05:00.000Z')).toBe(true);
    expect(isReadByCompanion(message, '2026-12-06T15:32:00.000Z')).toBe(true);
  });

  it('открыл раньше или ещё не открывал — не прочитано', () => {
    expect(isReadByCompanion(message, '2026-12-06T15:10:00.000Z')).toBe(false);
    expect(isReadByCompanion(message, null)).toBe(false);
  });
});

describe('newestCompanionMessageId: когда вызывать /read', () => {
  it('id последнего сообщения собеседника, свои сообщения после него не мешают', () => {
    const messages = [{ id: 1, senderId: 2 }, { id: 2, senderId: 1 }, { id: 4, senderId: 2 }, { id: 5, senderId: 1 }];
    expect(newestCompanionMessageId(messages, 1)).toBe(4);
  });

  it('сообщений собеседника нет — null', () => {
    expect(newestCompanionMessageId([{ id: 1, senderId: 1 }], 1)).toBeNull();
    expect(newestCompanionMessageId([], 1)).toBeNull();
  });
});

describe('checkMessageText', () => {
  it('пустое и из одних пробелов — ошибка, 1–1000 символов — можно', () => {
    expect(checkMessageText('   ')).not.toBe('');
    expect(checkMessageText(' Привет ')).toBe('');
    expect(checkMessageText('я'.repeat(1000))).toBe('');
    expect(checkMessageText('я'.repeat(1001))).toMatch(/1000/);
  });
});
