import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calculator,
  Check,
  ChefHat,
  Loader2,
  Plus,
  ScanBarcode,
  Search,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import {
  FoodItem,
  MEAL_SLOTS,
  MealEntry,
  MealSlot,
  OpenFoodFactsProduct,
  RecipeItem,
} from '../types';
import { useApp } from '../context/AppContext';
import { fmtKcal, fmtNum, round1 } from '../lib/csv';
import { getDefaultMealSlotForTime, getNowTimeHHMM } from '../lib/date';
import { fetchProductByBarcode, searchProductsByName } from '../lib/openFoodFacts';
import { RecipeBuilderModal } from './RecipeBuilderModal';

const BarcodeScanner = lazy(() =>
  import('./BarcodeScanner').then((m) => ({ default: m.BarcodeScanner }))
);

type SheetMode = 'manual' | 'recipes' | 'favorites' | 'scanner';

interface AddMealSheetProps {
  open: boolean;
  onClose: () => void;
  defaultSlot?: MealSlot;
  editingMeal?: MealEntry | null;
  initialMode?: SheetMode;
  onToast: (msg: string) => void;
}

export const AddMealSheet: React.FC<AddMealSheetProps> = ({
  open,
  onClose,
  defaultSlot,
  editingMeal,
  initialMode = 'manual',
  onToast,
}) => {
  const { selectedDate, foods, recipes, addMeal, updateMeal, addFood, logRecipeToDate } = useApp();

  const [mode, setMode] = useState<SheetMode>(initialMode);
  const [slot, setSlot] = useState<MealSlot>(defaultSlot || getDefaultMealSlotForTime());
  const [time, setTime] = useState<string>(getNowTimeHHMM());

  // Manual form state
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);

  // Composite meals (recipes) state
  const [recipeQuery, setRecipeQuery] = useState('');
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeItem | null>(null);
  const [recipeServings, setRecipeServings] = useState('1');
  const [logAsSeparate, setLogAsSeparate] = useState(false);
  const [recipeBuilderOpen, setRecipeBuilderOpen] = useState(false);

  // Favorites state
  const [favQuery, setFavQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [favAmount, setFavAmount] = useState('100');

  // Scanner / Open Food Facts state
  const [offQuery, setOffQuery] = useState('');
  const [offLoading, setOffLoading] = useState(false);
  const [offError, setOffError] = useState<string | null>(null);
  const [offResults, setOffResults] = useState<OpenFoodFactsProduct[]>([]);
  const [pickedOff, setPickedOff] = useState<OpenFoodFactsProduct | null>(null);
  const [offGrams, setOffGrams] = useState('100');
  const [saveOffToFav, setSaveOffToFav] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (editingMeal) {
      setMode('manual');
      setSlot(editingMeal.meal);
      setTime(editingMeal.time);
      setName(editingMeal.name);
      setQty(editingMeal.qty);
      setKcal(String(editingMeal.kcal));
      setP(String(editingMeal.p));
      setC(String(editingMeal.c));
      setF(String(editingMeal.f));
      setSaveAsFavorite(false);
    } else {
      setMode(initialMode);
      setSlot(defaultSlot || getDefaultMealSlotForTime());
      setTime(getNowTimeHHMM());
      setName('');
      setQty('');
      setKcal('');
      setP('');
      setC('');
      setF('');
      setSaveAsFavorite(false);
      setSelectedFood(null);
      setFavQuery('');
      setSelectedRecipe(null);
      setRecipeQuery('');
      setRecipeServings('1');
      setLogAsSeparate(false);
      setPickedOff(null);
      setOffError(null);
      setOffResults([]);
    }
  }, [open, editingMeal, defaultSlot, initialMode]);

  const filteredRecipes = useMemo(() => {
    const q = recipeQuery.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [recipes, recipeQuery]);

  const filteredFoods = useMemo(() => {
    const q = favQuery.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter(
      (item) => item.name.toLowerCase().includes(q) || item.barcode.includes(q)
    );
  }, [foods, favQuery]);

  if (!open) return null;

  const parseNumInput = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };

  const handleAutoKcal = () => {
    const calc = Math.round(parseNumInput(p) * 4 + parseNumInput(c) * 4 + parseNumInput(f) * 9);
    setKcal(String(calc));
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const numP = round1(parseNumInput(p));
    const numC = round1(parseNumInput(c));
    const numF = round1(parseNumInput(f));
    const rawKcal = parseNumInput(kcal);
    const numKcal = rawKcal > 0 ? Math.round(rawKcal) : Math.round(numP * 4 + numC * 4 + numF * 9);

    if (editingMeal) {
      updateMeal({
        ...editingMeal,
        meal: slot,
        time: time || editingMeal.time,
        name: cleanName,
        qty: qty.trim(),
        kcal: numKcal,
        p: numP,
        c: numC,
        f: numF,
      });
      onToast('Comida actualizada');
    } else {
      addMeal({
        date: selectedDate,
        time: time || getNowTimeHHMM(),
        meal: slot,
        name: cleanName,
        qty: qty.trim(),
        kcal: numKcal,
        p: numP,
        c: numC,
        f: numF,
      });

      if (saveAsFavorite) {
        const qtyMatch = qty.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|ml|u)?$/i);
        const refVal = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) || 1 : 1;
        const unitRaw = (qtyMatch?.[2] || 'u').toLowerCase();
        const unit = unitRaw === 'g' || unitRaw === 'ml' ? unitRaw : 'u';
        addFood({
          name: cleanName,
          unit,
          ref: refVal,
          kcal: numKcal,
          p: numP,
          c: numC,
          f: numF,
          barcode: '',
        });
      }
      onToast(saveAsFavorite ? 'Comida añadida y guardada en favoritos' : 'Comida añadida');
    }
    onClose();
  };

  const handlePickFavorite = (food: FoodItem) => {
    setSelectedFood(food);
    setFavAmount(String(food.ref));
  };

  const handleLogFavorite = () => {
    if (!selectedFood) return;
    const amount = parseNumInput(favAmount);
    if (amount <= 0) return;
    const factor = amount / (selectedFood.ref || 100);

    addMeal({
      date: selectedDate,
      time: time || getNowTimeHHMM(),
      meal: slot,
      name: selectedFood.name,
      qty: `${fmtNum(amount)}${selectedFood.unit}`,
      kcal: Math.round(selectedFood.kcal * factor),
      p: round1(selectedFood.p * factor),
      c: round1(selectedFood.c * factor),
      f: round1(selectedFood.f * factor),
    });
    onToast(`Añadido: ${selectedFood.name}`);
    onClose();
  };

  const handleBarcodeDetected = async (barcode: string) => {
    setOffError(null);
    setOffLoading(true);
    setPickedOff(null);

    // Check local favorites first by barcode for instant offline match
    const localMatch = foods.find((item) => item.barcode && item.barcode === barcode.replace(/\D/g, ''));
    if (localMatch) {
      setOffLoading(false);
      setSelectedFood(localMatch);
      setFavAmount(String(localMatch.ref));
      setMode('favorites');
      onToast('Encontrado en tus favoritos');
      return;
    }

    try {
      const product = await fetchProductByBarcode(barcode);
      if (!product) {
        setOffError(`No se encontró el código ${barcode} en Open Food Facts.`);
      } else {
        setPickedOff(product);
        setOffGrams(String(product.servingQty || 100));
      }
    } catch (err) {
      setOffError(err instanceof Error ? err.message : 'Error consultando Open Food Facts');
    } finally {
      setOffLoading(false);
    }
  };

  const handleOffTextSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (offQuery.trim().length < 2) return;
    setOffError(null);
    setOffLoading(true);
    setPickedOff(null);
    try {
      const list = await searchProductsByName(offQuery);
      setOffResults(list);
      if (list.length === 0) {
        setOffError('Sin resultados en Open Food Facts.');
      }
    } catch (err) {
      setOffError(err instanceof Error ? err.message : 'Error en la búsqueda');
    } finally {
      setOffLoading(false);
    }
  };

  const handleLogOffProduct = () => {
    if (!pickedOff) return;
    const grams = parseNumInput(offGrams);
    if (grams <= 0) return;
    const factor = grams / 100;

    addMeal({
      date: selectedDate,
      time: time || getNowTimeHHMM(),
      meal: slot,
      name: pickedOff.name,
      qty: `${fmtNum(grams)}g`,
      kcal: Math.round(pickedOff.kcal100 * factor),
      p: round1(pickedOff.p100 * factor),
      c: round1(pickedOff.c100 * factor),
      f: round1(pickedOff.f100 * factor),
    });

    if (saveOffToFav) {
      const alreadyExists = foods.some(
        (item) =>
          (pickedOff.barcode && item.barcode === pickedOff.barcode) ||
          item.name.toLowerCase() === pickedOff.name.toLowerCase()
      );
      if (!alreadyExists) {
        addFood({
          name: pickedOff.name,
          unit: 'g',
          ref: 100,
          kcal: pickedOff.kcal100,
          p: pickedOff.p100,
          c: pickedOff.c100,
          f: pickedOff.f100,
          barcode: pickedOff.barcode,
        });
      }
    }

    onToast(`Añadido: ${pickedOff.name}`);
    onClose();
  };

  const handleLogRecipe = () => {
    if (!selectedRecipe) return;
    const count = parseNumInput(recipeServings);
    if (count <= 0) return;

    const addedCount = logRecipeToDate({
      recipe: selectedRecipe,
      servingsCount: count,
      dateISO: selectedDate,
      time: time || getNowTimeHHMM(),
      slot,
      asSeparateItems: logAsSeparate,
    });
    onToast(
      logAsSeparate
        ? `Añadidos ${addedCount} ingredientes de "${selectedRecipe.name}"`
        : `Añadida comida: ${selectedRecipe.name}`
    );
    onClose();
  };

  const recipePreview = selectedRecipe
    ? (() => {
        const count = parseNumInput(recipeServings);
        return {
          kcal: Math.round(selectedRecipe.kcal * count),
          p: round1(selectedRecipe.p * count),
          c: round1(selectedRecipe.c * count),
          f: round1(selectedRecipe.f * count),
        };
      })()
    : null;

  const favPreview = selectedFood
    ? (() => {
        const amt = parseNumInput(favAmount);
        const factor = amt / (selectedFood.ref || 100);
        return {
          kcal: Math.round(selectedFood.kcal * factor),
          p: round1(selectedFood.p * factor),
          c: round1(selectedFood.c * factor),
          f: round1(selectedFood.f * factor),
        };
      })()
    : null;

  const offPreview = pickedOff
    ? (() => {
        const amt = parseNumInput(offGrams);
        const factor = amt / 100;
        return {
          kcal: Math.round(pickedOff.kcal100 * factor),
          p: round1(pickedOff.p100 * factor),
          c: round1(pickedOff.c100 * factor),
          f: round1(pickedOff.f100 * factor),
        };
      })()
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 ring-1 ring-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <h2 className="text-base font-bold text-white">
            {editingMeal ? 'Editar comida' : 'Registrar comida'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-slate-300 active:scale-95"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs (hidden while editing an existing entry) */}
        {!editingMeal && (
          <div className="grid grid-cols-4 gap-1 border-b border-slate-800/80 bg-slate-950/60 p-2">
            {(
              [
                { id: 'manual', label: 'Manual', icon: Utensils },
                { id: 'recipes', label: 'Comidas', icon: ChefHat },
                { id: 'favorites', label: 'Alimentos', icon: Star },
                { id: 'scanner', label: 'Escáner', icon: ScanBarcode },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  mode === id
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Slot + Time shared selector */}
        <div className="flex items-center gap-2 border-b border-slate-800/60 px-4 py-2.5 bg-slate-900/50">
          <div className="grid flex-1 grid-cols-4 gap-1">
            {MEAL_SLOTS.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setSlot(s.code)}
                className={`rounded-lg py-1.5 text-xs font-medium transition ${
                  slot === s.code
                    ? 'bg-slate-100 text-slate-950 font-semibold'
                    : 'bg-slate-800/80 text-slate-400'
                }`}
              >
                {s.shortLabel}
              </button>
            ))}
          </div>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-22 rounded-lg bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-slate-700 focus:outline-none focus:ring-emerald-500"
          />
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 safe-bottom">
          {/* ---------- MANUAL ---------- */}
          {mode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Alimento o plato *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej. Pechuga de pollo"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">Cantidad</label>
                  <input
                    type="text"
                    placeholder="150g / 1u"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Macros */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-sky-300">Proteína (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={p}
                    onChange={(e) => setP(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-sky-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-amber-300">Carbos (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={c}
                    onChange={(e) => setC(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-amber-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-rose-300">Grasas (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={f}
                    onChange={(e) => setF(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-rose-400"
                  />
                </div>
              </div>

              {/* Calories with auto-calc */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-emerald-300">Calorías (kcal)</label>
                  <button
                    type="button"
                    onClick={handleAutoKcal}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:underline"
                  >
                    <Calculator className="h-3 w-3" />
                    Calcular (4P+4C+9G)
                  </button>
                </div>
                <input
                  type="number"
                  step="1"
                  min="0"
                  inputMode="numeric"
                  placeholder="Automático si lo dejas vacío"
                  value={kcal}
                  onChange={(e) => setKcal(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                />
              </div>

              {!editingMeal && (
                <label className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 px-3.5 py-2.5 ring-1 ring-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAsFavorite}
                    onChange={(e) => setSaveAsFavorite(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  <Bookmark className="h-4 w-4 text-emerald-400" />
                  <span className="text-xs text-slate-300">
                    Guardar también en favoritos (<code className="text-slate-400">foods.csv</code>)
                  </span>
                </label>
              )}

              <button
                type="submit"
                className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition"
              >
                {editingMeal ? 'Guardar cambios' : 'Añadir al diario'}
              </button>
            </form>
          )}

          {/* ---------- COMPOSITE MEALS (RECIPES) ---------- */}
          {mode === 'recipes' && (
            <div className="space-y-3">
              {!selectedRecipe ? (
                <>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        placeholder="Buscar comida compuesta..."
                        value={recipeQuery}
                        onChange={(e) => setRecipeQuery(e.target.value)}
                        className="w-full rounded-xl bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecipeBuilderOpen(true)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500/15 px-3 text-xs font-bold text-emerald-400 ring-1 ring-emerald-500/30 active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                      Crear
                    </button>
                  </div>

                  {filteredRecipes.length === 0 ? (
                    <div className="rounded-2xl bg-slate-950/60 p-6 text-center ring-1 ring-slate-800/80 space-y-2.5">
                      <p className="text-sm font-medium text-slate-300">
                        {recipes.length === 0
                          ? 'Aún no has creado comidas compuestas.'
                          : 'Ninguna comida coincide con la búsqueda.'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Crea una combinando varios alimentos con tu propio nombre para registrarla
                        en 1 toque.
                      </p>
                      {recipes.length === 0 && (
                        <button
                          type="button"
                          onClick={() => setRecipeBuilderOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
                        >
                          <ChefHat className="h-4 w-4" />
                          Crear comida compuesta
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredRecipes.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSelectedRecipe(r);
                            setRecipeServings('1');
                            setLogAsSeparate(false);
                          }}
                          className="flex w-full items-start justify-between gap-2 rounded-2xl bg-slate-950/80 px-3.5 py-3 text-left ring-1 ring-slate-800 hover:ring-emerald-500/50 active:scale-[0.99] transition"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">{r.name}</p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              1 ración · P {fmtNum(r.p)}g · C {fmtNum(r.c)}g · G {fmtNum(r.f)}g
                            </p>
                            <p className="mt-1 truncate text-[11px] text-slate-500">
                              {r.items.map((it) => it.name).join(' · ')}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-emerald-400 tabular-nums">
                            {fmtKcal(r.kcal)} kcal
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-slate-950 p-3.5 ring-1 ring-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{selectedRecipe.name}</p>
                        <p className="text-xs text-slate-400">
                          {selectedRecipe.items.length} ingredientes · {fmtKcal(selectedRecipe.kcal)}{' '}
                          kcal / ración
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedRecipe(null)}
                        className="text-xs font-medium text-emerald-400"
                      >
                        Cambiar
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {selectedRecipe.items.map((it, idx) => (
                        <span
                          key={`${it.name}-${idx}`}
                          className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] text-slate-400"
                        >
                          {it.name} ({fmtNum(it.amount)}
                          {it.unit})
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">
                      Número de raciones
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      inputMode="decimal"
                      value={recipeServings}
                      onChange={(e) => setRecipeServings(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 px-3.5 py-3 text-lg font-bold text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[0.5, 1, 1.5, 2].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setRecipeServings(String(preset))}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                            Number(recipeServings) === preset
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {preset} {preset === 1 ? 'ración' : 'raciones'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {recipePreview && (
                    <div className="grid grid-cols-4 gap-2 rounded-2xl bg-slate-950/90 p-3 text-center ring-1 ring-slate-800">
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Kcal</p>
                        <p className="text-base font-bold text-emerald-400 tabular-nums">
                          {fmtKcal(recipePreview.kcal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Prot</p>
                        <p className="text-base font-bold text-sky-300 tabular-nums">
                          {fmtNum(recipePreview.p)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Carbos</p>
                        <p className="text-base font-bold text-amber-300 tabular-nums">
                          {fmtNum(recipePreview.c)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Grasas</p>
                        <p className="text-base font-bold text-rose-300 tabular-nums">
                          {fmtNum(recipePreview.f)}g
                        </p>
                      </div>
                    </div>
                  )}

                  <label className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 px-3.5 py-2.5 ring-1 ring-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={logAsSeparate}
                      onChange={(e) => setLogAsSeparate(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                    <span className="text-xs text-slate-300">
                      Desglosar ingredientes por separado (sin marcar = 1 sola fila en el CSV)
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={handleLogRecipe}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 active:scale-[0.98] transition"
                  >
                    <Check className="h-4 w-4" />
                    Añadir al diario
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ---------- FAVORITES ---------- */}
          {mode === 'favorites' && (
            <div className="space-y-3">
              {!selectedFood ? (
                <>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Buscar en tus alimentos favoritos..."
                      value={favQuery}
                      onChange={(e) => setFavQuery(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 py-2.5 pl-9 pr-3.5 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                    />
                  </div>

                  {filteredFoods.length === 0 ? (
                    <div className="rounded-2xl bg-slate-950/60 p-6 text-center ring-1 ring-slate-800/80">
                      <p className="text-sm font-medium text-slate-300">
                        {foods.length === 0
                          ? 'Aún no tienes alimentos en favoritos.'
                          : 'Ningún alimento coincide con la búsqueda.'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Añade alimentos desde la pestaña Alimentos o marca "Guardar en favoritos".
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredFoods.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handlePickFavorite(item)}
                          className="flex w-full items-center justify-between rounded-2xl bg-slate-950/80 px-3.5 py-3 text-left ring-1 ring-slate-800 hover:ring-emerald-500/50 active:scale-[0.99] transition"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate text-sm font-semibold text-white">{item.name}</p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              Por {fmtNum(item.ref)}
                              {item.unit} · P {fmtNum(item.p)}g · C {fmtNum(item.c)}g · G{' '}
                              {fmtNum(item.f)}g
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-emerald-400 tabular-nums">
                            {fmtKcal(item.kcal)} kcal
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start justify-between rounded-2xl bg-slate-950 p-3.5 ring-1 ring-slate-800">
                    <div>
                      <p className="text-sm font-bold text-white">{selectedFood.name}</p>
                      <p className="text-xs text-slate-400">
                        Base: {fmtNum(selectedFood.ref)}
                        {selectedFood.unit} = {fmtKcal(selectedFood.kcal)} kcal
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFood(null)}
                      className="text-xs font-medium text-emerald-400"
                    >
                      Cambiar
                    </button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">
                      Cantidad ({selectedFood.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      inputMode="decimal"
                      value={favAmount}
                      onChange={(e) => setFavAmount(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 px-3.5 py-3 text-lg font-bold text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(selectedFood.unit === 'u'
                        ? [0.5, 1, 2, 3, 4]
                        : [30, 50, 100, 150, 200, 250]
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setFavAmount(String(preset))}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                            Number(favAmount) === preset
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {preset}
                          {selectedFood.unit}
                        </button>
                      ))}
                    </div>
                  </div>

                  {favPreview && (
                    <div className="grid grid-cols-4 gap-2 rounded-2xl bg-slate-950/90 p-3 text-center ring-1 ring-slate-800">
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Kcal</p>
                        <p className="text-base font-bold text-emerald-400 tabular-nums">
                          {fmtKcal(favPreview.kcal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Prot</p>
                        <p className="text-base font-bold text-sky-300 tabular-nums">
                          {fmtNum(favPreview.p)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Carbos</p>
                        <p className="text-base font-bold text-amber-300 tabular-nums">
                          {fmtNum(favPreview.c)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Grasas</p>
                        <p className="text-base font-bold text-rose-300 tabular-nums">
                          {fmtNum(favPreview.f)}g
                        </p>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleLogFavorite}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 active:scale-[0.98] transition"
                  >
                    <Check className="h-4 w-4" />
                    Añadir al diario
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ---------- SCANNER / OPEN FOOD FACTS ---------- */}
          {mode === 'scanner' && (
            <div className="space-y-4">
              {!pickedOff ? (
                <>
                  <Suspense
                    fallback={
                      <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-950 py-8 text-xs text-slate-400 ring-1 ring-slate-800">
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                        Cargando escáner...
                      </div>
                    }
                  >
                    <BarcodeScanner onDetected={(code) => void handleBarcodeDetected(code)} />
                  </Suspense>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-800" />
                    <span className="mx-3 shrink text-[11px] uppercase tracking-wider text-slate-500">
                      o buscar por nombre
                    </span>
                    <div className="flex-grow border-t border-slate-800" />
                  </div>

                  <form onSubmit={handleOffTextSearch} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Buscar en Open Food Facts (ej. yogur hacendado)"
                      value={offQuery}
                      onChange={(e) => setOffQuery(e.target.value)}
                      className="flex-1 rounded-xl bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={offLoading}
                      className="rounded-xl bg-slate-800 px-3.5 text-sm font-semibold text-white ring-1 ring-slate-700 active:scale-95"
                    >
                      Buscar
                    </button>
                  </form>

                  {offLoading && (
                    <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                      Consultando Open Food Facts...
                    </div>
                  )}

                  {offError && (
                    <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/20">
                      {offError}
                    </p>
                  )}

                  {offResults.length > 0 && (
                    <div className="space-y-2">
                      {offResults.map((prod) => (
                        <button
                          key={`${prod.barcode}-${prod.name}`}
                          type="button"
                          onClick={() => {
                            setPickedOff(prod);
                            setOffGrams(String(prod.servingQty || 100));
                          }}
                          className="flex w-full items-center gap-3 rounded-2xl bg-slate-950/90 p-3 text-left ring-1 ring-slate-800 hover:ring-emerald-500/50"
                        >
                          {prod.imageUrl ? (
                            <img
                              src={prod.imageUrl}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-lg object-cover bg-slate-800"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-500">
                              <ScanBarcode className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">{prod.name}</p>
                            <p className="text-xs text-slate-400">
                              100g: {prod.kcal100} kcal · P {fmtNum(prod.p100)} · C{' '}
                              {fmtNum(prod.c100)} · G {fmtNum(prod.f100)}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-2xl bg-slate-950 p-3.5 ring-1 ring-slate-800">
                    {pickedOff.imageUrl && (
                      <img
                        src={pickedOff.imageUrl}
                        alt=""
                        className="h-14 w-14 shrink-0 rounded-xl object-cover bg-slate-800"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white">{pickedOff.name}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Por 100g: {pickedOff.kcal100} kcal · P {fmtNum(pickedOff.p100)}g · C{' '}
                        {fmtNum(pickedOff.c100)}g · G {fmtNum(pickedOff.f100)}g
                      </p>
                      {pickedOff.barcode && (
                        <p className="mt-0.5 text-[11px] font-mono text-slate-500">
                          EAN: {pickedOff.barcode}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPickedOff(null)}
                      className="text-xs font-medium text-emerald-400"
                    >
                      Volver
                    </button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">
                      Cantidad (gramos)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      inputMode="decimal"
                      value={offGrams}
                      onChange={(e) => setOffGrams(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 px-3.5 py-3 text-lg font-bold text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[30, 50, 100, 125, 150, 200].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setOffGrams(String(g))}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            Number(offGrams) === g
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {g}g
                        </button>
                      ))}
                      {pickedOff.servingQty && (
                        <button
                          type="button"
                          onClick={() => setOffGrams(String(pickedOff.servingQty))}
                          className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/30"
                        >
                          Ración ({pickedOff.servingQty}g)
                        </button>
                      )}
                    </div>
                  </div>

                  {offPreview && (
                    <div className="grid grid-cols-4 gap-2 rounded-2xl bg-slate-950 p-3 text-center ring-1 ring-slate-800">
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Kcal</p>
                        <p className="text-base font-bold text-emerald-400 tabular-nums">
                          {fmtKcal(offPreview.kcal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Prot</p>
                        <p className="text-base font-bold text-sky-300 tabular-nums">
                          {fmtNum(offPreview.p)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Carbos</p>
                        <p className="text-base font-bold text-amber-300 tabular-nums">
                          {fmtNum(offPreview.c)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Grasas</p>
                        <p className="text-base font-bold text-rose-300 tabular-nums">
                          {fmtNum(offPreview.f)}g
                        </p>
                      </div>
                    </div>
                  )}

                  <label className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 px-3.5 py-2.5 ring-1 ring-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveOffToFav}
                      onChange={(e) => setSaveOffToFav(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                    <span className="text-xs text-slate-300">
                      Guardar producto en favoritos (con código de barras)
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={handleLogOffProduct}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 active:scale-[0.98] transition"
                  >
                    <Check className="h-4 w-4" />
                    Añadir al diario
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Inline Composite Meal Builder */}
      <RecipeBuilderModal
        open={recipeBuilderOpen}
        onClose={() => setRecipeBuilderOpen(false)}
        onSaved={(created) => {
          setSelectedRecipe(created);
          setRecipeServings('1');
          setMode('recipes');
        }}
        onToast={onToast}
      />
    </div>
  );
};
