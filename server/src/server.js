import { app } from './app.js';
import { PORT } from './config.js';

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`API:        http://localhost:${PORT}/api/ads`);
  console.log(`Swagger UI: http://localhost:${PORT}/docs`);
});
