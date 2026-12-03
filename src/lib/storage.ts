import { DailySummary, FoodItem, GitHubConfig, GoalEntry, MealEntry, RecipeItem } from '../types';

const KEYS = {
  CONFIG: 'macrolog_gh_config_v1',
  DATA: 'macrolog_data_v1',
  DIRTY: 'macrolog_dirty_v1',
  SHAS: 'macrolog_shas_v1',
};

export interface PersistedData {
  mealsByMonth: Record<string, MealEntry[]>;
  daily: DailySummary[];
  foods: FoodItem[];
  recipes: RecipeItem[];
  goals: GoalEntry[];
  loadedMonths: string[];
  lastSyncedAt?: string;
}

export interface DirtyState {
  months: string[];
  daily: boolean;
  foods: boolean;
  recipes: boolean;
  goals: boolean;
}

export const EMPTY_DIRTY: DirtyState = {
  months: [],
  daily: false,
  foods: false,
  recipes: false,
  goals: false,
};

export function hasDirtyChanges(dirty: DirtyState): boolean {
  return dirty.months.length > 0 || dirty.daily || dirty.foods || dirty.recipes || dirty.goals;
}

export function loadConfig(): GitHubConfig {
  try {
    const raw = localStorage.getItem(KEYS.CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GitHubConfig>;
      return {
        owner: parsed.owner || '',
        repo: parsed.repo || '',
        branch: parsed.branch || 'main',
        token: parsed.token || '',
        basePath: parsed.basePath ?? 'data',
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    owner: '',
    repo: '',
    branch: 'main',
    token: '',
    basePath: 'data',
  };
}

export function saveConfig(cfg: GitHubConfig): void {
  try {
    localStorage.setItem(KEYS.CONFIG, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPersistedData(): PersistedData {
  try {
    const raw = localStorage.getItem(KEYS.DATA);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      return {
        mealsByMonth: parsed.mealsByMonth || {},
        daily: Array.isArray(parsed.daily) ? parsed.daily : [],
        foods: Array.isArray(parsed.foods) ? parsed.foods : [],
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        loadedMonths: Array.isArray(parsed.loadedMonths) ? parsed.loadedMonths : [],
        lastSyncedAt: parsed.lastSyncedAt,
      };
    }
  } catch {
    // ignore
  }
  return {
    mealsByMonth: {},
    daily: [],
    foods: [],
    recipes: [],
    goals: [],
    loadedMonths: [],
  };
}

export function savePersistedData(data: PersistedData): void {
  try {
    localStorage.setItem(KEYS.DATA, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function loadDirty(): DirtyState {
  try {
    const raw = localStorage.getItem(KEYS.DIRTY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DirtyState>;
      return {
        months: Array.isArray(parsed.months) ? parsed.months : [],
        daily: Boolean(parsed.daily),
        foods: Boolean(parsed.foods),
        recipes: Boolean(parsed.recipes),
        goals: Boolean(parsed.goals),
      };
    }
  } catch {
    // ignore
  }
  return { ...EMPTY_DIRTY };
}

export function saveDirty(dirty: DirtyState): void {
  try {
    localStorage.setItem(KEYS.DIRTY, JSON.stringify(dirty));
  } catch {
    // ignore
  }
}

export function loadShas(): Record<string, string> {
  try {
    const raw = localStorage.getItem(KEYS.SHAS);
    if (raw) return JSON.parse(raw) as Record<string, string>;
  } catch {
    // ignore
  }
  return {};
}

export function saveShas(shas: Record<string, string>): void {
  try {
    localStorage.setItem(KEYS.SHAS, JSON.stringify(shas));
  } catch {
    // ignore
  }
}
