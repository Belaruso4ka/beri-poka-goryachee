// Первый запуск: создаёт server/.env и client/.env из образцов .env.example, если файлов ещё нет.
// В server/.env сразу вписывается случайный JWT_SECRET: 32 случайных байта = 64 шестнадцатеричных символа
// (сервер требует не меньше 32 символов и без секрета не запускается — config.js).
// Готовые файлы не перезаписываются: свои настройки не теряются. Скрипт общий для сервера и клиента,
// лежит в server/scripts, чтобы его проверял ESLint. Запуск из папки src: npm run env:init (входит в npm run setup)
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const SECRET_LINE = /^JWT_SECRET=(.*)$/m;

function initServerEnv() {
  const target = path('../.env');
  if (existsSync(target)) {
    // Значение без кавычек и пробелов по краям — так его прочитает dotenv
    const secret = (SECRET_LINE.exec(readFileSync(target, 'utf8'))?.[1] ?? '').trim().replace(/^(["'])(.*)\1$/, '$2');
    if (secret.length < 32) {
      console.error('server/.env уже есть, но JWT_SECRET в нём пуст или короче 32 символов.\n'
        + 'Впишите секрет вручную или удалите server/.env и выполните команду снова.');
      process.exitCode = 1;
      return;
    }
    console.log('server/.env уже есть — оставлен без изменений');
    return;
  }
  const example = readFileSync(path('../.env.example'), 'utf8');
  if (!SECRET_LINE.test(example)) throw new Error('В server/.env.example нет строки JWT_SECRET=');
  writeFileSync(target, example.replace(SECRET_LINE, `JWT_SECRET=${randomBytes(32).toString('hex')}`));
  console.log('создан server/.env: копия .env.example со случайным JWT_SECRET');
}

function initClientEnv() {
  const target = path('../../client/.env');
  if (existsSync(target)) {
    console.log('client/.env уже есть — оставлен без изменений');
    return;
  }
  copyFileSync(path('../../client/.env.example'), target);
  console.log('создан client/.env: копия .env.example (VITE_API_URL=http://localhost:3000/api)');
}

initServerEnv();
initClientEnv();
