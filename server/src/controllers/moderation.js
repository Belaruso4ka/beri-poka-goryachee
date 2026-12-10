import * as moderationService from '../services/moderation.js';
import * as adsService from '../services/ads.js';
import {
  complaintCreateSchema, complaintDecisionSchema, complaintsQuerySchema, moderationAdPatchSchema,
} from '../schemas/moderation.js';
import { allAdsQuerySchema } from '../schemas/ads.js';
import { parseBody, parseQuery } from '../schemas/validate.js';
import { readId } from '../schemas/common.js';
import { logEvent } from '../logger.js';

const readComplaintId = (req) => readId(req, (id) => `Жалоба с id ${id} не найдена`);
const readAdId = (req) => readId(req, (id) => `Объявление с id ${id} не найдено`);

// POST /moderation/complaints — любой вошедший пользователь; остальное — только администратор (requireRole)

export async function createComplaint(req, res) {
  const data = parseBody(complaintCreateSchema, req.body);
  const complaint = await moderationService.createComplaint(req.user.id, data);
  logEvent(req, 'complaint.create', { complaintId: complaint.id, adId: data.adId, authorId: req.user.id });
  res.status(201).json(complaint);
}

export async function listComplaints(req, res) {
  const query = parseQuery(complaintsQuerySchema, req.query);
  res.json(await moderationService.listComplaints(query));
}

// Решение по жалобе. При блокировке в журнал пишутся два события: решение по жалобе и блокировка объявления
export async function decideComplaint(req, res) {
  const id = readComplaintId(req);
  const decision = parseBody(complaintDecisionSchema, req.body);
  const adminId = req.user.id;
  const { complaint, closedComplaints } = await moderationService.decideComplaint(id, adminId, decision);

  const adId = complaint.ad.id;
  if (decision.decision === 'block') {
    logEvent(req, 'complaint.resolve', { complaintId: id, adId, adminId });
    logEvent(req, 'ad.block', { adId, adminId, reason: decision.comment, closedComplaints });
  } else {
    logEvent(req, 'complaint.reject', { complaintId: id, adId, adminId });
  }
  res.json(complaint);
}

export async function listAds(req, res) {
  const query = parseQuery(allAdsQuerySchema, req.query);
  res.json(await adsService.listAllAds(query));
}

export async function moderateAd(req, res) {
  const adId = readAdId(req);
  const change = parseBody(moderationAdPatchSchema, req.body);
  const adminId = req.user.id;
  const { ad, closedComplaints } = await moderationService.setAdModeration(adId, adminId, change);

  if (change.moderationStatus === 'blocked') {
    logEvent(req, 'ad.block', { adId, adminId, reason: change.reason, closedComplaints });
  } else {
    logEvent(req, 'ad.unblock', { adId, adminId });
  }
  res.json(ad);
}
