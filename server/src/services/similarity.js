// Похожие объявления: балл сходства S = 3·J + C + P (формула 2.1 Проектирования).
// Чистые функции без обращения к БД — их удобно проверять тестами и объяснять на защите

/**
 * Слова заголовка: нижний регистр, разделители — всё, кроме букв и цифр, слова короче трёх символов
 * не учитываются («2 × 10 кг» даёт пустое множество, «Ryzen 5» — только «ryzen»)
 * @param {string} title
 * @returns {Set<string>}
 */
export function titleWords(title) {
  return new Set(title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 3));
}

/**
 * Коэффициент Жаккара J: доля общих слов среди всех слов двух заголовков (0…1).
 * Если слов нет ни в одном заголовке, сходства нет: 0
 * @param {Set<string>} a
 * @param {Set<string>} b
 */
export function jaccard(a, b) {
  let common = 0;
  for (const word of a) if (b.has(word)) common += 1;
  const union = a.size + b.size - common;
  return union === 0 ? 0 : common / union;
}

/**
 * Близость цен P = 1 − |p − p₀| / max(p, p₀, 1): 1 при равных ценах, ближе к 0 при сильно разных.
 * max(…, 1) защищает от деления на ноль, когда обе цены 0 («даром»)
 */
export function priceCloseness(sourcePrice, price) {
  return 1 - Math.abs(price - sourcePrice) / Math.max(price, sourcePrice, 1);
}

/**
 * Балл сходства кандидата с исходным объявлением. Округление до 6 знаков убирает «шум» дробей,
 * чтобы одинаковые по смыслу баллы считались равными
 * @param {{ title: string, city: string, price: number }} source
 * @param {{ title: string, city: string, price: number }} candidate
 */
export function similarityScore(source, candidate) {
  const j = jaccard(titleWords(source.title), titleWords(candidate.title));
  const c = source.city === candidate.city ? 1 : 0;
  const p = priceCloseness(source.price, candidate.price);
  return Math.round((3 * j + c + p) * 1e6) / 1e6;
}

/**
 * Сортирует кандидатов по убыванию балла. Кандидаты приходят новыми сверху, а сортировка в JavaScript
 * устойчивая: при равном балле более новое объявление остаётся выше
 * @template T
 * @param {{ title: string, city: string, price: number }} source
 * @param {T[]} candidates
 * @returns {T[]}
 */
export function rankSimilar(source, candidates) {
  return candidates
    .map((candidate) => ({ candidate, score: similarityScore(source, candidate) }))
    .sort((a, b) => b.score - a.score)
    .map(({ candidate }) => candidate);
}
