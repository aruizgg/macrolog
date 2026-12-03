import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Bookmark,
} from 'lucide-react';
import { MEAL_SLOTS, MealEntry, MealSlot, RecipeIngredient } from '../types';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatDateHuman,
  getDayNumber,
  getTodayISO,
  getWeekDatesAround,
  getWeekdayShort,
} from '../lib/date';
import { fmtKcal, fmtNum, sumMacros } from '../lib/csv';
import { MacroSummaryCard } from './MacroSummaryCard';
import { RecipeBuilderModal } from './RecipeBuilderModal';

interface TodayViewProps {
  onAddForSlot: (slot: MealSlot) => void;
  onEditMeal: (entry: MealEntry) => void;
  onToast: (msg: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ onAddForSlot, onEditMeal, onToast }) => {
  const {
    selectedDate,
    setSelectedDate,
    getMealsForDate,
    getGoalFor,
    daily,
    copyDayMeals,
    loadDemoData,
  } = useApp();

  const [dayMenuOpen, setDayMenuOpen] = useState(false);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copySourceDate, setCopySourceDate] = useState(() => addDays(selectedDate, -1));
  const [copySlotFilter, setCopySlotFilter] = useState<MealSlot | 'ALL'>('ALL');
  const [comboDraft, setComboDraft] = useState<{
    name: string;
    items: RecipeIngredient[];
  } | null>(null);

  const todayISO = getTodayISO();
  const meals = getMealsForDate(selectedDate);
  const goal = getGoalFor(selectedDate);
  const totals = useMemo(() => sumMacros(meals), [meals]);
  const weekDates = useMemo(() => getWeekDatesAround(selectedDate), [selectedDate]);

  const dailySet = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of daily) map.set(d.date, d.kcal);
    return map;
  }, [daily]);

  const mealsBySlot = useMemo(() => {
    const grouped: Record<MealSlot, MealEntry[]> = { B: [], L: [], D: [], S: [] };
    for (const m of meals) {
      grouped[m.meal].push(m);
    }
    return grouped;
  }, [meals]);

  const handleQuickCopyYesterday = async () => {
    setDayMenuOpen(false);
    const yesterday = addDays(selectedDate, -1);
    const count = await copyDayMeals(yesterday, selectedDate);
    if (count > 0) {
      onToast(`Copiadas ${count} comidas de ayer`);
    } else {
      onToast('No había comidas el día anterior');
    }
  };

  const handleCopyModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const count = await copyDayMeals(
      copySourceDate,
      selectedDate,
      copySlotFilter === 'ALL' ? undefined : copySlotFilter
    );
    setCopyModalOpen(false);
    if (count > 0) {
      onToast(`Copiadas ${count} comidas`);
    } else {
      onToast('No había comidas en esa fecha');
    }
  };

  return (
    <div className="space-y-6">
      {/* Minimal Date Navigation + Week Strip */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-900 hover:text-white active:scale-95 transition"
              aria-label="Día anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <label className="cursor-pointer rounded-full px-2 py-1 text-sm font-medium text-white hover:bg-zinc-900 transition">
              <span>{formatDateHuman(selectedDate, todayISO)}</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-900 hover:text-white active:scale-95 transition"
              aria-label="Día siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {selectedDate !== todayISO && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayISO)}
                className="ml-1 text-xs text-emerald-400 hover:underline"
              >
                Hoy
              </button>
            )}
          </div>

          {/* Discrete Overflow Menu for Secondary Day Actions */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDayMenuOpen((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-900 hover:text-white transition"
              aria-label="Más opciones del día"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {dayMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setDayMenuOpen(false)}
                />
                <div className="absolute right-0 top-9 z-40 w-48 rounded-2xl bg-zinc-900 p-1.5 shadow-2xl ring-1 ring-zinc-800">
                  <button
                    type="button"
                    onClick={() => void handleQuickCopyYesterday()}
                    className="w-full rounded-xl px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800"
                  >
                    Copiar día anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDayMenuOpen(false);
                      setCopySourceDate(addDays(selectedDate, -1));
                      setCopySlotFilter('ALL');
                      setCopyModalOpen(true);
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800"
                  >
                    Copiar de otra fecha...
                  </button>
                  {meals.length === 0 && daily.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDayMenuOpen(false);
                        loadDemoData();
                        onToast('Ejemplo cargado');
                      }}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs text-emerald-400 hover:bg-zinc-800"
                    >
                      Cargar día de ejemplo
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Clean 7-Day Strip */}
        <div className="grid grid-cols-7 gap-1">
          {weekDates.map((d) => {
            const isSelected = d === selectedDate;
            const isToday = d === todayISO;
            const hasLogs = dailySet.has(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`flex flex-col items-center rounded-xl py-1.5 transition active:scale-95 ${
                  isSelected
                    ? 'bg-white text-zinc-950 font-semibold'
                    : isToday
                    ? 'text-emerald-400'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <span className="text-[10px] opacity-75">{getWeekdayShort(d)}</span>
                <span className="mt-0.5 text-xs font-semibold tabular-nums">{getDayNumber(d)}</span>
                <span
                  className={`mt-1 h-1 w-1 rounded-full ${
                    hasLogs ? (isSelected ? 'bg-zinc-950' : 'bg-emerald-400') : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimal Macro Summary */}
      <MacroSummaryCard totals={totals} goal={goal} />

      {/* Clean Meal Sections */}
      <div className="divide-y divide-zinc-900">
        {MEAL_SLOTS.map((slot) => {
          const slotMeals = mealsBySlot[slot.code];
          const slotTotals = sumMacros(slotMeals);
          return (
            <section key={slot.code} className="py-4 first:pt-1">
              <div className="flex items-center justify-between">
                <div className="flex items-baseline gap-2">
                  <h3 className="text-sm font-semibold text-white">{slot.label}</h3>
                  {slotMeals.length > 0 && (
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {fmtKcal(slotTotals.kcal)} kcal
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {slotMeals.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const mapped: RecipeIngredient[] = slotMeals.map((m) => {
                          const qtyMatch = m.qty.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|ml|u)?$/i);
                          const amount = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) || 1 : 1;
                          const unitRaw = (qtyMatch?.[2] || 'u').toLowerCase();
                          const unit = unitRaw === 'g' || unitRaw === 'ml' ? unitRaw : 'u';
                          return {
                            name: m.name,
                            amount,
                            unit,
                            kcal: m.kcal,
                            p: m.p,
                            c: m.c,
                            f: m.f,
                          };
                        });
                        setComboDraft({
                          name: `${slot.label} habitual`,
                          items: mapped,
                        });
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200 transition"
                      title="Guardar esta toma como comida compuesta"
                      aria-label="Guardar como comida compuesta"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onAddForSlot(slot.code)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-900 hover:text-white active:scale-95 transition"
                    aria-label={`Añadir a ${slot.label}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {slotMeals.length > 0 && (
                <ul className="mt-2.5 space-y-1">
                  {slotMeals.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => onEditMeal(entry)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 -mx-2 text-left hover:bg-zinc-900/70 active:bg-zinc-900 transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-1.5">
                            <span className="truncate text-sm text-zinc-100">{entry.name}</span>
                            {entry.qty && (
                              <span className="shrink-0 text-xs text-zinc-500">{entry.qty}</span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                            P {fmtNum(entry.p)} · C {fmtNum(entry.c)} · G {fmtNum(entry.f)}
                          </p>
                        </div>

                        <span className="shrink-0 text-sm font-medium text-zinc-200 tabular-nums">
                          {fmtKcal(entry.kcal)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Copy From Date Modal */}
      {copyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-5 backdrop-blur-xs">
          <form
            onSubmit={handleCopyModalSubmit}
            className="w-full max-w-sm space-y-4 rounded-3xl bg-zinc-900 p-5 shadow-2xl"
          >
            <h3 className="text-sm font-semibold text-white">
              Copiar a {formatDateHuman(selectedDate)}
            </h3>

            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Fecha de origen</label>
              <input
                type="date"
                required
                value={copySourceDate}
                onChange={(e) => setCopySourceDate(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-600"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCopySlotFilter('ALL')}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  copySlotFilter === 'ALL'
                    ? 'bg-white text-zinc-950'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                Todo el día
              </button>
              {MEAL_SLOTS.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => setCopySlotFilter(s.code)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    copySlotFilter === s.code
                      ? 'bg-white text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCopyModalOpen(false)}
                className="flex-1 rounded-xl bg-zinc-800 py-2.5 text-xs font-medium text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-white py-2.5 text-xs font-semibold text-zinc-950"
              >
                Copiar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Save Slot as Composite Meal Modal */}
      <RecipeBuilderModal
        open={Boolean(comboDraft)}
        onClose={() => setComboDraft(null)}
        initialName={comboDraft?.name || ''}
        initialItems={comboDraft?.items}
        onToast={onToast}
      />
    </div>
  );
};
