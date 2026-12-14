// Выгрузка спецификации OpenAPI в файл server/openapi.yaml — для архива курсовой (документация API без запуска
// сервера: Swagger Editor, Postman, IDE). Источник один — src/docs/swagger.js и комментарии @openapi маршрутов,
// тот же, что у Swagger UI (/docs) и /openapi.json. Запуск из папки src: npm run openapi
// Файл не правится вручную. Тест tests/openapi.test.js сравнивает его с кодом: изменили API и не выгрузили
// файл заново — падают npm test и CI
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stringify } from 'yaml';

const SERVER_DIR = fileURLToPath(new URL('..', import.meta.url));
export const OPENAPI_FILE = fileURLToPath(new URL('../openapi.yaml', import.meta.url));

const HEADER = [
  '# Спецификация OpenAPI 3 для REST API «Бери, пока горячее» (курсовая работа, вариант 08).',
  '# Создана командой npm run openapi из server/src/docs/swagger.js и комментариев @openapi в server/src/routes.',
  '# Вручную не править: после изменения API выгрузить заново. Тест server/tests/openapi.test.js сверяет файл с кодом.',
  '# Интерактивная документация — Swagger UI: http://localhost:3000/docs',
  '',
].join('\n');

/**
 * Текст openapi.yaml по текущему коду.
 * swagger-jsdoc ищет маршруты по пути ./src/routes относительно текущей папки, поэтому вызывать из папки server
 * (npm-скрипты и Jest запускаются именно оттуда)
 * @returns {Promise<string>}
 */
export async function renderOpenapiYaml() {
  const { openapiSpec } = await import('../src/docs/swagger.js');
  if (Object.keys(openapiSpec.paths ?? {}).length === 0) {
    throw new Error('В спецификации нет маршрутов: запускайте из папки server (npm run openapi из папки src)');
  }
  // Пути — по алфавиту: порядок, в котором swagger-jsdoc обходит файлы маршрутов, зависит от библиотеки и ОС,
  // а файл должен получаться одинаковым на Windows и в CI (Linux)
  const paths = Object.fromEntries(Object.keys(openapiSpec.paths).sort().map((key) => [key, openapiSpec.paths[key]]));
  // lineWidth: 0 — длинные описания не переносятся (меньше лишних изменений в git);
  // aliasDuplicateObjects: false — повторяющиеся объекты пишутся полностью, без якорей &a1 и ссылок *a1
  return HEADER + stringify({ ...openapiSpec, paths }, { lineWidth: 0, aliasDuplicateObjects: false });
}

/** Текст файла как есть (переводы строк приводятся к LF) или null, если файла нет */
export function readOpenapiFile() {
  try {
    return readFileSync(OPENAPI_FILE, 'utf8').replace(/\r\n/g, '\n');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// Запуск командой (node scripts/openapi.js), а не импорт из теста
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.chdir(SERVER_DIR);
  const text = await renderOpenapiYaml();
  if (readOpenapiFile() === text) {
    console.log('server/openapi.yaml актуален, не изменён');
  } else {
    writeFileSync(OPENAPI_FILE, text);
    console.log('server/openapi.yaml обновлён — закоммитьте его вместе с изменениями API');
  }
}
