import * as authService from '../services/auth.js';
import { credentialsSchema } from '../schemas/auth.js';
import { parseBody } from '../schemas/validate.js';

export async function signup(req, res) {
  const credentials = parseBody(credentialsSchema, req.body);
  res.status(201).json(await authService.signup(credentials));
}

export async function login(req, res) {
  const credentials = parseBody(credentialsSchema, req.body);
  res.json(await authService.login(credentials));
}
