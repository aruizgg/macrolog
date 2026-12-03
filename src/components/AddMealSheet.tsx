import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Loader2, RotateCcw, X } from 'lucide-react';
import { MEAL_SLOTS, MealEntry, MealSlot, RecipeIngredient, RecipeItem } from '../types';
import { useApp } from '../context/AppContext';
import { computeRecipePerServing, fmtKcal, fmtNum, round1 } from '../lib/csv';
import { getDefaultMealSlotForTime, getNowTimeHHMM, getTodayISO } from '../lib/date';
import { fetchProductByBarcode } from '../lib/openFoodFacts';
import { FoodSearchPanel, UnifiedFoodMatch } from './FoodSearchPanel';

const BarcodeScanner = lazy(() =>
  import('./BarcodeScanner').then((m) => ({ default: m.BarcodeScanner }))
);

export type AddMealSheetMode = 'search' | 'scanner' | 'manual';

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
  const {
    selectedDate,
    foods,
    recipes,
    addMeal,
    updateMeal,
    deleteMeal,
    duplicateMealToDate,
    addFood,
    logRecipeToDate,
  } = useApp();

  const [mode, setMode] = useState<AddMealSheetMode>(initialMode);
  const [slot, setSlot] = useState<MealSlot>(defaultSlot || getDefaultMealSlotForTime());
  const [time, setTime] = useState<string>(getNowTimeHHMM());

  // Selected food from search or barcode
  const [pickedMatch, setPickedMatch] = useState<UnifiedFoodMatch | null>(null);
  const [pickedAmount, setPickedAmount] = useState('100');
  const [saveMatchToFav, setSaveMatchToFav] = useState(false);

  // Selected composite meal
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeItem | null>(null);
  const [recipeServings, setRecipeServings] = useState('1');
  const [recipeDraftItems, setRecipeDraftItems] = useState<EditableRecipeIngredient[]>([]);
  const [recipeCustomized, setRecipeCustomized] = useState(false);
  const [logAsSeparate, setLogAsSeparate] = useState(false);

  // Scanner state
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Manual / Edit state
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);

  const parseNumInput = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };

  const buildDraftItems = (recipe: RecipeItem, servingsCount: number): EditableRecipeIngredient[] => {
    const scale = servingsCount / (recipe.servings || 1);
    return recipe.items.map((it) => ({
      base: it,
      amountText: fmtNum(it.amount * scale),
    }));
  };

  const selectRecipeForLogging = (recipe: RecipeItem, servingsCount = 1) => {
    setPickedMatch(null);
    setSelectedRecipe(recipe);
    setRecipeServings(String(servingsCount));
    setRecipeDraftItems(buildDraftItems(recipe, servingsCount));
    setRecipeCustomized(false);
    setLogAsSeparate(false);
    setMode('search');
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
      setPickedMatch(null);
      setSelectedRecipe(null);
    } else {
      setMode(initialMode);
      setSlot(defaultSlot || getDefaultMealSlotForTime());
      setTime(getNowTimeHHMM());
      setPickedMatch(null);
      setPickedAmount('100');
      setSaveMatchToFav(false);
      setScanLoading(false);
      setScanError(null);
      setName('');
      setQty('');
      setKcal('');
      setP('');
      setC('');
      setF('');
      setSaveAsFavorite(false);
      if (initialRecipe) {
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

  if (!open) return null;

  const handleSelectUnifiedMatch = (match: UnifiedFoodMatch) => {
    setSelectedRecipe(null);
    setPickedMatch(match);
    setPickedAmount(String(match.servingQty || match.ref));
    setSaveMatchToFav(match.source === 'off');
    setMode('search');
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
      return;
    }

    try {
      const product = await fetchProductByBarcode(barcode);
      if (!product) {
        setScanError(`No se encontró el código ${barcode}.`);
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
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Error consultando producto');
    } finally {
      setScanLoading(false);
    }
  };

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
      onToast('Deja al menos un ingrediente');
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
      onToast(`Añadido: ${selectedRecipe.name}`);
      onClose();
    }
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
      onToast('Guardado');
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
      onToast('Añadido');
    }
    onClose();
  };

  const handleSaveEditingToFavorites = () => {
    if (!editingMeal) return;
    const exists = foods.some((item) => item.name.toLowerCase() === editingMeal.name.toLowerCase());
    if (exists) {
      onToast('Ya está en favoritos');
      return;
    }
    const qtyMatch = editingMeal.qty.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|ml|u)?$/i);
    const refVal = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) || 1 : 1;
    const unitRaw = (qtyMatch?.[2] || 'u').toLowerCase();
    const unit = unitRaw === 'g' || unitRaw === 'ml' ? unitRaw : 'u';
    addFood({
      name: editingMeal.name,
      unit,
      ref: refVal,
      kcal: editingMeal.kcal,
      p: editingMeal.p,
      c: editingMeal.c,
      f: editingMeal.f,
      barcode: '',
    });
    onToast('Guardado en favoritos');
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

  const isSubView = !editingMeal && (Boolean(pickedMatch) || Boolean(selectedRecipe) || mode !== 'search');

  const headerTitle = editingMeal
    ? 'Editar'
    : pickedMatch
    ? pickedMatch.name
    : selectedRecipe
    ? selectedRecipe.name
    : mode === 'scanner'
    ? 'Escanear'
    : mode === 'manual'
    ? 'Entrada manual'
    : 'Añadir';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs">
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl bg-zinc-900 shadow-2xl overflow-hidden">
        {/* Clean Header */}
        <div className="flex items-center justify-between px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            {isSubView && (
              <button
                type="button"
                onClick={() => {
                  setPickedMatch(null);
                  setSelectedRecipe(null);
                  setMode('search');
                }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-white"
                aria-label="Volver"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="truncate text-sm font-semibold text-white">{headerTitle}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Compact Slot Pills */}
        <div className="grid grid-cols-4 gap-1 px-4 pb-3">
          {MEAL_SLOTS.map((s) => (
            <button
              key={s.code}
              type="button"
              onClick={() => setSlot(s.code)}
              className={`rounded-full py-1.5 text-xs font-medium transition ${
                slot === s.code ? 'bg-white text-zinc-950' : 'bg-zinc-950/70 text-zinc-400'
              }`}
            >
              {s.shortLabel}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-5 safe-bottom">
          {/* 1. UNIFIED SEARCH (default) */}
          {mode === 'search' && !pickedMatch && !selectedRecipe && (
            <FoodSearchPanel
              foods={foods}
              recipes={recipes}
              onSelect={handleSelectUnifiedMatch}
              onSelectRecipe={(r) => selectRecipeForLogging(r, 1)}
              onOpenScanner={() => setMode('scanner')}
              onOpenManual={() => setMode('manual')}
              autoFocus
            />
          )}

          {/* 2. QUANTITY PICKER FOR A SINGLE FOOD */}
          {mode === 'search' && pickedMatch && (
            <div className="space-y-5 pt-1">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    inputMode="decimal"
                    autoFocus
                    value={pickedAmount}
                    onChange={(e) => setPickedAmount(e.target.value)}
                    className="flex-1 rounded-xl bg-zinc-950 px-3.5 py-3 text-xl font-semibold text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                  />
                  <span className="text-sm text-zinc-400">{pickedMatch.unit}</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(pickedMatch.unit === 'u'
                    ? [0.5, 1, 2, 3]
                    : [30, 50, 100, 150, 200]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPickedAmount(String(preset))}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        Number(pickedAmount) === preset
                          ? 'bg-white text-zinc-950'
                          : 'bg-zinc-800 text-zinc-300'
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
                      className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-medium text-emerald-400"
                    >
                      Ración ({pickedMatch.servingQty}g)
                    </button>
                  )}
                </div>
              </div>

              {matchPreview && (
                <div className="flex items-center justify-between rounded-2xl bg-zinc-950/80 px-4 py-3 text-xs tabular-nums">
                  <span className="text-base font-semibold text-white">
                    {fmtKcal(matchPreview.kcal)}{' '}
                    <span className="text-xs font-normal text-zinc-500">kcal</span>
                  </span>
                  <div className="flex gap-3 text-zinc-400">
                    <span>
                      P <strong className="text-sky-400">{fmtNum(matchPreview.p)}</strong>
                    </span>
                    <span>
                      C <strong className="text-amber-400">{fmtNum(matchPreview.c)}</strong>
                    </span>
                    <span>
                      G <strong className="text-rose-400">{fmtNum(matchPreview.f)}</strong>
                    </span>
                  </div>
                </div>
              )}

              {pickedMatch.source !== 'favorite' && (
                <label className="flex items-center gap-2.5 text-xs text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveMatchToFav}
                    onChange={(e) => setSaveMatchToFav(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  <span>Guardar en favoritos</span>
                </label>
              )}

              <button
                type="button"
                onClick={handleLogUnifiedMatch}
                className="w-full rounded-2xl bg-white py-3.5 text-sm font-semibold text-zinc-950 active:scale-[0.98] transition"
              >
                Añadir
              </button>
            </div>
          )}

          {/* 3. COMPOSITE MEAL WITH EDITABLE INGREDIENT AMOUNTS */}
          {mode === 'search' && selectedRecipe && (
            <div className="space-y-4 pt-1">
              {/* Servings quick scale */}
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  inputMode="decimal"
                  value={recipeServings}
                  onChange={(e) => handleRecipeServingsChange(e.target.value)}
                  className="w-20 rounded-xl bg-zinc-950 px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                />
                <div className="flex flex-1 gap-1.5">
                  {[0.5, 1, 1.5, 2].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleRecipeServingsChange(String(preset))}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                        !recipeCustomized && Number(recipeServings) === preset
                          ? 'bg-white text-zinc-950'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {preset}x
                    </button>
                  ))}
                </div>
                {recipeCustomized && (
                  <button
                    type="button"
                    onClick={() =>
                      selectRecipeForLogging(
                        selectedRecipe,
                        Math.max(0.25, parseNumInput(recipeServings) || 1)
                      )
                    }
                    className="p-1.5 text-zinc-400 hover:text-white"
                    title="Restablecer cantidades"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Editable Ingredients */}
              {recipeDraftItems.length > 0 && (
                <ul className="divide-y divide-zinc-800/70 rounded-2xl bg-zinc-950/70 px-3">
                  {recipeDraftItems.map((row, idx) => {
                    const scaled = scaledDraftIngredients[idx];
                    const isZero = !scaled || scaled.amount <= 0;
                    return (
                      <li
                        key={`${row.base.name}-${idx}`}
                        className={`flex items-center justify-between gap-2 py-2.5 ${
                          isZero ? 'opacity-40' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs text-zinc-100">{row.base.name}</p>
                          <p className="text-[11px] text-zinc-500 tabular-nums">
                            {fmtKcal(scaled?.kcal || 0)} kcal · P {fmtNum(scaled?.p || 0)} · C{' '}
                            {fmtNum(scaled?.c || 0)} · G {fmtNum(scaled?.f || 0)}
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
                            className="w-16 rounded-lg bg-zinc-900 px-2 py-1 text-right text-xs font-medium text-white focus:outline-none focus:ring-1 focus:ring-zinc-600"
                            aria-label={`Cantidad de ${row.base.name}`}
                          />
                          <span className="w-5 text-[11px] text-zinc-500">{row.base.unit}</span>
                          <button
                            type="button"
                            onClick={() =>
                              handleDraftAmountChange(idx, isZero ? fmtNum(row.base.amount) : '0')
                            }
                            className="p-0.5 text-zinc-500 hover:text-rose-400"
                            title={isZero ? 'Restaurar' : 'Omitir'}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {recipePreview && (
                <div className="flex items-center justify-between rounded-2xl bg-zinc-950/80 px-4 py-3 text-xs tabular-nums">
                  <span className="text-base font-semibold text-white">
                    {fmtKcal(recipePreview.kcal)}{' '}
                    <span className="text-xs font-normal text-zinc-500">kcal</span>
                  </span>
                  <div className="flex gap-3 text-zinc-400">
                    <span>
                      P <strong className="text-sky-400">{fmtNum(recipePreview.p)}</strong>
                    </span>
                    <span>
                      C <strong className="text-amber-400">{fmtNum(recipePreview.c)}</strong>
                    </span>
                    <span>
                      G <strong className="text-rose-400">{fmtNum(recipePreview.f)}</strong>
                    </span>
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2.5 text-xs text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={logAsSeparate}
                  onChange={(e) => setLogAsSeparate(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-500"
                />
                <span>Desglosar ingredientes por separado</span>
              </label>

              <button
                type="button"
                onClick={handleLogRecipe}
                className="w-full rounded-2xl bg-white py-3.5 text-sm font-semibold text-zinc-950 active:scale-[0.98] transition"
              >
                Añadir
              </button>
            </div>
          )}

          {/* 4. SCANNER */}
          {mode === 'scanner' && (
            <div className="space-y-3 pt-1">
              <Suspense
                fallback={
                  <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cargando cámara...
                  </div>
                }
              >
                <BarcodeScanner onDetected={(code) => void handleBarcodeDetected(code)} />
              </Suspense>

              {scanLoading && (
                <div className="flex items-center justify-center gap-2 py-2 text-xs text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Buscando producto...
                </div>
              )}

              {scanError && <p className="text-xs text-rose-400">{scanError}</p>}
            </div>
          )}

          {/* 5. MANUAL / EDIT */}
          {mode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-3.5 pt-1">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  autoFocus={!editingMeal}
                  placeholder="Nombre *"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="col-span-2 rounded-xl bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-700"
                />
                <input
                  type="text"
                  placeholder="150g / 1u"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-700"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-sky-400">Proteína (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={p}
                    onChange={(e) => setP(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-amber-400">Carbos (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={c}
                    onChange={(e) => setC(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-rose-400">Grasas (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={f}
                    onChange={(e) => setF(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Calorías (auto si vacío)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    inputMode="numeric"
                    placeholder="Auto"
                    value={kcal}
                    onChange={(e) => setKcal(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 px-3 py-2.5 text-sm font-medium text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
                  />
                </div>
                {editingMeal && (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Hora</label>
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                    />
                  </div>
                )}
              </div>

              {!editingMeal && (
                <label className="flex items-center gap-2.5 text-xs text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAsFavorite}
                    onChange={(e) => setSaveAsFavorite(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  <span>Guardar en favoritos</span>
                </label>
              )}

              <button
                type="submit"
                className="w-full rounded-2xl bg-white py-3.5 text-sm font-semibold text-zinc-950 active:scale-[0.98] transition"
              >
                {editingMeal ? 'Guardar' : 'Añadir'}
              </button>

              {/* Secondary Edit Actions (moved off the main Today list) */}
              {editingMeal && (
                <div className="flex items-center justify-between pt-2 text-xs">
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        duplicateMealToDate(editingMeal, getTodayISO());
                        onToast('Duplicado');
                        onClose();
                      }}
                      className="text-zinc-400 hover:text-white"
                    >
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEditingToFavorites}
                      className="text-zinc-400 hover:text-white"
                    >
                      A favoritos
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      deleteMeal(editingMeal.id, editingMeal.date);
                      onToast('Eliminado');
                      onClose();
                    }}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
