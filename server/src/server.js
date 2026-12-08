import { app } from './app.js';
import { PORT } from './config.js';
import { logger } from './logger.js';

app.listen(PORT, (error) => {
  if (error) throw error;
  logger.info(`API: http://localhost:${PORT}/api, Swagger UI: http://localhost:${PORT}/docs`);
});
