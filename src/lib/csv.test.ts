import { describe, expect, it } from 'vitest';
import {
  fmtNum,
  getGoalForDate,
  parseDailyCsv,
  parseFoodsCsv,
  parseGoalsCsv,
  parseMealsCsv,
  serializeDailyCsv,
  serializeFoodsCsv,
  serializeGoalsCsv,
  serializeMealsCsv,
  summarizeMealsForDate,
} from './csv';
import { decodeBase64Utf8, encodeBase64Utf8 } from './github';
import { FoodItem, GoalEntry, MealEntry } from '../types';

describe('Token-efficient CSV engine', () => {
  it('formats numbers compactly without trailing .0', () => {
    expect(fmtNum(25.0)).toBe('25');
    expect(fmtNum(25.54)).toBe('25.5');
    expect(fmtNum(0)).toBe('0');
    expect(fmtNum(-0)).toBe('0');
  });

  it('roundtrips meals CSV including commas, quotes, and Spanish accents', () => {
    const entries: MealEntry[] = [
      {
        id: 'm1a2',
        date: '2026-12-03',
        time: '14:15',
        meal: 'L',
        name: 'Pollo, arroz y "ensalada" con piña',
        qty: '250g',
        kcal: 540,
        p: 52.5,
        c: 60,
        f: 8.2,
      },
      {
        id: 'm1a1',
        date: '2026-12-03',
        time: '08:00',
        meal: 'B',
        name: 'Café con leche',
        qty: '200ml',
        kcal: 95,
        p: 6,
        c: 9.5,
        f: 3.5,
      },
    ];

    const csv = serializeMealsCsv(entries);
    // Compact: no unnecessary quotes around plain fields, sorted by time
    expect(csv.split('\n')[1]).toBe('m1a1,2026-12-03,08:00,B,Café con leche,200ml,95,6,9.5,3.5');
    expect(csv.split('\n')[2]).toContain('"Pollo, arroz y ""ensalada"" con piña"');

    const parsed = parseMealsCsv(csv);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].name).toBe('Café con leche');
    expect(parsed[1].name).toBe('Pollo, arroz y "ensalada" con piña');
    expect(parsed[1].p).toBe(52.5);
  });

  it('aggregates daily summary and roundtrips daily.csv', () => {
    const entries: MealEntry[] = [
      { id: 'm1', date: '2026-12-03', time: '08:00', meal: 'B', name: 'Avena', qty: '70g', kcal: 260, p: 9.5, c: 41.3, f: 4.9 },
      { id: 'm2', date: '2026-12-03', time: '14:00', meal: 'L', name: 'Pollo', qty: '200g', kcal: 330, p: 62, c: 0, f: 7.2 },
    ];
    const summary = summarizeMealsForDate('2026-12-03', entries);
    expect(summary).toEqual({
      date: '2026-12-03',
      kcal: 590,
      p: 71.5,
      c: 41.3,
      f: 12.1,
      n: 2,
    });

    const csv = serializeDailyCsv([summary!]);
    expect(csv).toBe('date,kcal,p,c,f,n\n2026-12-03,590,71.5,41.3,12.1,2\n');
    expect(parseDailyCsv(csv)).toEqual([summary]);
  });

  it('roundtrips foods.csv and preserves barcode', () => {
    const foods: FoodItem[] = [
      {
        id: 'f9z1',
        name: 'Yogur griego, natural',
        unit: 'g',
        ref: 100,
        kcal: 97,
        p: 9,
        c: 3.6,
        f: 5,
        barcode: '8480000123456',
      },
    ];
    const csv = serializeFoodsCsv(foods);
    const parsed = parseFoodsCsv(csv);
    expect(parsed).toEqual(foods);
  });

  it('resolves historical goals by effective date and roundtrips goals.csv', () => {
    const goals: GoalEntry[] = [
      { from: '2026-01-01', kcal: 2400, p: 170, c: 260, f: 75 },
      { from: '2026-06-01', kcal: 1950, p: 165, c: 180, f: 62 },
    ];
    const csv = serializeGoalsCsv(goals);
    const parsed = parseGoalsCsv(csv);
    expect(parsed).toEqual(goals);

    expect(getGoalForDate(parsed, '2026-03-15').kcal).toBe(2400);
    expect(getGoalForDate(parsed, '2026-06-01').kcal).toBe(1950);
    expect(getGoalForDate(parsed, '2026-12-03').kcal).toBe(1950);
  });

  it('encodes and decodes UTF-8 Spanish text safely in Base64', () => {
    const text = 'id,name\nm1,Jamón ibérico con piña y ñoras 🥑\n';
    const b64 = encodeBase64Utf8(text);
    expect(decodeBase64Utf8(b64)).toBe(text);
  });
});
