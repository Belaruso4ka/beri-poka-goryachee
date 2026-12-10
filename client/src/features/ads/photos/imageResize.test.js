import { describe, it, expect } from 'vitest';
import { checkSourceFile, fitSize, MAX_SIDE } from './imageResize.js';

describe('fitSize: размеры после сжатия', () => {
  it('уменьшает альбомное фото по ширине до 1600 px, сохраняя пропорции', () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  });

  it('уменьшает портретное фото по высоте', () => {
    expect(fitSize(3024, 4032)).toEqual({ width: 1200, height: 1600 });
  });

  it('не увеличивает маленькое и не трогает фото ровно 1600 px', () => {
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitSize(1600, 900)).toEqual({ width: 1600, height: 900 });
  });

  it('округляет до целых пикселей', () => {
    // 1600 / 4001 × 3001 = 1200.1…
    expect(fitSize(4001, 3001)).toEqual({ width: 1600, height: 1200 });
  });

  it('меньшая сторона узкой панорамы не становится нулевой', () => {
    expect(fitSize(20000, 3)).toEqual({ width: MAX_SIDE, height: 1 });
  });

  it('принимает другой предел стороны', () => {
    expect(fitSize(1000, 500, 400)).toEqual({ width: 400, height: 200 });
  });

  it('отклоняет нулевые и неверные размеры', () => {
    expect(() => fitSize(0, 100)).toThrow(RangeError);
    expect(() => fitSize(100, Number.NaN)).toThrow(RangeError);
  });
});

describe('checkSourceFile: файл до сжатия', () => {
  it('пропускает JPEG, PNG и WebP до 20 МБ', () => {
    expect(checkSourceFile({ type: 'image/jpeg', size: 5_000_000 })).toBe('');
    expect(checkSourceFile({ type: 'image/png', size: 100 })).toBe('');
    expect(checkSourceFile({ type: 'image/webp', size: 100 })).toBe('');
  });

  it('отклоняет SVG, HEIC и слишком большой файл', () => {
    expect(checkSourceFile({ type: 'image/svg+xml', size: 100 })).toMatch(/JPEG, PNG или WebP/);
    expect(checkSourceFile({ type: 'image/heic', size: 100 })).not.toBe('');
    expect(checkSourceFile({ type: 'image/jpeg', size: 21 * 1024 * 1024 })).toMatch(/20 МБ/);
  });
});
