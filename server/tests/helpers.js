import request from 'supertest';
import { app } from '../src/app.js';

// Уникальный email на каждый вызов: тесты не мешают друг другу
let userCounter = 0;
export function uniqueEmail() {
  userCounter += 1;
  return `user${Date.now()}_${userCounter}@test.by`;
}

// Регистрирует нового пользователя и возвращает его токен
export async function signupUser() {
  const response = await request(app)
    .post('/api/auth/signup')
    .send({ email: uniqueEmail(), password: 'password123' });
  return response.body.token;
}
