export type MealSlot = 'B' | 'L' | 'D' | 'S';

export const MEAL_SLOTS: { code: MealSlot; label: string; shortLabel: string; defaultTime: string }[] = [
  { code: 'B', label: 'Desayuno', shortLabel: 'Desayuno', defaultTime: '08:30' },
  { code: 'L', label: 'Comida', shortLabel: 'Comida', defaultTime: '14:00' },
  { code: 'D', label: 'Cena', shortLabel: 'Cena', defaultTime: '21:00' },
  { code: 'S', label: 'Snack', shortLabel: 'Snack', defaultTime: '17:30' },
];

export const MEAL_SLOT_ORDER: Record<MealSlot, number> = {
  B: 0,
  L: 1,
  S: 2,
  D: 3,
};

export type FoodUnit = 'g' | 'ml' | 'u';

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  meal: MealSlot;
  name: string;
  qty: string; // e.g. "150g", "250ml", "2u", or ""
  kcal: number;
  p: number; // protein (g)
  c: number; // carbs (g)
  f: number; // fat (g)
}

export interface DailySummary {
  date: string; // YYYY-MM-DD
  kcal: number;
  p: number;
  c: number;
  f: number;
  n: number; // number of logged items
}

export interface FoodItem {
  id: string;
  name: string;
  unit: FoodUnit;
  ref: number; // reference quantity, e.g. 100 for g/ml, 1 for u
  kcal: number;
  p: number;
  c: number;
  f: number;
  barcode: string;
}

export interface RecipeIngredient {
  foodId?: string;
  name: string;
  amount: number;
  unit: FoodUnit;
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface RecipeItem {
  id: string;
  name: string;
  servings: number; // default 1
  kcal: number; // per serving
  p: number; // per serving
  c: number; // per serving
  f: number; // per serving
  items: RecipeIngredient[];
}

export interface GoalEntry {
  from: string; // YYYY-MM-DD
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  basePath: string; // default "data"
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'pending' | 'error' | 'local';

export interface MacroTotals {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface OpenFoodFactsProduct {
  barcode: string;
  name: string;
  brand?: string;
  servingSize?: string;
  servingQty?: number;
  kcal100: number;
  p100: number;
  c100: number;
  f100: number;
  imageUrl?: string;
}
