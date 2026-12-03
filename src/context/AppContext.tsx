import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DailySummary,
  FoodItem,
  GitHubConfig,
  GoalEntry,
  MealEntry,
  MealSlot,
  RecipeIngredient,
  RecipeItem,
  SyncStatus,
} from '../types';
import {
  computeRecipePerServing,
  DEFAULT_GOAL,
  fmtNum,
  generateDataRepoReadme,
  getGoalForDate,
  parseDailyCsv,
  parseFoodsCsv,
  parseGoalsCsv,
  parseMealsCsv,
  parseRecipesCsv,
  round1,
  serializeDailyCsv,
  serializeFoodsCsv,
  serializeGoalsCsv,
  serializeMealsCsv,
  serializeRecipesCsv,
  shortId,
  sortMeals,
  summarizeMealsForDate,
} from '../lib/csv';
import { getMonthKey, getTodayISO } from '../lib/date';
import {
  getDataPath,
  getRepoFile,
  isConfigComplete,
  putRepoFile,
  testRepoConnection,
} from '../lib/github';
import {
  DirtyState,
  EMPTY_DIRTY,
  hasDirtyChanges,
  loadConfig,
  loadDirty,
  loadPersistedData,
  loadShas,
  PersistedData,
  saveConfig,
  saveDirty,
  savePersistedData,
  saveShas,
} from '../lib/storage';

interface AppContextValue {
  config: GitHubConfig;
  isConfigured: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  dirty: DirtyState;
  mealsByMonth: Record<string, MealEntry[]>;
  daily: DailySummary[];
  foods: FoodItem[];
  recipes: RecipeItem[];
  goals: GoalEntry[];
  selectedDate: string;
  setSelectedDate: (dateISO: string) => void;
  getMealsForDate: (dateISO: string) => MealEntry[];
  getGoalFor: (dateISO: string) => GoalEntry;
  addMeal: (entry: Omit<MealEntry, 'id'>) => MealEntry;
  updateMeal: (entry: MealEntry) => void;
  deleteMeal: (id: string, dateISO: string) => void;
  duplicateMealToDate: (entry: MealEntry, targetDateISO: string, targetMeal?: MealSlot) => MealEntry;
  copyDayMeals: (sourceDateISO: string, targetDateISO: string, slotFilter?: MealSlot) => Promise<number>;
  addFood: (food: Omit<FoodItem, 'id'>) => FoodItem;
  updateFood: (food: FoodItem) => void;
  deleteFood: (id: string) => void;
  addRecipe: (input: { name: string; servings: number; items: RecipeIngredient[] }) => RecipeItem;
  updateRecipe: (recipe: RecipeItem) => void;
  deleteRecipe: (id: string) => void;
  logRecipeToDate: (opts: {
    recipe: RecipeItem;
    servingsCount: number;
    dateISO: string;
    time: string;
    slot: MealSlot;
    asSeparateItems?: boolean;
    customItems?: RecipeIngredient[];
  }) => number;
  saveGoal: (goal: GoalEntry) => void;
  deleteGoal: (fromDate: string) => void;
  updateConfig: (cfg: GitHubConfig) => void;
  syncNow: () => Promise<boolean>;
  pullAllFromGitHub: (targetMonth?: string) => Promise<boolean>;
  ensureMonthLoaded: (monthKey: string) => Promise<void>;
  initializeGitHubRepo: (cfgOverride?: GitHubConfig) => Promise<{ ok: boolean; message: string }>;
  loadDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const STARTER_FOODS: FoodItem[] = [
  { id: 'f001', name: 'Pechuga de pollo', unit: 'g', ref: 100, kcal: 165, p: 31, c: 0, f: 3.6, barcode: '' },
  { id: 'f002', name: 'Arroz blanco cocido', unit: 'g', ref: 100, kcal: 130, p: 2.7, c: 28, f: 0.3, barcode: '' },
  { id: 'f003', name: 'Avena en copos', unit: 'g', ref: 100, kcal: 372, p: 13.5, c: 59, f: 7, barcode: '' },
  { id: 'f004', name: 'Huevo L', unit: 'u', ref: 1, kcal: 78, p: 6.5, c: 0.6, f: 5.3, barcode: '' },
  { id: 'f005', name: 'Yogur griego natural', unit: 'g', ref: 100, kcal: 97, p: 9, c: 3.6, f: 5, barcode: '' },
  { id: 'f006', name: 'Aceite de oliva virgen extra', unit: 'g', ref: 10, kcal: 90, p: 0, c: 0, f: 10, barcode: '' },
  { id: 'f007', name: 'Plátano', unit: 'g', ref: 100, kcal: 89, p: 1.1, c: 23, f: 0.3, barcode: '' },
  { id: 'f008', name: 'Proteína whey (1 scoop)', unit: 'g', ref: 30, kcal: 118, p: 24, c: 2, f: 1.5, barcode: '' },
];

function upsertDailySummary(daily: DailySummary[], dateISO: string, monthMeals: MealEntry[]): DailySummary[] {
  const summary = summarizeMealsForDate(dateISO, monthMeals);
  const filtered = daily.filter((d) => d.date !== dateISO);
  if (summary) {
    filtered.push(summary);
  }
  return filtered.sort((a, b) => a.date.localeCompare(b.date));
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<GitHubConfig>(() => loadConfig());
  const [data, setData] = useState<PersistedData>(() => {
    const loaded = loadPersistedData();
    if (loaded.goals.length === 0) {
      loaded.goals = [{ ...DEFAULT_GOAL, from: getTodayISO() }];
    }
    return loaded;
  });
  const [dirty, setDirty] = useState<DirtyState>(() => loadDirty());
  const [shas, setShas] = useState<Record<string, string>>(() => loadShas());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    const cfg = loadConfig();
    if (!isConfigComplete(cfg)) return 'local';
    return hasDirtyChanges(loadDirty()) ? 'pending' : 'idle';
  });
  const [syncError, setSyncError] = useState<string | null>(null);

  const isConfigured = isConfigComplete(config);

  // Refs to always access latest state inside async sync routines
  const dataRef = useRef(data);
  dataRef.current = data;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const configRef = useRef(config);
  configRef.current = config;
  const shasRef = useRef(shas);
  shasRef.current = shas;
  const syncInFlightRef = useRef(false);
  const autoSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    savePersistedData(data);
  }, [data]);

  useEffect(() => {
    saveDirty(dirty);
  }, [dirty]);

  useEffect(() => {
    saveShas(shas);
  }, [shas]);

  const markDirty = useCallback((patch: Partial<DirtyState> & { month?: string }) => {
    setDirty((prev) => {
      const nextMonths = patch.month
        ? Array.from(new Set([...prev.months, patch.month]))
        : patch.months ?? prev.months;
      return {
        months: nextMonths,
        daily: patch.daily ?? prev.daily,
        foods: patch.foods ?? prev.foods,
        recipes: patch.recipes ?? prev.recipes,
        goals: patch.goals ?? prev.goals,
      };
    });
    if (isConfigComplete(configRef.current)) {
      setSyncStatus('pending');
    } else {
      setSyncStatus('local');
    }
  }, []);

  const syncNow = useCallback(async (): Promise<boolean> => {
    const cfg = configRef.current;
    if (!isConfigComplete(cfg)) {
      setSyncStatus('local');
      return false;
    }
    if (syncInFlightRef.current) return false;
    const currentDirty = dirtyRef.current;
    if (!hasDirtyChanges(currentDirty)) {
      setSyncStatus('synced');
      return true;
    }

    syncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);

    try {
      const nextShas = { ...shasRef.current };
      const currentData = dataRef.current;

      // 1. Push dirty monthly CSVs
      for (const month of currentDirty.months) {
        const path = getDataPath(cfg, `${month}.csv`);
        const entries = currentData.mealsByMonth[month] || [];
        const csv = serializeMealsCsv(entries);
        const newSha = await putRepoFile(cfg, path, csv, `chore(meals): update ${month}`, nextShas[path]);
        if (newSha) nextShas[path] = newSha;
      }

      // 2. Push daily.csv
      if (currentDirty.daily) {
        const path = getDataPath(cfg, 'daily.csv');
        const csv = serializeDailyCsv(currentData.daily);
        const newSha = await putRepoFile(cfg, path, csv, 'chore(daily): update daily totals', nextShas[path]);
        if (newSha) nextShas[path] = newSha;
      }

      // 3. Push foods.csv
      if (currentDirty.foods) {
        const path = getDataPath(cfg, 'foods.csv');
        const csv = serializeFoodsCsv(currentData.foods);
        const newSha = await putRepoFile(cfg, path, csv, 'chore(foods): update food catalog', nextShas[path]);
        if (newSha) nextShas[path] = newSha;
      }

      // 3b. Push recipes.csv
      if (currentDirty.recipes) {
        const path = getDataPath(cfg, 'recipes.csv');
        const csv = serializeRecipesCsv(currentData.recipes);
        const newSha = await putRepoFile(cfg, path, csv, 'chore(recipes): update composite meals', nextShas[path]);
        if (newSha) nextShas[path] = newSha;
      }

      // 4. Push goals.csv
      if (currentDirty.goals) {
        const path = getDataPath(cfg, 'goals.csv');
        const csv = serializeGoalsCsv(currentData.goals);
        const newSha = await putRepoFile(cfg, path, csv, 'chore(goals): update macro goals', nextShas[path]);
        if (newSha) nextShas[path] = newSha;
      }

      setShas(nextShas);
      setDirty({ ...EMPTY_DIRTY });
      const nowIso = new Date().toISOString();
      setData((prev) => ({ ...prev, lastSyncedAt: nowIso }));
      setSyncStatus('synced');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de sincronización';
      setSyncError(msg);
      setSyncStatus('error');
      return false;
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  // Debounced auto-sync whenever dirty changes while configured and online
  useEffect(() => {
    if (!isConfigured || !hasDirtyChanges(dirty)) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
    }
    autoSyncTimerRef.current = window.setTimeout(() => {
      if (navigator.onLine) {
        void syncNow();
      }
    }, 1800);
    return () => {
      if (autoSyncTimerRef.current) {
        window.clearTimeout(autoSyncTimerRef.current);
      }
    };
  }, [dirty, isConfigured, syncNow]);

  // Auto-sync when coming back online
  useEffect(() => {
    const handleOnline = () => {
      if (isConfigComplete(configRef.current) && hasDirtyChanges(dirtyRef.current)) {
        void syncNow();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncNow]);

  const ensureMonthLoaded = useCallback(async (monthKey: string): Promise<void> => {
    const cfg = configRef.current;
    if (!isConfigComplete(cfg)) return;
    if (dataRef.current.loadedMonths.includes(monthKey)) return;
    if (dirtyRef.current.months.includes(monthKey)) return;

    try {
      const path = getDataPath(cfg, `${monthKey}.csv`);
      const res = await getRepoFile(cfg, path);
      if (res.exists && res.sha) {
        setShas((prev) => ({ ...prev, [path]: res.sha! }));
      }
      const parsed = res.exists ? parseMealsCsv(res.content) : [];
      setData((prev) => ({
        ...prev,
        mealsByMonth: {
          ...prev.mealsByMonth,
          [monthKey]: parsed,
        },
        loadedMonths: Array.from(new Set([...prev.loadedMonths, monthKey])),
      }));
    } catch {
      // keep local cache if offline
    }
  }, []);

  const pullAllFromGitHub = useCallback(async (targetMonth?: string): Promise<boolean> => {
    const cfg = configRef.current;
    if (!isConfigComplete(cfg)) {
      setSyncStatus('local');
      return false;
    }
    if (syncInFlightRef.current) return false;

    // Push pending local changes first so nothing gets overwritten
    if (hasDirtyChanges(dirtyRef.current)) {
      const pushed = await syncNow();
      if (!pushed) return false;
    }

    syncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);

    try {
      const monthKey = targetMonth || getMonthKey(selectedDate);
      const dailyPath = getDataPath(cfg, 'daily.csv');
      const foodsPath = getDataPath(cfg, 'foods.csv');
      const recipesPath = getDataPath(cfg, 'recipes.csv');
      const goalsPath = getDataPath(cfg, 'goals.csv');
      const monthPath = getDataPath(cfg, `${monthKey}.csv`);

      const [dailyRes, foodsRes, recipesRes, goalsRes, monthRes] = await Promise.all([
        getRepoFile(cfg, dailyPath),
        getRepoFile(cfg, foodsPath),
        getRepoFile(cfg, recipesPath),
        getRepoFile(cfg, goalsPath),
        getRepoFile(cfg, monthPath),
      ]);

      const nextShas: Record<string, string> = { ...shasRef.current };
      if (dailyRes.sha) nextShas[dailyPath] = dailyRes.sha;
      if (foodsRes.sha) nextShas[foodsPath] = foodsRes.sha;
      if (recipesRes.sha) nextShas[recipesPath] = recipesRes.sha;
      if (goalsRes.sha) nextShas[goalsPath] = goalsRes.sha;
      if (monthRes.sha) nextShas[monthPath] = monthRes.sha;

      const parsedDaily = dailyRes.exists ? parseDailyCsv(dailyRes.content) : [];
      const parsedFoods = foodsRes.exists ? parseFoodsCsv(foodsRes.content) : [];
      const parsedRecipes = recipesRes.exists ? parseRecipesCsv(recipesRes.content) : [];
      const parsedGoals = goalsRes.exists ? parseGoalsCsv(goalsRes.content) : [];
      const parsedMonth = monthRes.exists ? parseMealsCsv(monthRes.content) : [];

      setShas(nextShas);
      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        daily: dailyRes.exists ? parsedDaily : prev.daily,
        foods: foodsRes.exists ? parsedFoods : prev.foods,
        recipes: recipesRes.exists ? parsedRecipes : prev.recipes,
        goals: parsedGoals.length > 0 ? parsedGoals : prev.goals.length > 0 ? prev.goals : [{ ...DEFAULT_GOAL, from: getTodayISO() }],
        mealsByMonth: {
          ...prev.mealsByMonth,
          [monthKey]: monthRes.exists ? parsedMonth : prev.mealsByMonth[monthKey] || [],
        },
        loadedMonths: Array.from(new Set([...prev.loadedMonths, monthKey])),
        lastSyncedAt: nowIso,
      }));
      setSyncStatus('synced');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error descargando datos de GitHub';
      setSyncError(msg);
      setSyncStatus('error');
      return false;
    } finally {
      syncInFlightRef.current = false;
    }
  }, [selectedDate, syncNow]);

  // Initial pull when configured on mount
  const didInitialPull = useRef(false);
  useEffect(() => {
    if (!didInitialPull.current && isConfigured && navigator.onLine) {
      didInitialPull.current = true;
      void pullAllFromGitHub(getMonthKey(getTodayISO()));
    }
  }, [isConfigured, pullAllFromGitHub]);

  // Lazy-load month when user switches selectedDate to another month
  useEffect(() => {
    const mk = getMonthKey(selectedDate);
    if (isConfigured) {
      void ensureMonthLoaded(mk);
    }
  }, [selectedDate, isConfigured, ensureMonthLoaded]);

  const getMealsForDate = useCallback(
    (dateISO: string): MealEntry[] => {
      const mk = getMonthKey(dateISO);
      const list = data.mealsByMonth[mk] || [];
      return list.filter((m) => m.date === dateISO);
    },
    [data.mealsByMonth]
  );

  const getGoalFor = useCallback(
    (dateISO: string): GoalEntry => getGoalForDate(data.goals, dateISO),
    [data.goals]
  );

  const addMeal = useCallback(
    (entry: Omit<MealEntry, 'id'>): MealEntry => {
      const created: MealEntry = {
        ...entry,
        id: shortId('m'),
      };
      const mk = getMonthKey(created.date);
      setData((prev) => {
        const nextMonthMeals = sortMeals([...(prev.mealsByMonth[mk] || []), created]);
        const nextDaily = upsertDailySummary(prev.daily, created.date, nextMonthMeals);
        return {
          ...prev,
          mealsByMonth: { ...prev.mealsByMonth, [mk]: nextMonthMeals },
          daily: nextDaily,
          loadedMonths: Array.from(new Set([...prev.loadedMonths, mk])),
        };
      });
      markDirty({ month: mk, daily: true });
      return created;
    },
    [markDirty]
  );

  const updateMeal = useCallback(
    (updated: MealEntry): void => {
      const mk = getMonthKey(updated.date);
      setData((prev) => {
        // Remove from any month in case date changed across months
        const nextMealsByMonth = { ...prev.mealsByMonth };
        let oldDate: string | null = null;
        for (const [key, list] of Object.entries(nextMealsByMonth)) {
          const found = list.find((m) => m.id === updated.id);
          if (found) {
            oldDate = found.date;
            nextMealsByMonth[key] = list.filter((m) => m.id !== updated.id);
          }
        }
        const targetList = sortMeals([...(nextMealsByMonth[mk] || []), updated]);
        nextMealsByMonth[mk] = targetList;

        let nextDaily = upsertDailySummary(prev.daily, updated.date, targetList);
        if (oldDate && oldDate !== updated.date) {
          const oldMk = getMonthKey(oldDate);
          nextDaily = upsertDailySummary(nextDaily, oldDate, nextMealsByMonth[oldMk] || []);
          if (oldMk !== mk) {
            markDirty({ month: oldMk, daily: true });
          }
        }

        return {
          ...prev,
          mealsByMonth: nextMealsByMonth,
          daily: nextDaily,
        };
      });
      markDirty({ month: mk, daily: true });
    },
    [markDirty]
  );

  const deleteMeal = useCallback(
    (id: string, dateISO: string): void => {
      const mk = getMonthKey(dateISO);
      setData((prev) => {
        const nextMonthMeals = (prev.mealsByMonth[mk] || []).filter((m) => m.id !== id);
        const nextDaily = upsertDailySummary(prev.daily, dateISO, nextMonthMeals);
        return {
          ...prev,
          mealsByMonth: { ...prev.mealsByMonth, [mk]: nextMonthMeals },
          daily: nextDaily,
        };
      });
      markDirty({ month: mk, daily: true });
    },
    [markDirty]
  );

  const duplicateMealToDate = useCallback(
    (entry: MealEntry, targetDateISO: string, targetMeal?: MealSlot): MealEntry => {
      return addMeal({
        date: targetDateISO,
        time: entry.time,
        meal: targetMeal || entry.meal,
        name: entry.name,
        qty: entry.qty,
        kcal: entry.kcal,
        p: entry.p,
        c: entry.c,
        f: entry.f,
      });
    },
    [addMeal]
  );

  const copyDayMeals = useCallback(
    async (sourceDateISO: string, targetDateISO: string, slotFilter?: MealSlot): Promise<number> => {
      const sourceMk = getMonthKey(sourceDateISO);
      if (isConfigComplete(configRef.current) && !dataRef.current.loadedMonths.includes(sourceMk)) {
        await ensureMonthLoaded(sourceMk);
      }
      const sourceList = (dataRef.current.mealsByMonth[sourceMk] || []).filter(
        (m) => m.date === sourceDateISO && (!slotFilter || m.meal === slotFilter)
      );
      if (sourceList.length === 0) return 0;

      const targetMk = getMonthKey(targetDateISO);
      const clones: MealEntry[] = sourceList.map((m) => ({
        ...m,
        id: shortId('m'),
        date: targetDateISO,
      }));

      setData((prev) => {
        const nextMonthMeals = sortMeals([...(prev.mealsByMonth[targetMk] || []), ...clones]);
        const nextDaily = upsertDailySummary(prev.daily, targetDateISO, nextMonthMeals);
        return {
          ...prev,
          mealsByMonth: { ...prev.mealsByMonth, [targetMk]: nextMonthMeals },
          daily: nextDaily,
          loadedMonths: Array.from(new Set([...prev.loadedMonths, targetMk])),
        };
      });
      markDirty({ month: targetMk, daily: true });
      return clones.length;
    },
    [ensureMonthLoaded, markDirty]
  );

  const addFood = useCallback(
    (food: Omit<FoodItem, 'id'>): FoodItem => {
      const created: FoodItem = { ...food, id: shortId('f') };
      setData((prev) => ({
        ...prev,
        foods: [...prev.foods, created].sort((a, b) => a.name.localeCompare(b.name, 'es')),
      }));
      markDirty({ foods: true });
      return created;
    },
    [markDirty]
  );

  const updateFood = useCallback(
    (food: FoodItem): void => {
      setData((prev) => ({
        ...prev,
        foods: prev.foods
          .map((f) => (f.id === food.id ? food : f))
          .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      }));
      markDirty({ foods: true });
    },
    [markDirty]
  );

  const deleteFood = useCallback(
    (id: string): void => {
      setData((prev) => ({
        ...prev,
        foods: prev.foods.filter((f) => f.id !== id),
      }));
      markDirty({ foods: true });
    },
    [markDirty]
  );

  const addRecipe = useCallback(
    (input: { name: string; servings: number; items: RecipeIngredient[] }): RecipeItem => {
      const servings = Math.max(0.1, input.servings || 1);
      const macros = computeRecipePerServing(input.items, servings);
      const created: RecipeItem = {
        id: shortId('r'),
        name: input.name.trim(),
        servings,
        ...macros,
        items: input.items,
      };
      setData((prev) => ({
        ...prev,
        recipes: [...prev.recipes, created].sort((a, b) => a.name.localeCompare(b.name, 'es')),
      }));
      markDirty({ recipes: true });
      return created;
    },
    [markDirty]
  );

  const updateRecipe = useCallback(
    (recipe: RecipeItem): void => {
      const servings = Math.max(0.1, recipe.servings || 1);
      const macros = computeRecipePerServing(recipe.items, servings);
      const normalized: RecipeItem = {
        ...recipe,
        name: recipe.name.trim(),
        servings,
        ...macros,
      };
      setData((prev) => ({
        ...prev,
        recipes: prev.recipes
          .map((r) => (r.id === normalized.id ? normalized : r))
          .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      }));
      markDirty({ recipes: true });
    },
    [markDirty]
  );

  const deleteRecipe = useCallback(
    (id: string): void => {
      setData((prev) => ({
        ...prev,
        recipes: prev.recipes.filter((r) => r.id !== id),
      }));
      markDirty({ recipes: true });
    },
    [markDirty]
  );

  const logRecipeToDate = useCallback(
    (opts: {
      recipe: RecipeItem;
      servingsCount: number;
      dateISO: string;
      time: string;
      slot: MealSlot;
      asSeparateItems?: boolean;
      customItems?: RecipeIngredient[];
    }): number => {
      const count = Math.max(0.1, opts.servingsCount || 1);
      const mk = getMonthKey(opts.dateISO);
      let newEntries: MealEntry[] = [];

      const hasCustom = Array.isArray(opts.customItems);
      const activeCustom = hasCustom
        ? opts.customItems!.filter((it) => it.amount > 0)
        : null;

      if (opts.asSeparateItems) {
        if (activeCustom && activeCustom.length > 0) {
          newEntries = activeCustom.map((it) => ({
            id: shortId('m'),
            date: opts.dateISO,
            time: opts.time,
            meal: opts.slot,
            name: it.name,
            qty: `${fmtNum(it.amount)}${it.unit}`,
            kcal: Math.round(it.kcal),
            p: round1(it.p),
            c: round1(it.c),
            f: round1(it.f),
          }));
        } else if (!hasCustom && opts.recipe.items.length > 0) {
          const scale = count / (opts.recipe.servings || 1);
          newEntries = opts.recipe.items.map((it) => ({
            id: shortId('m'),
            date: opts.dateISO,
            time: opts.time,
            meal: opts.slot,
            name: it.name,
            qty: `${fmtNum(it.amount * scale)}${it.unit}`,
            kcal: Math.round(it.kcal * scale),
            p: round1(it.p * scale),
            c: round1(it.c * scale),
            f: round1(it.f * scale),
          }));
        }
      } else {
        if (activeCustom) {
          if (activeCustom.length === 0) return 0;
          const totals = computeRecipePerServing(activeCustom, 1);
          newEntries = [
            {
              id: shortId('m'),
              date: opts.dateISO,
              time: opts.time,
              meal: opts.slot,
              name: opts.recipe.name,
              qty: `${fmtNum(count)}u`,
              kcal: totals.kcal,
              p: totals.p,
              c: totals.c,
              f: totals.f,
            },
          ];
        } else {
          newEntries = [
            {
              id: shortId('m'),
              date: opts.dateISO,
              time: opts.time,
              meal: opts.slot,
              name: opts.recipe.name,
              qty: `${fmtNum(count)}u`,
              kcal: Math.round(opts.recipe.kcal * count),
              p: round1(opts.recipe.p * count),
              c: round1(opts.recipe.c * count),
              f: round1(opts.recipe.f * count),
            },
          ];
        }
      }

      if (newEntries.length === 0) return 0;

      setData((prev) => {
        const nextMonthMeals = sortMeals([...(prev.mealsByMonth[mk] || []), ...newEntries]);
        const nextDaily = upsertDailySummary(prev.daily, opts.dateISO, nextMonthMeals);
        return {
          ...prev,
          mealsByMonth: { ...prev.mealsByMonth, [mk]: nextMonthMeals },
          daily: nextDaily,
          loadedMonths: Array.from(new Set([...prev.loadedMonths, mk])),
        };
      });
      markDirty({ month: mk, daily: true });
      return newEntries.length;
    },
    [markDirty]
  );

  const saveGoal = useCallback(
    (goal: GoalEntry): void => {
      setData((prev) => {
        const filtered = prev.goals.filter((g) => g.from !== goal.from);
        filtered.push(goal);
        filtered.sort((a, b) => a.from.localeCompare(b.from));
        return { ...prev, goals: filtered };
      });
      markDirty({ goals: true });
    },
    [markDirty]
  );

  const deleteGoal = useCallback(
    (fromDate: string): void => {
      setData((prev) => {
        if (prev.goals.length <= 1) return prev;
        return { ...prev, goals: prev.goals.filter((g) => g.from !== fromDate) };
      });
      markDirty({ goals: true });
    },
    [markDirty]
  );

  const updateConfig = useCallback((cfg: GitHubConfig): void => {
    setConfig(cfg);
    saveConfig(cfg);
    if (!isConfigComplete(cfg)) {
      setSyncStatus('local');
    }
  }, []);

  const initializeGitHubRepo = useCallback(
    async (cfgOverride?: GitHubConfig): Promise<{ ok: boolean; message: string }> => {
      const cfg = cfgOverride || configRef.current;
      if (!isConfigComplete(cfg)) {
        return { ok: false, message: 'Completa usuario, repositorio y token primero.' };
      }
      try {
        setSyncStatus('syncing');
        setSyncError(null);
        const repoInfo = await testRepoConnection(cfg);
        const effectiveCfg: GitHubConfig = {
          ...cfg,
          branch: cfg.branch.trim() || repoInfo.defaultBranch || 'main',
        };
        updateConfig(effectiveCfg);

        const nextShas = { ...shasRef.current };

        // Ensure README.md exists so AI tools understand the schema
        const readmeCheck = await getRepoFile(effectiveCfg, 'README.md');
        if (!readmeCheck.exists) {
          const sha = await putRepoFile(
            effectiveCfg,
            'README.md',
            generateDataRepoReadme(effectiveCfg.basePath || 'data'),
            'docs: add AI-optimized CSV schema README'
          );
          if (sha) nextShas['README.md'] = sha;
        }

        // Check existing files in repo
        const goalsPath = getDataPath(effectiveCfg, 'goals.csv');
        const foodsPath = getDataPath(effectiveCfg, 'foods.csv');
        const recipesPath = getDataPath(effectiveCfg, 'recipes.csv');
        const dailyPath = getDataPath(effectiveCfg, 'daily.csv');
        const currentMk = getMonthKey(getTodayISO());
        const monthPath = getDataPath(effectiveCfg, `${currentMk}.csv`);

        const [goalsRemote, foodsRemote, recipesRemote, dailyRemote, monthRemote] = await Promise.all([
          getRepoFile(effectiveCfg, goalsPath),
          getRepoFile(effectiveCfg, foodsPath),
          getRepoFile(effectiveCfg, recipesPath),
          getRepoFile(effectiveCfg, dailyPath),
          getRepoFile(effectiveCfg, monthPath),
        ]);

        const currentData = dataRef.current;
        const createdFiles: string[] = [];

        if (!goalsRemote.exists) {
          const goalsToWrite =
            currentData.goals.length > 0 ? currentData.goals : [{ ...DEFAULT_GOAL, from: getTodayISO() }];
          const sha = await putRepoFile(
            effectiveCfg,
            goalsPath,
            serializeGoalsCsv(goalsToWrite),
            'chore(init): create goals.csv'
          );
          if (sha) nextShas[goalsPath] = sha;
          createdFiles.push(goalsPath);
        }

        if (!foodsRemote.exists && currentData.foods.length > 0) {
          const sha = await putRepoFile(
            effectiveCfg,
            foodsPath,
            serializeFoodsCsv(currentData.foods),
            'chore(init): create foods.csv'
          );
          if (sha) nextShas[foodsPath] = sha;
          createdFiles.push(foodsPath);
        }

        if (!recipesRemote.exists && currentData.recipes.length > 0) {
          const sha = await putRepoFile(
            effectiveCfg,
            recipesPath,
            serializeRecipesCsv(currentData.recipes),
            'chore(init): create recipes.csv'
          );
          if (sha) nextShas[recipesPath] = sha;
          createdFiles.push(recipesPath);
        }

        if (!dailyRemote.exists && currentData.daily.length > 0) {
          const sha = await putRepoFile(
            effectiveCfg,
            dailyPath,
            serializeDailyCsv(currentData.daily),
            'chore(init): create daily.csv'
          );
          if (sha) nextShas[dailyPath] = sha;
          createdFiles.push(dailyPath);
        }

        if (!monthRemote.exists && (currentData.mealsByMonth[currentMk]?.length || 0) > 0) {
          const sha = await putRepoFile(
            effectiveCfg,
            monthPath,
            serializeMealsCsv(currentData.mealsByMonth[currentMk]),
            `chore(init): create ${currentMk}.csv`
          );
          if (sha) nextShas[monthPath] = sha;
          createdFiles.push(monthPath);
        }

        setShas(nextShas);
        setDirty({ ...EMPTY_DIRTY });

        // Pull everything cleanly into state
        configRef.current = effectiveCfg;
        await pullAllFromGitHub(currentMk);

        const privacyLabel = repoInfo.isPrivate ? 'privado' : 'público';
        const extra = createdFiles.length > 0 ? ` Inicializados: ${createdFiles.join(', ')}.` : ' Datos remotos cargados.';
        return {
          ok: true,
          message: `Conectado a ${repoInfo.fullName} (${privacyLabel}, rama ${effectiveCfg.branch}).${extra}`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error conectando con GitHub';
        setSyncError(msg);
        setSyncStatus('error');
        return { ok: false, message: msg };
      }
    },
    [pullAllFromGitHub, updateConfig]
  );

  const loadDemoData = useCallback(() => {
    const today = getTodayISO();
    const mk = getMonthKey(today);
    const demoMeals: MealEntry[] = [
      { id: 'm101', date: today, time: '08:15', meal: 'B', name: 'Avena en copos', qty: '70g', kcal: 260, p: 9.5, c: 41.3, f: 4.9 },
      { id: 'm102', date: today, time: '08:15', meal: 'B', name: 'Proteína whey (1 scoop)', qty: '30g', kcal: 118, p: 24, c: 2, f: 1.5 },
      { id: 'm103', date: today, time: '08:15', meal: 'B', name: 'Plátano', qty: '110g', kcal: 98, p: 1.2, c: 25.3, f: 0.3 },
      { id: 'm104', date: today, time: '14:10', meal: 'L', name: 'Pechuga de pollo', qty: '200g', kcal: 330, p: 62, c: 0, f: 7.2 },
      { id: 'm105', date: today, time: '14:10', meal: 'L', name: 'Arroz blanco cocido', qty: '220g', kcal: 286, p: 5.9, c: 61.6, f: 0.7 },
      { id: 'm106', date: today, time: '14:10', meal: 'L', name: 'Aceite de oliva virgen extra', qty: '10g', kcal: 90, p: 0, c: 0, f: 10 },
      { id: 'm107', date: today, time: '17:30', meal: 'S', name: 'Yogur griego natural', qty: '150g', kcal: 146, p: 13.5, c: 5.4, f: 7.5 },
    ];

    setData((prev) => {
      const mergedFoods = prev.foods.length > 0 ? prev.foods : STARTER_FOODS;
      const existingOtherDays = (prev.mealsByMonth[mk] || []).filter((m) => m.date !== today);
      const nextMonthMeals = sortMeals([...existingOtherDays, ...demoMeals]);
      const nextDaily = upsertDailySummary(prev.daily, today, nextMonthMeals);
      return {
        ...prev,
        foods: mergedFoods,
        mealsByMonth: { ...prev.mealsByMonth, [mk]: nextMonthMeals },
        daily: nextDaily,
        loadedMonths: Array.from(new Set([...prev.loadedMonths, mk])),
      };
    });
    markDirty({ month: mk, daily: true, foods: true });
  }, [markDirty]);

  const value = useMemo<AppContextValue>(
    () => ({
      config,
      isConfigured,
      syncStatus,
      syncError,
      lastSyncedAt: data.lastSyncedAt || null,
      dirty,
      mealsByMonth: data.mealsByMonth,
      daily: data.daily,
      foods: data.foods,
      recipes: data.recipes,
      goals: data.goals,
      selectedDate,
      setSelectedDate,
      getMealsForDate,
      getGoalFor,
      addMeal,
      updateMeal,
      deleteMeal,
      duplicateMealToDate,
      copyDayMeals,
      addFood,
      updateFood,
      deleteFood,
      addRecipe,
      updateRecipe,
      deleteRecipe,
      logRecipeToDate,
      saveGoal,
      deleteGoal,
      updateConfig,
      syncNow,
      pullAllFromGitHub,
      ensureMonthLoaded,
      initializeGitHubRepo,
      loadDemoData,
    }),
    [
      config,
      isConfigured,
      syncStatus,
      syncError,
      data,
      dirty,
      selectedDate,
      getMealsForDate,
      getGoalFor,
      addMeal,
      updateMeal,
      deleteMeal,
      duplicateMealToDate,
      copyDayMeals,
      addFood,
      updateFood,
      deleteFood,
      addRecipe,
      updateRecipe,
      deleteRecipe,
      logRecipeToDate,
      saveGoal,
      deleteGoal,
      updateConfig,
      syncNow,
      pullAllFromGitHub,
      ensureMonthLoaded,
      initializeGitHubRepo,
      loadDemoData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
