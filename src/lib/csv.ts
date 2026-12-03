import {
  DailySummary,
  FoodItem,
  FoodUnit,
  GoalEntry,
  MacroTotals,
  MEAL_SLOT_ORDER,
  MealEntry,
  MealSlot,
  RecipeIngredient,
  RecipeItem,
} from '../types';

/**
 * Generates a short 4-5 char base36 ID (much fewer tokens than a 36-char UUID).
 */
export function shortId(prefix = ''): string {
  const rand = Math.floor(Math.random() * 1679616) // 36^4
    .toString(36)
    .padStart(4, '0');
  return `${prefix}${rand}`;
}

/**
 * Formats a macro number compactly: max 1 decimal, strips trailing ".0".
 */
export function fmtNum(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  if (Object.is(rounded, -0)) return '0';
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function fmtKcal(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return String(Math.round(value));
}

export function round1(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 10) / 10;
}

/**
 * Minimal RFC 4180 CSV field escaping: only quotes when strictly necessary
 * to keep files compact and token-efficient.
 */
export function escapeCsvField(raw: string): string {
  const clean = raw.replace(/\r?\n/g, ' ').trim();
  if (clean.includes(',') || clean.includes('"')) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

/**
 * RFC 4180 CSV parser supporting quoted fields and escaped quotes.
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (normalized[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

function toNum(v: string | undefined, fallback = 0): number {
  if (!v) return fallback;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
}

function normalizeMealSlot(raw: string | undefined): MealSlot {
  const upper = (raw || '').trim().toUpperCase();
  if (upper === 'B' || upper === 'L' || upper === 'D' || upper === 'S') return upper;
  if (upper.startsWith('DES')) return 'B';
  if (upper.startsWith('COM') || upper.startsWith('ALM')) return 'L';
  if (upper.startsWith('CEN')) return 'D';
  return 'S';
}

function normalizeUnit(raw: string | undefined): FoodUnit {
  const lower = (raw || '').trim().toLowerCase();
  if (lower === 'ml') return 'ml';
  if (lower === 'u' || lower === 'ud' || lower === 'unit') return 'u';
  return 'g';
}

// ---------- MEALS (data/YYYY-MM.csv) ----------
export const MEALS_HEADER = 'id,date,time,meal,name,qty,kcal,p,c,f';

export function sortMeals(entries: MealEntry[]): MealEntry[] {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.time !== b.time) return a.time.localeCompare(b.time);
    const slotDiff = MEAL_SLOT_ORDER[a.meal] - MEAL_SLOT_ORDER[b.meal];
    if (slotDiff !== 0) return slotDiff;
    return a.id.localeCompare(b.id);
  });
}

export function serializeMealsCsv(entries: MealEntry[]): string {
  const sorted = sortMeals(entries);
  const lines = [MEALS_HEADER];
  for (const e of sorted) {
    lines.push(
      [
        escapeCsvField(e.id),
        escapeCsvField(e.date),
        escapeCsvField(e.time),
        e.meal,
        escapeCsvField(e.name),
        escapeCsvField(e.qty),
        fmtKcal(e.kcal),
        fmtNum(e.p),
        fmtNum(e.c),
        fmtNum(e.f),
      ].join(',')
    );
  }
  return lines.join('\n') + '\n';
}

export function parseMealsCsv(csv: string): MealEntry[] {
  const rows = parseCsvRows(csv);
  if (rows.length <= 1) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string, fallback: number) => {
    const i = header.indexOf(name);
    return i >= 0 ? i : fallback;
  };
  const iId = idx('id', 0);
  const iDate = idx('date', 1);
  const iTime = idx('time', 2);
  const iMeal = idx('meal', 3);
  const iName = idx('name', 4);
  const iQty = idx('qty', 5);
  const iKcal = idx('kcal', 6);
  const iP = idx('p', 7);
  const iC = idx('c', 8);
  const iF = idx('f', 9);

  const out: MealEntry[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const date = (row[iDate] || '').trim();
    const name = (row[iName] || '').trim();
    if (!date || !name) continue;
    out.push({
      id: (row[iId] || '').trim() || shortId('m'),
      date,
      time: (row[iTime] || '12:00').trim(),
      meal: normalizeMealSlot(row[iMeal]),
      name,
      qty: (row[iQty] || '').trim(),
      kcal: Math.round(toNum(row[iKcal])),
      p: round1(toNum(row[iP])),
      c: round1(toNum(row[iC])),
      f: round1(toNum(row[iF])),
    });
  }
  return sortMeals(out);
}

// ---------- DAILY SUMMARY (data/daily.csv) ----------
export const DAILY_HEADER = 'date,kcal,p,c,f,n';

export function serializeDailyCsv(summaries: DailySummary[]): string {
  const sorted = [...summaries]
    .filter((s) => s.n > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const lines = [DAILY_HEADER];
  for (const s of sorted) {
    lines.push(
      [
        s.date,
        fmtKcal(s.kcal),
        fmtNum(s.p),
        fmtNum(s.c),
        fmtNum(s.f),
        String(Math.round(s.n)),
      ].join(',')
    );
  }
  return lines.join('\n') + '\n';
}

export function parseDailyCsv(csv: string): DailySummary[] {
  const rows = parseCsvRows(csv);
  if (rows.length <= 1) return [];
  const out: DailySummary[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const date = (row[0] || '').trim();
    if (!date) continue;
    out.push({
      date,
      kcal: Math.round(toNum(row[1])),
      p: round1(toNum(row[2])),
      c: round1(toNum(row[3])),
      f: round1(toNum(row[4])),
      n: Math.round(toNum(row[5], 1)),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function summarizeMealsForDate(date: string, meals: MealEntry[]): DailySummary | null {
  const filtered = meals.filter((m) => m.date === date);
  if (filtered.length === 0) return null;
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  for (const m of filtered) {
    kcal += m.kcal;
    p += m.p;
    c += m.c;
    f += m.f;
  }
  return {
    date,
    kcal: Math.round(kcal),
    p: round1(p),
    c: round1(c),
    f: round1(f),
    n: filtered.length,
  };
}

export function sumMacros(meals: MealEntry[]): MacroTotals {
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  for (const m of meals) {
    kcal += m.kcal;
    p += m.p;
    c += m.c;
    f += m.f;
  }
  return { kcal: Math.round(kcal), p: round1(p), c: round1(c), f: round1(f) };
}

// ---------- FOODS LIBRARY (data/foods.csv) ----------
export const FOODS_HEADER = 'id,name,unit,ref,kcal,p,c,f,barcode';

export function serializeFoodsCsv(foods: FoodItem[]): string {
  const sorted = [...foods].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const lines = [FOODS_HEADER];
  for (const item of sorted) {
    lines.push(
      [
        escapeCsvField(item.id),
        escapeCsvField(item.name),
        item.unit,
        fmtNum(item.ref),
        fmtKcal(item.kcal),
        fmtNum(item.p),
        fmtNum(item.c),
        fmtNum(item.f),
        escapeCsvField(item.barcode || ''),
      ].join(',')
    );
  }
  return lines.join('\n') + '\n';
}

export function parseFoodsCsv(csv: string): FoodItem[] {
  const rows = parseCsvRows(csv);
  if (rows.length <= 1) return [];
  const out: FoodItem[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const name = (row[1] || '').trim();
    if (!name) continue;
    out.push({
      id: (row[0] || '').trim() || shortId('f'),
      name,
      unit: normalizeUnit(row[2]),
      ref: Math.max(0.1, toNum(row[3], 100)),
      kcal: Math.round(toNum(row[4])),
      p: round1(toNum(row[5])),
      c: round1(toNum(row[6])),
      f: round1(toNum(row[7])),
      barcode: (row[8] || '').trim(),
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

// ---------- COMPOSITE MEALS / RECIPES (data/recipes.csv) ----------
export const RECIPES_HEADER = 'id,name,servings,kcal,p,c,f,items';

export function computeRecipePerServing(
  items: RecipeIngredient[],
  servings = 1
): MacroTotals {
  const safeServings = Math.max(0.1, Number.isFinite(servings) ? servings : 1);
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  for (const it of items) {
    kcal += it.kcal;
    p += it.p;
    c += it.c;
    f += it.f;
  }
  return {
    kcal: Math.round(kcal / safeServings),
    p: round1(p / safeServings),
    c: round1(c / safeServings),
    f: round1(f / safeServings),
  };
}

function sanitizeTokenPart(raw: string): string {
  return raw.replace(/[|;\r\n]/g, ' ').trim();
}

function serializeIngredients(items: RecipeIngredient[]): string {
  return items
    .map((it) =>
      [
        sanitizeTokenPart(it.foodId || ''),
        sanitizeTokenPart(it.name),
        fmtNum(it.amount),
        it.unit,
        fmtKcal(it.kcal),
        fmtNum(it.p),
        fmtNum(it.c),
        fmtNum(it.f),
      ].join('|')
    )
    .join(';');
}

function parseIngredients(raw: string | undefined): RecipeIngredient[] {
  if (!raw || !raw.trim()) return [];
  const parts = raw.split(';').filter((s) => s.trim().length > 0);
  const out: RecipeIngredient[] = [];
  for (const part of parts) {
    const segs = part.split('|');
    const name = (segs[1] || '').trim();
    if (!name) continue;
    out.push({
      foodId: (segs[0] || '').trim() || undefined,
      name,
      amount: Math.max(0, toNum(segs[2], 1)),
      unit: normalizeUnit(segs[3]),
      kcal: Math.round(toNum(segs[4])),
      p: round1(toNum(segs[5])),
      c: round1(toNum(segs[6])),
      f: round1(toNum(segs[7])),
    });
  }
  return out;
}

export function serializeRecipesCsv(recipes: RecipeItem[]): string {
  const sorted = [...recipes].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const lines = [RECIPES_HEADER];
  for (const r of sorted) {
    lines.push(
      [
        escapeCsvField(r.id),
        escapeCsvField(r.name),
        fmtNum(r.servings),
        fmtKcal(r.kcal),
        fmtNum(r.p),
        fmtNum(r.c),
        fmtNum(r.f),
        escapeCsvField(serializeIngredients(r.items)),
      ].join(',')
    );
  }
  return lines.join('\n') + '\n';
}

export function parseRecipesCsv(csv: string): RecipeItem[] {
  const rows = parseCsvRows(csv);
  if (rows.length <= 1) return [];
  const out: RecipeItem[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const name = (row[1] || '').trim();
    if (!name) continue;
    const servings = Math.max(0.1, toNum(row[2], 1));
    const items = parseIngredients(row[7]);
    out.push({
      id: (row[0] || '').trim() || shortId('r'),
      name,
      servings,
      kcal: Math.round(toNum(row[3])),
      p: round1(toNum(row[4])),
      c: round1(toNum(row[5])),
      f: round1(toNum(row[6])),
      items,
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

// ---------- GOALS HISTORY (data/goals.csv) ----------
export const GOALS_HEADER = 'from,kcal,p,c,f';

export function serializeGoalsCsv(goals: GoalEntry[]): string {
  const sorted = [...goals].sort((a, b) => a.from.localeCompare(b.from));
  const lines = [GOALS_HEADER];
  for (const g of sorted) {
    lines.push([g.from, fmtKcal(g.kcal), fmtNum(g.p), fmtNum(g.c), fmtNum(g.f)].join(','));
  }
  return lines.join('\n') + '\n';
}

export function parseGoalsCsv(csv: string): GoalEntry[] {
  const rows = parseCsvRows(csv);
  if (rows.length <= 1) return [];
  const out: GoalEntry[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const from = (row[0] || '').trim();
    if (!from) continue;
    out.push({
      from,
      kcal: Math.round(toNum(row[1], 2000)),
      p: round1(toNum(row[2], 150)),
      c: round1(toNum(row[3], 200)),
      f: round1(toNum(row[4], 65)),
    });
  }
  return out.sort((a, b) => a.from.localeCompare(b.from));
}

export const DEFAULT_GOAL: GoalEntry = {
  from: '2026-01-01',
  kcal: 2200,
  p: 160,
  c: 220,
  f: 75,
};

export function getGoalForDate(goals: GoalEntry[], dateISO: string): GoalEntry {
  if (goals.length === 0) return DEFAULT_GOAL;
  const sorted = [...goals].sort((a, b) => a.from.localeCompare(b.from));
  let active = sorted[0];
  for (const g of sorted) {
    if (g.from <= dateISO) {
      active = g;
    } else {
      break;
    }
  }
  return active;
}

/**
 * Rough token count estimate (~3.5 chars per token for compact CSV).
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 3.5);
}

/**
 * Compact schema README written to the private data repo so any LLM
 * understands the files with minimal prompt overhead.
 */
export function generateDataRepoReadme(basePath = 'data'): string {
  return `# Nutrition Data (AI-Optimized CSV)

Compact CSV structure designed for low-token LLM analysis.

## Files
- \`${basePath}/daily.csv\`: Pre-aggregated daily totals (\`date,kcal,p,c,f,n\`). Use this first for multi-week or yearly trends (~10x fewer tokens than detailed logs).
- \`${basePath}/YYYY-MM.csv\`: Monthly partitioned meal logs (\`id,date,time,meal,name,qty,kcal,p,c,f\`). Read only the specific month(s) needed for detailed inspection.
- \`${basePath}/goals.csv\`: Historical daily macro targets by effective date (\`from,kcal,p,c,f\`).
- \`${basePath}/foods.csv\`: Reusable food catalog (\`id,name,unit,ref,kcal,p,c,f,barcode\`).
- \`${basePath}/recipes.csv\`: Saved composite meals/recipes (\`id,name,servings,kcal,p,c,f,items\`). Macros are per serving; \`items\` encodes \`foodId|name|amount|unit|kcal|p|c|f\` separated by \`;\`.

## Conventions
- \`meal\`: \`B\`=Breakfast, \`L\`=Lunch, \`D\`=Dinner, \`S\`=Snack
- \`p,c,f\`: Protein, Carbs, Fat in grams; \`kcal\`: kilocalories; \`n\`: items logged that day
- \`qty\`: compact amount+unit (e.g. \`150g\`, \`250ml\`, \`2u\`)
`;
}
