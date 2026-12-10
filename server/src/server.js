import { app } from './app.js';
import { PORT } from './config.js';
import { logger } from './logger.js';
import { startUploadsCleanup } from './services/uploads.js';

app.listen(PORT, (error) => {
  if (error) throw error;
  logger.info(`API: http://localhost:${PORT}/api, Swagger UI: http://localhost:${PORT}/docs`);
  // Сейчас и затем раз в час — удаление фотографий, которые за сутки не прикрепили к объявлению (подраздел 2.4.1).
  // Таймер запускается здесь, а не в app.js: тесты импортируют app и обходятся без таймера
  startUploadsCleanup();
});
