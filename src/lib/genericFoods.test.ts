import { describe, expect, it } from 'vitest';
import { GENERIC_FOODS, normalizeSearchText, searchGenericFoods } from './genericFoods';

describe('Offline Spanish generic foods search', () => {
  it('contains a healthy catalog with valid non-negative macros', () => {
    expect(GENERIC_FOODS.length).toBeGreaterThan(130);
    for (const f of GENERIC_FOODS) {
      expect(f.name.length).toBeGreaterThan(1);
      expect(f.ref).toBeGreaterThan(0);
      expect(f.kcal).toBeGreaterThanOrEqual(0);
      expect(f.p).toBeGreaterThanOrEqual(0);
      expect(f.c).toBeGreaterThanOrEqual(0);
      expect(f.f).toBeGreaterThanOrEqual(0);
    }
  });

  it('matches Spanish words regardless of accents and case', () => {
    expect(normalizeSearchText('Plátano')).toBe('platano');
    const results = searchGenericFoods('platano');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name.toLowerCase()).toContain('plátano');

    const tuna = searchGenericFoods('atun natural');
    expect(tuna.some((f) => f.name.includes('Atún al natural'))).toBe(true);
  });

  it('supports multi-word queries in any order and aliases', () => {
    const chicken = searchGenericFoods('pollo pechuga');
    expect(chicken.some((f) => f.name.includes('Pechuga de pollo'))).toBe(true);

    const aove = searchGenericFoods('aove');
    expect(aove.some((f) => f.name.includes('Aceite de oliva'))).toBe(true);
  });
});
