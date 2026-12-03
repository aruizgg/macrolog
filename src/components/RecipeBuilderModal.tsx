import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Loader2, Plus, Trash2, X } from 'lucide-react';
import { FoodUnit, RecipeIngredient, RecipeItem } from '../types';
import { useApp } from '../context/AppContext';
import { computeRecipePerServing, fmtKcal, fmtNum, round1 } from '../lib/csv';
import { fetchProductByBarcode } from '../lib/openFoodFacts';
import { FoodSearchPanel, UnifiedFoodMatch } from './FoodSearchPanel';

const BarcodeScanner = lazy(() =>
  import('./BarcodeScanner').then((m) => ({ default: m.BarcodeScanner }))
);

interface RecipeBuilderModalProps {
  open: boolean;
  onClose: () => void;
  editingRecipe?: RecipeItem | null;
  initialName?: string;
  initialItems?: RecipeIngredient[];
  onSaved?: (recipe: RecipeItem) => void;
  onDelete?: (id: string) => void;
  onToast: (msg: string) => void;
}

export const RecipeBuilderModal: React.FC<RecipeBuilderModalProps> = ({
  open,
  onClose,
  editingRecipe,
  initialName = '',
  initialItems,
  onSaved,
  onDelete,
  onToast,
}) => {
  const { foods, addFood, addRecipe, updateRecipe } = useApp();

  const [name, setName] = useState('');
  const [servings, setServings] = useState('1');
  const [items, setItems] = useState<RecipeIngredient[]>([]);

  // Ingredient picker state
  const [pickerMode, setPickerMode] = useState<'search' | 'scanner' | 'manual'>('search');
  const [pickedMatch, setPickedMatch] = useState<UnifiedFoodMatch | null>(null);
  const [pickedAmount, setPickedAmount] = useState('100');
  const [saveMatchToFoods, setSaveMatchToFoods] = useState(false);

  // Scanner state
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Manual ingredient state
  const [mName, setMName] = useState('');
  const [mAmount, setMAmount] = useState('100');
  const [mUnit, setMUnit] = useState<FoodUnit>('g');
  const [mP, setMP] = useState('');
  const [mC, setMC] = useState('');
  const [mF, setMF] = useState('');
  const [mKcal, setMKcal] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingRecipe) {
      setName(editingRecipe.name);
      setServings(String(editingRecipe.servings));
      setItems(editingRecipe.items);
    } else {
      setName(initialName);
      setServings('1');
      setItems(initialItems ? [...initialItems] : []);
    }
    setPickerMode('search');
    setPickedMatch(null);
    setPickedAmount('100');
    setSaveMatchToFoods(false);
    setScanLoading(false);
    setScanError(null);
    setMName('');
    setMAmount('100');
    setMUnit('g');
    setMP('');
    setMC('');
    setMF('');
    setMKcal('');
  }, [open, editingRecipe, initialName, initialItems]);

  const parseNum = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };

  const servingsNum = Math.max(0.1, parseNum(servings) || 1);
  const perServingMacros = useMemo(
    () => computeRecipePerServing(items, servingsNum),
    [items, servingsNum]
  );

  if (!open) return null;

  const handleSelectMatch = (match: UnifiedFoodMatch) => {
    setPickedMatch(match);
    setPickedAmount(String(match.servingQty || match.ref));
    setSaveMatchToFoods(match.source === 'off');
    setPickerMode('search');
  };

  const handleAddPickedMatch = () => {
    if (!pickedMatch) return;
    const amt = parseNum(pickedAmount);
    if (amt <= 0) return;
    const factor = amt / (pickedMatch.ref || 100);

    let foodId = pickedMatch.foodId;
    if (pickedMatch.source !== 'favorite' && saveMatchToFoods) {
      const existing = foods.find(
        (f) =>
          (pickedMatch.barcode && f.barcode === pickedMatch.barcode) ||
          f.name.toLowerCase() === pickedMatch.name.toLowerCase()
      );
      if (existing) {
        foodId = existing.id;
      } else {
        const created = addFood({
          name: pickedMatch.name,
          unit: pickedMatch.unit,
          ref: pickedMatch.ref,
          kcal: pickedMatch.kcal,
          p: pickedMatch.p,
          c: pickedMatch.c,
          f: pickedMatch.f,
          barcode: pickedMatch.barcode,
        });
        foodId = created.id;
      }
    }

    setItems((prev) => [
      ...prev,
      {
        foodId,
        name: pickedMatch.name,
        amount: round1(amt),
        unit: pickedMatch.unit,
        kcal: Math.round(pickedMatch.kcal * factor),
        p: round1(pickedMatch.p * factor),
        c: round1(pickedMatch.c * factor),
        f: round1(pickedMatch.f * factor),
      },
    ]);
    setPickedMatch(null);
  };

  const handleBarcodeDetected = async (barcode: string) => {
    setScanError(null);
    setScanLoading(true);

    const clean = barcode.replace(/\D/g, '');
    const localMatch = foods.find((f) => f.barcode && f.barcode === clean);
    if (localMatch) {
      setScanLoading(false);
      handleSelectMatch({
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
        handleSelectMatch({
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

  const handleAddManualIngredient = () => {
    const cleanName = mName.trim();
    if (!cleanName) return;
    const amt = Math.max(0.1, parseNum(mAmount) || 1);
    const pVal = round1(parseNum(mP));
    const cVal = round1(parseNum(mC));
    const fVal = round1(parseNum(mF));
    const kcalRaw = parseNum(mKcal);
    const kcalVal = kcalRaw > 0 ? Math.round(kcalRaw) : Math.round(pVal * 4 + cVal * 4 + fVal * 9);

    setItems((prev) => [
      ...prev,
      {
        name: cleanName,
        amount: round1(amt),
        unit: mUnit,
        kcal: kcalVal,
        p: pVal,
        c: cVal,
        f: fVal,
      },
    ]);
    setMName('');
    setMAmount(mUnit === 'u' ? '1' : '100');
    setMP('');
    setMC('');
    setMF('');
    setMKcal('');
    setPickerMode('search');
  };

  const handleUpdateItemAmount = (index: number, newAmountStr: string) => {
    const newAmt = parseNum(newAmountStr);
    if (newAmt <= 0) return;
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== index) return it;
        const oldAmt = it.amount || 1;
        const scale = newAmt / oldAmt;
        return {
          ...it,
          amount: round1(newAmt),
          kcal: Math.round(it.kcal * scale),
          p: round1(it.p * scale),
          c: round1(it.c * scale),
          f: round1(it.f * scale),
        };
      })
    );
  };

  const handleSaveRecipe = () => {
    const cleanName = name.trim();
    if (!cleanName || items.length === 0) return;

    if (editingRecipe) {
      const updated: RecipeItem = {
        ...editingRecipe,
        name: cleanName,
        servings: servingsNum,
        ...perServingMacros,
        items,
      };
      updateRecipe(updated);
      onSaved?.(updated);
      onToast('Comida actualizada');
    } else {
      const created = addRecipe({
        name: cleanName,
        servings: servingsNum,
        items,
      });
      onSaved?.(created);
      onToast('Comida guardada');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl bg-zinc-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5">
          <h2 className="text-sm font-semibold text-white">
            {editingRecipe ? 'Editar comida' : 'Nueva comida'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-4 safe-bottom">
          {/* Name + Servings */}
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Nombre de la comida *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="col-span-2 rounded-xl bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-700"
            />
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0.5"
                inputMode="decimal"
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 px-3 py-2.5 pr-10 text-sm font-medium text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-zinc-500">
                rac.
              </span>
            </div>
          </div>

          {/* Live Macros Line */}
          <div className="flex items-center justify-between rounded-2xl bg-zinc-950/80 px-4 py-2.5 text-xs tabular-nums">
            <span className="text-sm font-semibold text-white">
              {fmtKcal(perServingMacros.kcal)}{' '}
              <span className="text-[11px] font-normal text-zinc-500">
                kcal{servingsNum > 1 ? '/rac.' : ''}
              </span>
            </span>
            <div className="flex gap-3 text-zinc-400">
              <span>
                P <strong className="text-sky-400">{fmtNum(perServingMacros.p)}</strong>
              </span>
              <span>
                C <strong className="text-amber-400">{fmtNum(perServingMacros.c)}</strong>
              </span>
              <span>
                G <strong className="text-rose-400">{fmtNum(perServingMacros.f)}</strong>
              </span>
            </div>
          </div>

          {/* Current Ingredients */}
          {items.length > 0 && (
            <ul className="divide-y divide-zinc-800/70 rounded-2xl bg-zinc-950/60 px-3">
              {items.map((it, idx) => (
                <li
                  key={`${it.name}-${idx}`}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-zinc-100">{it.name}</p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {fmtKcal(it.kcal)} kcal · P {fmtNum(it.p)} · C {fmtNum(it.c)} · G{' '}
                      {fmtNum(it.f)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      inputMode="decimal"
                      defaultValue={it.amount}
                      onBlur={(e) => handleUpdateItemAmount(idx, e.target.value)}
                      className="w-15 rounded-lg bg-zinc-900 px-2 py-1 text-right text-xs font-medium text-white focus:outline-none focus:ring-1 focus:ring-zinc-600"
                    />
                    <span className="w-5 text-[11px] text-zinc-500">{it.unit}</span>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-0.5 text-zinc-500 hover:text-rose-400"
                      aria-label="Quitar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Add Ingredient Area (Unified Search + Inline Scanner + Manual) */}
          <div className="space-y-3 rounded-2xl bg-zinc-950/50 p-3">
            {pickerMode !== 'search' && (
              <button
                type="button"
                onClick={() => setPickerMode('search')}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver al buscador
              </button>
            )}

            {pickerMode === 'search' &&
              (!pickedMatch ? (
                <FoodSearchPanel
                  foods={foods}
                  onSelect={handleSelectMatch}
                  onOpenScanner={() => setPickerMode('scanner')}
                  onOpenManual={() => setPickerMode('manual')}
                  compact
                  placeholder="Añadir ingrediente por nombre..."
                />
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="truncate text-xs font-medium text-white pr-2">
                      {pickedMatch.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickedMatch(null)}
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      Cambiar
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      inputMode="decimal"
                      autoFocus
                      value={pickedAmount}
                      onChange={(e) => setPickedAmount(e.target.value)}
                      className="flex-1 rounded-xl bg-zinc-900 px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                    />
                    <span className="text-xs text-zinc-400">{pickedMatch.unit}</span>
                    <button
                      type="button"
                      onClick={handleAddPickedMatch}
                      className="inline-flex items-center gap-1 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Añadir
                    </button>
                  </div>
                  {pickedMatch.source !== 'favorite' && (
                    <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveMatchToFoods}
                        onChange={(e) => setSaveMatchToFoods(e.target.checked)}
                        className="rounded accent-emerald-500"
                      />
                      Guardar también en favoritos
                    </label>
                  )}
                </div>
              ))}

            {pickerMode === 'scanner' && (
              <div className="space-y-2">
                <Suspense
                  fallback={
                    <div className="flex items-center justify-center gap-2 py-6 text-xs text-zinc-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cargando cámara...
                    </div>
                  }
                >
                  <BarcodeScanner onDetected={(code) => void handleBarcodeDetected(code)} />
                </Suspense>
                {scanLoading && (
                  <p className="text-center text-xs text-zinc-400">Buscando producto...</p>
                )}
                {scanError && <p className="text-xs text-rose-400">{scanError}</p>}
              </div>
            )}

            {pickerMode === 'manual' && (
              <div className="space-y-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Nombre del ingrediente"
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    className="flex-1 rounded-xl bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500"
                  />
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    inputMode="decimal"
                    value={mAmount}
                    onChange={(e) => setMAmount(e.target.value)}
                    className="w-16 rounded-xl bg-zinc-900 px-2 py-2 text-xs text-white"
                  />
                  <select
                    value={mUnit}
                    onChange={(e) => setMUnit(e.target.value as FoodUnit)}
                    className="rounded-xl bg-zinc-900 px-2 py-2 text-xs text-zinc-200"
                  >
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                    <option value="u">u</option>
                  </select>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="Prot"
                    value={mP}
                    onChange={(e) => setMP(e.target.value)}
                    className="rounded-xl bg-zinc-900 px-2.5 py-2 text-xs text-white placeholder-sky-400/60"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="Carb"
                    value={mC}
                    onChange={(e) => setMC(e.target.value)}
                    className="rounded-xl bg-zinc-900 px-2.5 py-2 text-xs text-white placeholder-amber-400/60"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="Gras"
                    value={mF}
                    onChange={(e) => setMF(e.target.value)}
                    className="rounded-xl bg-zinc-900 px-2.5 py-2 text-xs text-white placeholder-rose-400/60"
                  />
                  <input
                    type="number"
                    step="1"
                    min="0"
                    inputMode="numeric"
                    placeholder="Kcal"
                    value={mKcal}
                    onChange={(e) => setMKcal(e.target.value)}
                    className="rounded-xl bg-zinc-900 px-2.5 py-2 text-xs text-white placeholder-zinc-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAddManualIngredient}
                  disabled={!mName.trim()}
                  className="w-full rounded-xl bg-zinc-800 py-2 text-xs font-medium text-white disabled:opacity-40"
                >
                  Añadir ingrediente
                </button>
              </div>
            )}
          </div>

          {/* Primary Save */}
          <button
            type="button"
            onClick={handleSaveRecipe}
            disabled={!name.trim() || items.length === 0}
            className="w-full rounded-2xl bg-white py-3.5 text-sm font-semibold text-zinc-950 active:scale-[0.98] transition disabled:opacity-35"
          >
            {editingRecipe ? 'Guardar cambios' : 'Guardar comida'}
          </button>

          {editingRecipe && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(editingRecipe.id);
                onClose();
              }}
              className="w-full py-1 text-center text-xs text-rose-400 hover:text-rose-300"
            >
              Eliminar comida
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
