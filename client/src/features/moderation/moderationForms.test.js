import { describe, it, expect } from 'vitest';
import {
  checkBlockReason, toAdModerationBody, toComplaintBody, toDecisionBody, validateComplaint,
} from './moderationForms.js';

describe('validateComplaint: окно жалобы', () => {
  it('без причины — ошибка у причины', () => {
    expect(validateComplaint({ reason: '', comment: '' })).toEqual({ reason: expect.any(String) });
  });

  it('обычная причина — комментарий необязателен', () => {
    expect(validateComplaint({ reason: 'spam', comment: '' })).toEqual({});
  });

  it('«Другое» без комментария или с коротким — ошибка у комментария (пробелы не считаются)', () => {
    expect(validateComplaint({ reason: 'other', comment: '' })).toEqual({ comment: expect.stringMatching(/Другое/) });
    expect(validateComplaint({ reason: 'other', comment: '  abcd  ' })).toHaveProperty('comment');
    expect(validateComplaint({ reason: 'other', comment: 'Фото из интернета' })).toEqual({});
  });

  it('комментарий длиннее 500 символов — ошибка при любой причине', () => {
    expect(validateComplaint({ reason: 'fraud', comment: 'а'.repeat(501) })).toHaveProperty('comment');
  });
});

describe('toComplaintBody', () => {
  it('id объявления — числом, комментарий без пробелов по краям', () => {
    expect(toComplaintBody('37', { reason: 'other', comment: ' Фото из интернета ' }))
      .toEqual({ adId: 37, reason: 'other', comment: 'Фото из интернета' });
  });

  it('пустой комментарий не отправляется', () => {
    expect(toComplaintBody(37, { reason: 'spam', comment: '   ' })).toEqual({ adId: 37, reason: 'spam' });
  });
});

describe('toDecisionBody: решение по жалобе', () => {
  it('block — с комментарием (он станет причиной блокировки)', () => {
    expect(toDecisionBody('block', '  Предоплата на карту  ')).toEqual({ decision: 'block', comment: 'Предоплата на карту' });
  });

  it('reject — без комментария', () => {
    expect(toDecisionBody('reject')).toEqual({ decision: 'reject' });
  });
});

describe('toAdModerationBody: прямая модерация объявления', () => {
  it('блокировка — с причиной, разблокировка — без', () => {
    expect(toAdModerationBody(true, ' Мошенничество ')).toEqual({ moderationStatus: 'blocked', reason: 'Мошенничество' });
    expect(toAdModerationBody(false)).toEqual({ moderationStatus: 'published' });
  });
});

describe('checkBlockReason', () => {
  it('от 5 до 500 символов после обрезки пробелов', () => {
    expect(checkBlockReason('  спам ')).not.toBe('');
    expect(checkBlockReason('Спам и реклама')).toBe('');
    expect(checkBlockReason('я'.repeat(501))).not.toBe('');
  });
});
