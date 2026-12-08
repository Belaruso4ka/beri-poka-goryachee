import { prisma } from '../db.js';

// Проверка работоспособности для Docker и Kubernetes (проба readiness на этапе 7):
// сервер отвечает, и база данных выполняет простейший запрос
export async function checkHealth() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error };
  }
}
