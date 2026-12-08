import * as adsService from '../services/ads.js';
import { adCreateSchema, adPatchSchema, adListQuerySchema } from '../schemas/ads.js';
import { parseBody, parseQuery } from '../schemas/validate.js';
import { NotFoundError } from '../errors.js';

// id в адресе — строка. Объявления есть только с целым положительным id: '36' → 36, а 'abc' или '1.5' — сразу 404
function readAdId(req) {
  const { id } = req.params;
  if (!/^[1-9]\d*$/.test(id)) throw new NotFoundError(`Объявление с id ${id} не найдено`);
  return Number(id);
}

// req.user заполнил middleware requireAuth: все операции идут только над объявлениями этого пользователя

export async function list(req, res) {
  const query = parseQuery(adListQuerySchema, req.query);
  res.json(await adsService.listAds(req.user.id, query));
}

export async function getOne(req, res) {
  res.json(await adsService.getAd(readAdId(req), req.user.id));
}

export async function create(req, res) {
  const data = parseBody(adCreateSchema, req.body);
  const ad = await adsService.createAd(req.user.id, data);
  res.status(201).location(`/api/ads/${ad.id}`).json(ad);
}

export async function replace(req, res) {
  const id = readAdId(req);
  const data = parseBody(adCreateSchema, req.body);
  res.json(await adsService.replaceAd(id, req.user.id, data));
}

export async function update(req, res) {
  const id = readAdId(req);
  const changes = parseBody(adPatchSchema, req.body);
  res.json(await adsService.updateAd(id, req.user.id, changes));
}

export async function remove(req, res) {
  await adsService.deleteAd(readAdId(req), req.user.id);
  res.status(204).end();
}
