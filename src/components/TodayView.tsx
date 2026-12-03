import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Calendar,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Sparkles,
  Trash2,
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
    foods,
    deleteMeal,
    duplicateMealToDate,
    copyDayMeals,
    addFood,
    loadDemoData,
  } = useApp();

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
    const yesterday = addDays(selectedDate, -1);
    const count = await copyDayMeals(yesterday, selectedDate);
    if (count > 0) {
      onToast(`Copiadas ${count} comidas del ${yesterday}`);
    } else {
      onToast('No había comidas registradas el día anterior');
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
      onToast(`Copiadas ${count} comidas a ${formatDateHuman(selectedDate)}`);
    } else {
      onToast('No había comidas en esa fecha/toma');
    }
  };

  const handleSaveEntryToFavorites = (entry: MealEntry) => {
    const exists = foods.some((f) => f.name.toLowerCase() === entry.name.toLowerCase());
    if (exists) {
      onToast('Ya existe en tus favoritos');
      return;
    }
    const qtyMatch = entry.qty.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|ml|u)?$/i);
    const refVal = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) || 1 : 1;
    const unitRaw = (qtyMatch?.[2] || 'u').toLowerCase();
    const unit = unitRaw === 'g' || unitRaw === 'ml' ? unitRaw : 'u';

    addFood({
      name: entry.name,
      unit,
      ref: refVal,
      kcal: entry.kcal,
      p: entry.p,
      c: entry.c,
      f: entry.f,
      barcode: '',
    });
    onToast(`Guardado "${entry.name}" en favoritos`);
  };

  return (
    <div className="space-y-4">
      {/* Date Navigation & Week Strip */}
      <div className="rounded-3xl bg-slate-900/80 p-3 ring-1 ring-slate-800">
        <div className="flex items-center justify-between px-1 pb-2.5">
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-300 active:scale-95"
            aria-label="Día anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="relative flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1 text-sm font-bold text-white hover:bg-slate-800/80">
              <Calendar className="h-3.5 w-3.5 text-emerald-400" />
              <span>{formatDateHuman(selectedDate, todayISO)}</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="sr-only"
              />
            </label>
            {selectedDate !== todayISO && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayISO)}
                className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400"
              >
                Hoy
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-300 active:scale-95"
            aria-label="Día siguiente"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* 7-day interactive strip */}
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
                className={`flex flex-col items-center rounded-2xl py-1.5 transition active:scale-95 ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow'
                    : isToday
                    ? 'bg-slate-800/90 text-emerald-300 ring-1 ring-emerald-500/30'
                    : 'text-slate-400 hover:bg-slate-800/50'
                }`}
              >
                <span className="text-[10px] font-medium opacity-80">{getWeekdayShort(d)}</span>
                <span className="mt-0.5 text-xs font-bold tabular-nums">{getDayNumber(d)}</span>
                <span
                  className={`mt-1 h-1 w-1 rounded-full ${
                    hasLogs
                      ? isSelected
                        ? 'bg-slate-950'
                        : 'bg-emerald-400'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Macro Summary Ring + Bars */}
      <MacroSummaryCard totals={totals} goal={goal} />

      {/* Quick Actions Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void handleQuickCopyYesterday()}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 ring-1 ring-slate-800 active:scale-[0.98] transition"
        >
          <Copy className="h-3.5 w-3.5 text-emerald-400" />
          Copiar día anterior
        </button>
        <button
          type="button"
          onClick={() => {
            setCopySourceDate(addDays(selectedDate, -1));
            setCopySlotFilter('ALL');
            setCopyModalOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-300 ring-1 ring-slate-800 active:scale-[0.98] transition"
        >
          <Calendar className="h-3.5 w-3.5 text-sky-400" />
          Otra fecha
        </button>
      </div>

      {/* Empty Demo Helper */}
      {meals.length === 0 && daily.length === 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-500/10 px-4 py-3 ring-1 ring-emerald-500/20">
          <div className="text-xs text-emerald-200">
            <p className="font-semibold">¿Quieres probar la app al instante?</p>
            <p className="text-emerald-300/75">Carga un día de ejemplo y 8 alimentos básicos.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              loadDemoData();
              onToast('Datos de ejemplo cargados');
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Demo
          </button>
        </div>
      )}

      {/* Meal Sections */}
      <div className="space-y-3">
        {MEAL_SLOTS.map((slot) => {
          const slotMeals = mealsBySlot[slot.code];
          const slotTotals = sumMacros(slotMeals);
          return (
            <section
              key={slot.code}
              className="rounded-3xl bg-slate-900/75 ring-1 ring-slate-800/90 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/60">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>{slot.label}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                      {slot.code}
                    </span>
                  </h3>
                  {slotMeals.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      <span className="font-semibold text-emerald-400">
                        {fmtKcal(slotTotals.kcal)} kcal
                      </span>{' '}
                      · P {fmtNum(slotTotals.p)}g · C {fmtNum(slotTotals.c)}g · G{' '}
                      {fmtNum(slotTotals.f)}g
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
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
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 ring-1 ring-slate-700 active:scale-95 transition"
                      title="Guardar todos los alimentos de esta toma como una comida compuesta"
                    >
                      <ChefHat className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Guardar combo</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onAddForSlot(slot.code)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25 active:scale-95 transition"
                    aria-label={`Añadir a ${slot.label}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {slotMeals.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onAddForSlot(slot.code)}
                  className="w-full px-4 py-3 text-left text-xs text-slate-500 hover:text-slate-300 transition"
                >
                  Sin registros — toca para añadir
                </button>
              ) : (
                <ul className="divide-y divide-slate-800/60">
                  {slotMeals.map((entry) => (
                    <li key={entry.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onEditMeal(entry)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-baseline gap-1.5">
                            <span className="truncate text-sm font-semibold text-slate-100">
                              {entry.name}
                            </span>
                            {entry.qty && (
                              <span className="shrink-0 text-xs font-medium text-slate-400">
                                ({entry.qty})
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums">
                            <span className="text-slate-500">{entry.time}</span>
                            <span className="text-sky-300">P {fmtNum(entry.p)}g</span>
                            <span className="text-amber-300">C {fmtNum(entry.c)}g</span>
                            <span className="text-rose-300">G {fmtNum(entry.f)}g</span>
                          </div>
                        </button>

                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className="text-sm font-bold text-white tabular-nums">
                            {fmtKcal(entry.kcal)}{' '}
                            <span className="text-[10px] font-normal text-slate-400">kcal</span>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                duplicateMealToDate(entry, todayISO);
                                onToast(
                                  selectedDate === todayISO
                                    ? 'Comida duplicada'
                                    : 'Duplicada en Hoy'
                                );
                              }}
                              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                              title={selectedDate === todayISO ? 'Duplicar' : 'Duplicar a Hoy'}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEntryToFavorites(entry)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-amber-400"
                              title="Guardar en favoritos"
                            >
                              <BookmarkPlus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteMeal(entry.id, entry.date);
                                onToast('Comida eliminada');
                              }}
                              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                              title="Eliminar"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCopyModalSubmit}
            className="w-full max-w-sm space-y-4 rounded-3xl bg-slate-900 p-5 ring-1 ring-slate-800 shadow-2xl"
          >
            <h3 className="text-base font-bold text-white">Copiar comidas a {formatDateHuman(selectedDate)}</h3>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Fecha de origen
              </label>
              <input
                type="date"
                required
                value={copySourceDate}
                onChange={(e) => setCopySourceDate(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Qué copiar</label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCopySlotFilter('ALL')}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    copySlotFilter === 'ALL'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Todo el día
                </button>
                {MEAL_SLOTS.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setCopySlotFilter(s.code)}
                    className={`rounded-xl py-2 text-xs font-semibold ${
                      copySlotFilter === s.code
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {s.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCopyModalOpen(false)}
                className="flex-1 rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950"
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
