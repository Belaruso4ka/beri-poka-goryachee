import * as adsService from '../services/ads.js';
import { adCreateSchema, adPatchSchema, catalogQuerySchema, myAdsQuerySchema } from '../schemas/ads.js';
import { parseBody, parseQuery } from '../schemas/validate.js';
import { readId } from '../schemas/common.js';
import { logEvent } from '../logger.js';

const readAdId = (req) => readId(req, (id) => `Объявление с id ${id} не найдено`);

// req.user — { id, role } вошедшего пользователя или undefined у гостя (открытые маршруты, optionalAuth)

export async function listCatalog(req, res) {
  const query = parseQuery(catalogQuerySchema, req.query);
  res.json(await adsService.listCatalog(query));
}

export async function listMine(req, res) {
  const query = parseQuery(myAdsQuerySchema, req.query);
  res.json(await adsService.listOwnAds(req.user.id, query));
}

export async function listCities(req, res) {
  res.json(await adsService.listCatalogCities());
}

export async function getOne(req, res) {
  res.json(await adsService.getAd(readAdId(req), req.user));
}

// Похожие объявления: короткий список (до 4) — массив, без пагинации
export async function listSimilar(req, res) {
  res.json(await adsService.listSimilarAds(readAdId(req), req.user));
}

export async function create(req, res) {
  const data = parseBody(adCreateSchema, req.body);
  const ad = await adsService.createAd(req.user.id, data);
  logEvent(req, 'ad.create', { adId: ad.id, userId: req.user.id });
  res.status(201).location(`/api/ads/${ad.id}`).json(ad);
}

export async function replace(req, res) {
  const id = readAdId(req);
  const data = parseBody(adCreateSchema, req.body);
  const ad = await adsService.replaceAd(id, req.user, data);
  logEvent(req, 'ad.update', { adId: id, userId: req.user.id });
  res.json(ad);
}

export async function update(req, res) {
  const id = readAdId(req);
  const changes = parseBody(adPatchSchema, req.body);
  const ad = await adsService.updateAd(id, req.user, changes);
  logEvent(req, 'ad.update', { adId: id, userId: req.user.id });
  res.json(ad);
}

export async function remove(req, res) {
  const id = readAdId(req);
  const { ownerId } = await adsService.deleteAd(id, req.user);
  logEvent(req, 'ad.delete', { adId: id, userId: req.user.id, ownerId });
  res.status(204).end();
}
