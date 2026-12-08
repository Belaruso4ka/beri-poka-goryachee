import { z } from 'zod';

const NAME_ERROR = 'Название — строка от 2 до 50 символов';

// POST /categories и PATCH /categories/:id: у категории одно поле
export const categorySchema = z.object({
  name: z.string({ error: NAME_ERROR }).trim().min(2, NAME_ERROR).max(50, NAME_ERROR),
}).strict();
