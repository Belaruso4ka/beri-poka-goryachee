import { checkHealth } from '../services/health.js';

// 200 — сервер и БД работают, 503 — база недоступна (подробности только в журнал)
export async function health(req, res) {
  const { ok, error } = await checkHealth();
  if (ok) {
    res.json({ status: 'ok', db: 'ok', uptime: Math.round(process.uptime()) });
    return;
  }
  req.log.error({ err: error }, 'База данных недоступна');
  res.status(503).json({ status: 'error', db: 'unavailable' });
}
