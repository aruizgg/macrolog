import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookOpen, Plus, ScanBarcode, Settings, UtensilsCrossed } from 'lucide-react';
import { MealEntry, MealSlot, RecipeItem } from './types';
import { AppProvider, useApp } from './context/AppContext';
import { SyncBadge } from './components/SyncBadge';
import { TodayView } from './components/TodayView';
import { FoodsView } from './components/FoodsView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { AddMealSheet, AddMealSheetMode } from './components/AddMealSheet';

type TabId = 'today' | 'foods' | 'progress' | 'settings';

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
    const t = window.setTimeout(() => setToast(null), 2600);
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
    setSheetMode('recipes');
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
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-slate-950 text-slate-100">
      {/* Sticky Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/90 px-4 pb-3 safe-top backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 font-black text-sm shadow-sm">
            M
          </div>
          <span className="text-base font-extrabold tracking-tight text-white">MacroLog</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickAdd(undefined, 'scanner')}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-slate-300 ring-1 ring-slate-800 active:scale-95"
            aria-label="Escanear código de barras"
            title="Escanear código de barras"
          >
            <ScanBarcode className="h-4 w-4 text-emerald-400" />
          </button>
          <SyncBadge onOpenSettings={() => setTab('settings')} />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-4 pb-nav">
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

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
          <div className="rounded-full bg-slate-800/95 px-4 py-2 text-xs font-semibold text-white shadow-xl ring-1 ring-emerald-500/40 backdrop-blur">
            {toast}
          </div>
        </div>
      )}

      {/* Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/80 bg-slate-950/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 pt-2 safe-bottom">
          <button
            type="button"
            onClick={() => setTab('today')}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition ${
              tab === 'today' ? 'text-emerald-400' : 'text-slate-500'
            }`}
          >
            <UtensilsCrossed className="h-5 w-5" />
            <span>Diario</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('foods')}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition ${
              tab === 'foods' ? 'text-emerald-400' : 'text-slate-500'
            }`}
          >
            <BookOpen className="h-5 w-5" />
            <span>Alimentos</span>
          </button>

          {/* Floating Center Add Button */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openQuickAdd(undefined, 'search')}
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30 ring-4 ring-slate-950 active:scale-95 transition"
              aria-label="Añadir comida"
            >
              <Plus className="h-7 w-7 stroke-[2.75]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTab('progress')}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition ${
              tab === 'progress' ? 'text-emerald-400' : 'text-slate-500'
            }`}
          >
            <BarChart3 className="h-5 w-5" />
            <span>Progreso</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition ${
              tab === 'settings' ? 'text-emerald-400' : 'text-slate-500'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span>Ajustes</span>
          </button>
        </div>
      </nav>

      {/* Add / Edit Meal Bottom Sheet */}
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
