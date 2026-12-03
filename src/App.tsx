import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookOpen, Plus, Settings, UtensilsCrossed } from 'lucide-react';
import { MealEntry, MealSlot, RecipeItem } from './types';
import { AppProvider, useApp } from './context/AppContext';
import { SyncBadge } from './components/SyncBadge';
import { TodayView } from './components/TodayView';
import { FoodsView } from './components/FoodsView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { AddMealSheet, AddMealSheetMode } from './components/AddMealSheet';

type TabId = 'today' | 'foods' | 'progress' | 'settings';

const TAB_TITLES: Record<TabId, string> = {
  today: 'MacroLog',
  foods: 'Biblioteca',
  progress: 'Progreso',
  settings: 'Ajustes',
};

const AppShell: React.FC = () => {
  const { setSelectedDate } = useApp();

  const [tab, setTab] = useState<TabId>('today');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSlot, setSheetSlot] = useState<MealSlot | undefined>(undefined);
  const [sheetMode, setSheetMode] = useState<AddMealSheetMode>('search');
  const [sheetRecipe, setSheetRecipe] = useState<RecipeItem | null>(null);
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const openQuickAdd = (slot?: MealSlot, mode: AddMealSheetMode = 'search') => {
    setEditingMeal(null);
    setSheetRecipe(null);
    setSheetSlot(slot);
    setSheetMode(mode);
    setSheetOpen(true);
  };

  const openLogRecipe = (recipe: RecipeItem) => {
    setEditingMeal(null);
    setSheetSlot(undefined);
    setSheetRecipe(recipe);
    setSheetMode('search');
    setSheetOpen(true);
  };

  const openEditMeal = (entry: MealEntry) => {
    setEditingMeal(entry);
    setSheetRecipe(null);
    setSheetSlot(entry.meal);
    setSheetMode('manual');
    setSheetOpen(true);
  };

  const handleJumpToDate = (dateISO: string) => {
    setSelectedDate(dateISO);
    setTab('today');
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-zinc-950 text-zinc-100">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-zinc-950/90 px-5 pb-3 safe-top backdrop-blur-md">
        <span className="text-base font-semibold tracking-tight text-white">
          {TAB_TITLES[tab]}
        </span>
        <SyncBadge onOpenSettings={() => setTab('settings')} />
      </header>

      {/* Main Content */}
      <main className="flex-1 px-5 pt-2 pb-nav">
        {tab === 'today' && (
          <TodayView
            onAddForSlot={(slot) => openQuickAdd(slot, 'search')}
            onEditMeal={openEditMeal}
            onToast={showToast}
          />
        )}
        {tab === 'foods' && <FoodsView onLogRecipe={openLogRecipe} onToast={showToast} />}
        {tab === 'progress' && <ProgressView onSelectDate={handleJumpToDate} />}
        {tab === 'settings' && <SettingsView onToast={showToast} />}
      </main>

      {/* Subtle Floating Add Button on Today tab */}
      {tab === 'today' && (
        <button
          type="button"
          onClick={() => openQuickAdd(undefined, 'search')}
          className="fixed bottom-20 right-5 z-30 flex h-13 w-13 items-center justify-center rounded-full bg-white text-zinc-950 shadow-lg shadow-black/40 active:scale-95 transition sm:right-[max(1.25rem,calc(50%-15rem))]"
          aria-label="Añadir comida"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </button>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-5">
          <div className="rounded-full bg-zinc-800 px-4 py-2 text-xs font-medium text-zinc-100 shadow-lg">
            {toast}
          </div>
        </div>
      )}

      {/* Clean 4-Tab Bottom Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-900 bg-zinc-950/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-2 safe-bottom">
          {(
            [
              { id: 'today', label: 'Hoy', icon: UtensilsCrossed },
              { id: 'foods', label: 'Biblioteca', icon: BookOpen },
              { id: 'progress', label: 'Progreso', icon: BarChart3 },
              { id: 'settings', label: 'Ajustes', icon: Settings },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition ${
                tab === id ? 'text-white' : 'text-zinc-500'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Unified Add / Edit Meal Sheet */}
      <AddMealSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setSheetRecipe(null);
        }}
        defaultSlot={sheetSlot}
        editingMeal={editingMeal}
        initialMode={sheetMode}
        initialRecipe={sheetRecipe}
        onToast={showToast}
      />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
