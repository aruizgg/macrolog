import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calculator,
  Check,
  ChefHat,
  Loader2,
  Plus,
  RotateCcw,
  ScanBarcode,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { MEAL_SLOTS, MealEntry, MealSlot, RecipeIngredient, RecipeItem } from '../types';
import { useApp } from '../context/AppContext';
import { computeRecipePerServing, fmtKcal, fmtNum, round1 } from '../lib/csv';
import { getDefaultMealSlotForTime, getNowTimeHHMM } from '../lib/date';
import { fetchProductByBarcode } from '../lib/openFoodFacts';
import { FoodSearchPanel, UnifiedFoodMatch } from './FoodSearchPanel';
import { RecipeBuilderModal } from './RecipeBuilderModal';

const BarcodeScanner = lazy(() =>
  import('./BarcodeScanner').then((m) => ({ default: m.BarcodeScanner }))
);

export type AddMealSheetMode = 'search' | 'recipes' | 'scanner' | 'manual';

interface EditableRecipeIngredient {
  base: RecipeIngredient;
  amountText: string;
}

interface AddMealSheetProps {
  open: boolean;
  onClose: () => void;
  defaultSlot?: MealSlot;
  editingMeal?: MealEntry | null;
  initialMode?: AddMealSheetMode;
  initialRecipe?: RecipeItem | null;
  onToast: (msg: string) => void;
}

export const AddMealSheet: React.FC<AddMealSheetProps> = ({
  open,
  onClose,
  defaultSlot,
  editingMeal,
  initialMode = 'search',
  initialRecipe = null,
  onToast,
}) => {
  const { selectedDate, foods, recipes, addMeal, updateMeal, addFood, logRecipeToDate } = useApp();

  const [mode, setMode] = useState<AddMealSheetMode>(initialMode);
  const [slot, setSlot] = useState<MealSlot>(defaultSlot || getDefaultMealSlotForTime());
  const [time, setTime] = useState<string>(getNowTimeHHMM());

  // Unified search / scanned item selection
  const [pickedMatch, setPickedMatch] = useState<UnifiedFoodMatch | null>(null);
  const [pickedAmount, setPickedAmount] = useState('100');
  const [saveMatchToFav, setSaveMatchToFav] = useState(true);

  // Scanner state
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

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
  const [recipeDraftItems, setRecipeDraftItems] = useState<EditableRecipeIngredient[]>([]);
  const [recipeCustomized, setRecipeCustomized] = useState(false);
  const [logAsSeparate, setLogAsSeparate] = useState(false);
  const [recipeBuilderOpen, setRecipeBuilderOpen] = useState(false);

  const buildDraftItems = (recipe: RecipeItem, servingsCount: number): EditableRecipeIngredient[] => {
    const scale = servingsCount / (recipe.servings || 1);
    return recipe.items.map((it) => ({
      base: it,
      amountText: fmtNum(it.amount * scale),
    }));
  };

  const selectRecipeForLogging = (recipe: RecipeItem, servingsCount = 1) => {
    setSelectedRecipe(recipe);
    setRecipeServings(String(servingsCount));
    setRecipeDraftItems(buildDraftItems(recipe, servingsCount));
    setRecipeCustomized(false);
    setLogAsSeparate(false);
  };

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
      setPickedMatch(null);
      setPickedAmount('100');
      setSaveMatchToFav(true);
      setScanLoading(false);
      setScanError(null);
      setName('');
      setQty('');
      setKcal('');
      setP('');
      setC('');
      setF('');
      setSaveAsFavorite(false);
      setRecipeQuery('');
      if (initialRecipe) {
        setMode('recipes');
        selectRecipeForLogging(initialRecipe, 1);
      } else {
        setSelectedRecipe(null);
        setRecipeServings('1');
        setRecipeDraftItems([]);
        setRecipeCustomized(false);
        setLogAsSeparate(false);
      }
    }
  }, [open, editingMeal, defaultSlot, initialMode, initialRecipe]);

  const filteredRecipes = useMemo(() => {
    const q = recipeQuery.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [recipes, recipeQuery]);

  if (!open) return null;

  const parseNumInput = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };

  const handleSelectUnifiedMatch = (match: UnifiedFoodMatch) => {
    setPickedMatch(match);
    setPickedAmount(String(match.servingQty || match.ref));
    setSaveMatchToFav(match.source === 'off');
  };

  const handleLogUnifiedMatch = () => {
    if (!pickedMatch) return;
    const amount = parseNumInput(pickedAmount);
    if (amount <= 0) return;
    const factor = amount / (pickedMatch.ref || 100);

    addMeal({
      date: selectedDate,
      time: time || getNowTimeHHMM(),
      meal: slot,
      name: pickedMatch.name,
      qty: `${fmtNum(amount)}${pickedMatch.unit}`,
      kcal: Math.round(pickedMatch.kcal * factor),
      p: round1(pickedMatch.p * factor),
      c: round1(pickedMatch.c * factor),
      f: round1(pickedMatch.f * factor),
    });

    if (pickedMatch.source !== 'favorite' && saveMatchToFav) {
      const exists = foods.some(
        (item) =>
          (pickedMatch.barcode && item.barcode === pickedMatch.barcode) ||
          item.name.toLowerCase() === pickedMatch.name.toLowerCase()
      );
      if (!exists) {
        addFood({
          name: pickedMatch.name,
          unit: pickedMatch.unit,
          ref: pickedMatch.ref,
          kcal: pickedMatch.kcal,
          p: pickedMatch.p,
          c: pickedMatch.c,
          f: pickedMatch.f,
          barcode: pickedMatch.barcode,
        });
      }
    }

    onToast(`Añadido: ${pickedMatch.name}`);
    onClose();
  };

  const handleBarcodeDetected = async (barcode: string) => {
    setScanError(null);
    setScanLoading(true);

    const clean = barcode.replace(/\D/g, '');
    const localMatch = foods.find((item) => item.barcode && item.barcode === clean);
    if (localMatch) {
      setScanLoading(false);
      handleSelectUnifiedMatch({
        source: 'favorite',
        foodId: localMatch.id,
        name: localMatch.name,
        unit: localMatch.unit,
        ref: localMatch.ref,
        kcal: localMatch.kcal,
        p: localMatch.p,
        c: localMatch.c,
        f: localMatch.f,
        barcode: localMatch.barcode,
      });
      setMode('search');
      onToast('Encontrado en tus favoritos');
      return;
    }

    try {
      const product = await fetchProductByBarcode(barcode);
      if (!product) {
        setScanError(`No se encontró el código ${barcode} en Open Food Facts.`);
      } else {
        handleSelectUnifiedMatch({
          source: 'off',
          name: product.name,
          unit: 'g',
          ref: 100,
          kcal: product.kcal100,
          p: product.p100,
          c: product.c100,
          f: product.f100,
          barcode: product.barcode,
          servingQty: product.servingQty,
          imageUrl: product.imageUrl,
        });
        setMode('search');
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Error consultando Open Food Facts');
    } finally {
      setScanLoading(false);
    }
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

  const scaledDraftIngredients = useMemo<RecipeIngredient[]>(() => {
    return recipeDraftItems.map(({ base, amountText }) => {
      const amt = parseNumInput(amountText);
      const baseAmt = base.amount > 0 ? base.amount : 1;
      const factor = amt / baseAmt;
      return {
        ...base,
        amount: round1(amt),
        kcal: Math.round(base.kcal * factor),
        p: round1(base.p * factor),
        c: round1(base.c * factor),
        f: round1(base.f * factor),
      };
    });
  }, [recipeDraftItems]);

  const handleRecipeServingsChange = (value: string) => {
    setRecipeServings(value);
    const count = parseNumInput(value);
    if (selectedRecipe && count > 0) {
      setRecipeDraftItems(buildDraftItems(selectedRecipe, count));
      setRecipeCustomized(false);
    }
  };

  const handleDraftAmountChange = (index: number, nextValue: string) => {
    setRecipeDraftItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, amountText: nextValue } : row))
    );
    setRecipeCustomized(true);
  };

  const handleLogRecipe = () => {
    if (!selectedRecipe) return;
    const count = Math.max(0.1, parseNumInput(recipeServings) || 1);
    const activeItems = scaledDraftIngredients.filter((it) => it.amount > 0);
    if (selectedRecipe.items.length > 0 && activeItems.length === 0) {
      onToast('Deja al menos un ingrediente con cantidad mayor a 0');
      return;
    }

    const addedCount = logRecipeToDate({
      recipe: selectedRecipe,
      servingsCount: count,
      dateISO: selectedDate,
      time: time || getNowTimeHHMM(),
      slot,
      asSeparateItems: logAsSeparate,
      customItems: selectedRecipe.items.length > 0 ? activeItems : undefined,
    });
    if (addedCount > 0) {
      onToast(
        logAsSeparate
          ? `Añadidos ${addedCount} ingredientes de "${selectedRecipe.name}"`
          : `Añadida comida: ${selectedRecipe.name}`
      );
      onClose();
    }
  };

  const matchPreview = pickedMatch
    ? (() => {
        const amt = parseNumInput(pickedAmount);
        const factor = amt / (pickedMatch.ref || 100);
        return {
          kcal: Math.round(pickedMatch.kcal * factor),
          p: round1(pickedMatch.p * factor),
          c: round1(pickedMatch.c * factor),
          f: round1(pickedMatch.f * factor),
        };
      })()
    : null;

  const recipePreview = selectedRecipe
    ? selectedRecipe.items.length > 0
      ? computeRecipePerServing(scaledDraftIngredients, 1)
      : (() => {
          const count = parseNumInput(recipeServings);
          return {
            kcal: Math.round(selectedRecipe.kcal * count),
            p: round1(selectedRecipe.p * count),
            c: round1(selectedRecipe.c * count),
            f: round1(selectedRecipe.f * count),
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
                { id: 'search', label: 'Buscar', icon: Search },
                { id: 'recipes', label: 'Comidas', icon: ChefHat },
                { id: 'scanner', label: 'Escáner', icon: ScanBarcode },
                { id: 'manual', label: 'Manual', icon: Utensils },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  if (id !== 'search') setPickedMatch(null);
                }}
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
          {/* ---------- UNIFIED SEARCH (Favorites + Basic Spanish Foods + OFF) ---------- */}
          {mode === 'search' && (
            <div className="space-y-4">
              {!pickedMatch ? (
                <FoodSearchPanel
                  foods={foods}
                  onSelect={handleSelectUnifiedMatch}
                  autoFocus
                  placeholder="Buscar por nombre (ej. pollo, avena, yogur hacendado...)"
                />
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-2xl bg-slate-950 p-3.5 ring-1 ring-slate-800">
                    {pickedMatch.imageUrl && (
                      <img
                        src={pickedMatch.imageUrl}
                        alt=""
                        className="h-14 w-14 shrink-0 rounded-xl object-cover bg-slate-800"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white">{pickedMatch.name}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Base ({fmtNum(pickedMatch.ref)}
                        {pickedMatch.unit}): {fmtKcal(pickedMatch.kcal)} kcal · P{' '}
                        {fmtNum(pickedMatch.p)}g · C {fmtNum(pickedMatch.c)}g · G{' '}
                        {fmtNum(pickedMatch.f)}g
                      </p>
                      {pickedMatch.barcode && (
                        <p className="mt-0.5 text-[11px] font-mono text-slate-500">
                          EAN: {pickedMatch.barcode}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPickedMatch(null)}
                      className="shrink-0 text-xs font-medium text-emerald-400"
                    >
                      Cambiar
                    </button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">
                      Cantidad ({pickedMatch.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      inputMode="decimal"
                      value={pickedAmount}
                      onChange={(e) => setPickedAmount(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 px-3.5 py-3 text-lg font-bold text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(pickedMatch.unit === 'u'
                        ? [0.5, 1, 2, 3, 4]
                        : [30, 50, 100, 150, 200, 250]
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setPickedAmount(String(preset))}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                            Number(pickedAmount) === preset
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {preset}
                          {pickedMatch.unit}
                        </button>
                      ))}
                      {pickedMatch.servingQty && (
                        <button
                          type="button"
                          onClick={() => setPickedAmount(String(pickedMatch.servingQty))}
                          className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/30"
                        >
                          Ración ({pickedMatch.servingQty}g)
                        </button>
                      )}
                    </div>
                  </div>

                  {matchPreview && (
                    <div className="grid grid-cols-4 gap-2 rounded-2xl bg-slate-950/90 p-3 text-center ring-1 ring-slate-800">
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Kcal</p>
                        <p className="text-base font-bold text-emerald-400 tabular-nums">
                          {fmtKcal(matchPreview.kcal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Prot</p>
                        <p className="text-base font-bold text-sky-300 tabular-nums">
                          {fmtNum(matchPreview.p)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Carbos</p>
                        <p className="text-base font-bold text-amber-300 tabular-nums">
                          {fmtNum(matchPreview.c)}g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">Grasas</p>
                        <p className="text-base font-bold text-rose-300 tabular-nums">
                          {fmtNum(matchPreview.f)}g
                        </p>
                      </div>
                    </div>
                  )}

                  {pickedMatch.source !== 'favorite' && (
                    <label className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 px-3.5 py-2.5 ring-1 ring-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveMatchToFav}
                        onChange={(e) => setSaveMatchToFav(e.target.checked)}
                        className="h-4 w-4 rounded accent-emerald-500"
                      />
                      <span className="text-xs text-slate-300">
                        Guardar también en tus favoritos (<code className="text-slate-400">foods.csv</code>)
                      </span>
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={handleLogUnifiedMatch}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 active:scale-[0.98] transition"
                  >
                    <Check className="h-4 w-4" />
                    Añadir al diario
                  </button>
                </div>
              )}
            </div>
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
                          onClick={() => selectRecipeForLogging(r, 1)}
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
                  <div className="rounded-2xl bg-slate-950 p-3.5 ring-1 ring-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{selectedRecipe.name}</p>
                        <p className="text-xs text-slate-400">
                          {selectedRecipe.items.length} ingredientes · {fmtKcal(selectedRecipe.kcal)}{' '}
                          kcal / ración base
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
                  </div>

                  {/* Servings multiplier */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">
                      Escalar por raciones
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.25"
                        min="0.25"
                        inputMode="decimal"
                        value={recipeServings}
                        onChange={(e) => handleRecipeServingsChange(e.target.value)}
                        className="w-24 rounded-xl bg-slate-950 px-3 py-2 text-sm font-bold text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                      />
                      <div className="flex flex-1 flex-wrap gap-1.5">
                        {[0.5, 1, 1.5, 2].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleRecipeServingsChange(String(preset))}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                              !recipeCustomized && Number(recipeServings) === preset
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {preset}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Editable Ingredients List */}
                  {recipeDraftItems.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-300">
                          Ajustar cantidades de ingredientes
                        </span>
                        {recipeCustomized && (
                          <button
                            type="button"
                            onClick={() =>
                              selectRecipeForLogging(
                                selectedRecipe,
                                Math.max(0.25, parseNumInput(recipeServings) || 1)
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:underline"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Restablecer
                          </button>
                        )}
                      </div>

                      <ul className="space-y-1.5">
                        {recipeDraftItems.map((row, idx) => {
                          const scaled = scaledDraftIngredients[idx];
                          const isZero = !scaled || scaled.amount <= 0;
                          return (
                            <li
                              key={`${row.base.name}-${idx}`}
                              className={`flex items-center justify-between gap-2 rounded-2xl bg-slate-950/90 px-3 py-2 ring-1 transition ${
                                isZero
                                  ? 'ring-slate-800/50 opacity-50'
                                  : 'ring-slate-800'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-white">
                                  {row.base.name}
                                </p>
                                <p className="text-[11px] text-slate-400 tabular-nums">
                                  <span className="font-semibold text-emerald-400">
                                    {fmtKcal(scaled?.kcal || 0)} kcal
                                  </span>{' '}
                                  · P {fmtNum(scaled?.p || 0)} · C {fmtNum(scaled?.c || 0)} · G{' '}
                                  {fmtNum(scaled?.f || 0)}
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  inputMode="decimal"
                                  value={row.amountText}
                                  onChange={(e) => handleDraftAmountChange(idx, e.target.value)}
                                  className="w-18 rounded-xl bg-slate-900 px-2.5 py-1.5 text-right text-xs font-bold text-white ring-1 ring-slate-700 focus:outline-none focus:ring-emerald-500"
                                  aria-label={`Cantidad de ${row.base.name}`}
                                />
                                <span className="w-5 text-[11px] font-medium text-slate-400">
                                  {row.base.unit}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDraftAmountChange(idx, isZero ? fmtNum(row.base.amount) : '0')
                                  }
                                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                                  title={isZero ? 'Restaurar ingrediente' : 'Omitir esta vez'}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      <p className="text-[11px] text-slate-500">
                        Los cambios solo aplican a este registro y no modifican tu comida guardada.
                      </p>
                    </div>
                  )}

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

          {/* ---------- SCANNER ---------- */}
          {mode === 'scanner' && (
            <div className="space-y-3">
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

              {scanLoading && (
                <div className="flex items-center justify-center gap-2 py-3 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  Consultando Open Food Facts...
                </div>
              )}

              {scanError && (
                <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/20">
                  {scanError}
                </p>
              )}
            </div>
          )}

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
                    className="w-full rounded-xl bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                  />
                </div>
              </div>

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
        </div>
      </div>

      {/* Inline Composite Meal Builder */}
      <RecipeBuilderModal
        open={recipeBuilderOpen}
        onClose={() => setRecipeBuilderOpen(false)}
        onSaved={(created) => {
          selectRecipeForLogging(created, 1);
          setMode('recipes');
        }}
        onToast={onToast}
      />
    </div>
  );
};
