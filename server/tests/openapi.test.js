import { parse } from 'yaml';
import { openapiSpec } from '../src/docs/swagger.js';
import { readOpenapiFile, renderOpenapiYaml } from '../scripts/openapi.js';

// Файл server/openapi.yaml (кладётся в архив курсовой) должен совпадать со спецификацией из кода,
// по которой работают Swagger UI и матрица прав (access.test.js)
describe('server/openapi.yaml', () => {
  test('совпадает со спецификацией из кода (иначе — npm run openapi в папке src)', async () => {
    const file = readOpenapiFile();
    if (file === null) throw new Error('Нет server/openapi.yaml: выполните npm run openapi в папке src');
    if (file !== await renderOpenapiYaml()) {
      throw new Error('server/openapi.yaml устарел: выполните npm run openapi в папке src и закоммитьте файл');
    }
  });

  test('читается как YAML и даёт ту же спецификацию: 34 операции, OpenAPI 3', () => {
    const spec = parse(readOpenapiFile());
    // Сравнение через JSON: так же спецификацию получает браузер с /openapi.json
    expect(spec).toEqual(JSON.parse(JSON.stringify(openapiSpec)));
    expect(spec.openapi).toMatch(/^3\./);
    // Ключи пути — методы HTTP и общий для них список parameters (он не операция)
    const operations = Object.values(spec.paths).flatMap((item) => Object.keys(item))
      .filter((key) => key !== 'parameters');
    expect(operations).toHaveLength(34);
  });
});
