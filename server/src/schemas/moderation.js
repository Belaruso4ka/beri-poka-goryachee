import { z } from 'zod';
import { ComplaintReason, ComplaintStatus } from '@prisma/client';
import { pagination } from './common.js';

// Значения перечислений — из схемы Prisma (таблица 2.8)
export const COMPLAINT_REASONS = Object.values(ComplaintReason);
export const COMPLAINT_STATUSES = Object.values(ComplaintStatus);
export const DECISIONS = ['block', 'reject'];

const AD_ID_ERROR = 'adId — целое положительное число';
const REASON_ERROR = `Причина — одно из значений: ${COMPLAINT_REASONS.join(', ')}`;
const STATUS_ERROR = `Состояние жалобы — одно из значений: ${COMPLAINT_STATUSES.join(', ')}`;
const DECISION_ERROR = `Решение — одно из значений: ${DECISIONS.join(', ')}`;
const COMMENT_ERROR = 'Комментарий — строка не длиннее 500 символов';
const BLOCK_REASON_ERROR = 'Причина блокировки — от 5 до 500 символов';

// Комментарий необязателен: пробелы по краям обрезаются, пустая строка и null — «комментария нет»
const comment = z.string({ error: COMMENT_ERROR })
  .trim()
  .max(500, COMMENT_ERROR)
  .transform((value) => value || null)
  .nullable()
  .optional();

const hasText = (value, min) => (value?.length ?? 0) >= min;

// POST /moderation/complaints. При причине other комментарий обязателен: иначе непонятно, что не так
export const complaintCreateSchema = z.object({
  adId: z.int({ error: AD_ID_ERROR }).positive(AD_ID_ERROR),
  reason: z.enum(COMPLAINT_REASONS, { error: REASON_ERROR }),
  comment,
}).strict().refine(
  ({ reason, comment: text }) => reason !== 'other' || hasText(text, 5),
  { path: ['comment'], message: 'При причине other опишите нарушение в комментарии (от 5 символов)' },
);

// GET /moderation/complaints: по умолчанию — очередь открытых
export const complaintsQuerySchema = z.object({
  status: z.enum(COMPLAINT_STATUSES, { error: STATUS_ERROR }).default('open'),
  ...pagination,
});

// PATCH /moderation/complaints/:id. При block комментарий обязателен: он становится причиной блокировки
export const complaintDecisionSchema = z.object({
  decision: z.enum(DECISIONS, { error: DECISION_ERROR }),
  comment,
}).strict().refine(
  ({ decision, comment: text }) => decision !== 'block' || hasText(text, 5),
  { path: ['comment'], message: 'При блокировке укажите причину в комментарии (от 5 до 500 символов)' },
);

// PATCH /moderation/ads/:id: заблокировать с причиной или разблокировать.
// Два варианта тела различаются значением moderationStatus (discriminated union)
export const moderationAdPatchSchema = z.discriminatedUnion('moderationStatus', [
  z.object({
    moderationStatus: z.literal('blocked'),
    reason: z.string({ error: BLOCK_REASON_ERROR }).trim().min(5, BLOCK_REASON_ERROR).max(500, BLOCK_REASON_ERROR),
  }).strict(),
  z.object({ moderationStatus: z.literal('published') }).strict(),
], { error: 'moderationStatus — blocked (вместе с причиной reason) или published' });
