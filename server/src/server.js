import { app } from './app.js';
import { PORT } from './config.js';
import { prisma } from './db.js';
import { logger } from './logger.js';
import { startUploadsCleanup } from './services/uploads.js';

const server = app.listen(PORT, (error) => {
  if (error) throw error;
  logger.info(`API: http://localhost:${PORT}/api, Swagger UI: http://localhost:${PORT}/docs`);
  // Сейчас и затем раз в час — удаление фотографий, которые за сутки не прикрепили к объявлению (подраздел 2.4.1).
  // Таймер запускается здесь, а не в app.js: тесты импортируют app и обходятся без таймера
  startUploadsCleanup();
});

// Остановка по сигналу. Docker и Kubernetes останавливают контейнер сигналом SIGTERM, Ctrl+C в терминале — SIGINT.
// В контейнере Node.js — процесс с PID 1, а ему ядро не применяет действие сигнала по умолчанию: без обработчика
// SIGTERM игнорируется, и контейнер ждёт принудительной остановки (10 с в Docker, 30 с в Kubernetes).
// Сервер перестаёт принимать соединения, дожидается текущих запросов и закрывает базу
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    logger.info(`${signal}: сервер останавливается`);
    server.close(() => {
      prisma.$disconnect().finally(() => process.exit(0));
    });
    // Если какой-то запрос завис, через 10 с выход всё равно произойдёт
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
