// Адреса e2e: порты отличаются от dev-сервера (3000) и dev-клиента (5173), чтобы не пересекаться с ними
export const SERVER_PORT = 3100;
export const CLIENT_PORT = 5174;
export const API_URL = `http://localhost:${SERVER_PORT}/api`;
export const CLIENT_URL = `http://localhost:${CLIENT_PORT}`;
