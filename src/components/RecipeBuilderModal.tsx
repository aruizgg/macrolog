import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  ChefHat,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FoodItem, FoodUnit, RecipeIngredient, RecipeItem } from '../types';
import { useApp } from '../context/AppContext';
import { computeRecipePerServing, fmtKcal, fmtNum, round1 } from '../lib/csv';

interface RecipeBuilderModalProps {
  open: boolean;
  onClose: () => void;
  editingRecipe?: RecipeItem | null;
  initialName?: string;
  initialItems?: RecipeIngredient[];
  onSaved?: (recipe: RecipeItem) => void;
  onToast: (msg: string) => void;
}

export const RecipeBuilderModal: React.FC<RecipeBuilderModalProps> = ({
  open,
  onClose,
  editingRecipe,
  initialName = '',
  initialItems,
  onSaved,
  onToast,
}) => {
  const { foods, addFood, addRecipe, updateRecipe } = useApp();

  const [name, setName] = useState('');
  const [servings, setServings] = useState('1');
  const [items, setItems] = useState<RecipeIngredient[]>([]);

  // Ingredient picker state
  const [pickerTab, setPickerTab] = useState<'favorites' | 'manual'>('favorites');
  const [foodQuery, setFoodQuery] = useState('');
  const [pickedFood, setPickedFood] = useState<FoodItem | null>(null);
  const [pickedAmount, setPickedAmount] = useState('100');

  // Manual ingredient state
  const [mName, setMName] = useState('');
  const [mAmount, setMAmount] = useState('100');
  const [mUnit, setMUnit] = useState<FoodUnit>('g');
  const [mP, setMP] = useState('');
  const [mC, setMC] = useState('');
  const [mF, setMF] = useState('');
  const [mKcal, setMKcal] = useState('');
  const [saveManualToFoods, setSaveManualToFoods] = useState(false);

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
    setFoodQuery('');
    setPickedFood(null);
    setPickerTab(foods.length > 0 ? 'favorites' : 'manual');
    setMName('');
    setMAmount('100');
    setMUnit('g');
    setMP('');
    setMC('');
    setMF('');
    setMKcal('');
    setSaveManualToFoods(false);
  }, [open, editingRecipe, initialName, initialItems, foods.length]);

  const filteredFoods = useMemo(() => {
    const q = foodQuery.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter(
      (f) => f.name.toLowerCase().includes(q) || f.barcode.includes(q)
    );
  }, [foods, foodQuery]);

  const parseNum = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };

  const servingsNum = Math.max(0.1, parseNum(servings) || 1);
  const totalMacros = useMemo(() => computeRecipePerServing(items, 1), [items]);
  const perServingMacros = useMemo(
    () => computeRecipePerServing(items, servingsNum),
    [items, servingsNum]
  );

  if (!open) return null;

  const handleAddPickedFood = () => {
    if (!pickedFood) return;
    const amt = parseNum(pickedAmount);
    if (amt <= 0) return;
    const factor = amt / (pickedFood.ref || 100);
    setItems((prev) => [
      ...prev,
      {
        foodId: pickedFood.id,
        name: pickedFood.name,
        amount: round1(amt),
        unit: pickedFood.unit,
        kcal: Math.round(pickedFood.kcal * factor),
        p: round1(pickedFood.p * factor),
        c: round1(pickedFood.c * factor),
        f: round1(pickedFood.f * factor),
      },
    ]);
    setPickedFood(null);
    setFoodQuery('');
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

    let foodId: string | undefined;
    if (saveManualToFoods) {
      const saved = addFood({
        name: cleanName,
        unit: mUnit,
        ref: amt,
        kcal: kcalVal,
        p: pVal,
        c: cVal,
        f: fVal,
        barcode: '',
      });
      foodId = saved.id;
    }

    setItems((prev) => [
      ...prev,
      {
        foodId,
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
    setSaveManualToFoods(false);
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

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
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
      onToast(`Comida "${cleanName}" actualizada`);
    } else {
      const created = addRecipe({
        name: cleanName,
        servings: servingsNum,
        items,
      });
      onSaved?.(created);
      onToast(`Comida "${cleanName}" guardada en recipes.csv`);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs">
      <div className="flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 ring-1 ring-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              {editingRecipe ? 'Editar comida compuesta' : 'Nueva comida compuesta'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-slate-300"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSaveRecipe} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 safe-bottom">
          {/* Name + Servings */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Nombre de la comida *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Bol de avena proteica"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Raciones</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                inputMode="decimal"
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm font-bold text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Live Macro Summary */}
          <div className="rounded-2xl bg-slate-950 p-3 ring-1 ring-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300">
                {servingsNum > 1 ? `Macros por ración (de ${fmtNum(servingsNum)})` : 'Macros totales'}
              </span>
              {servingsNum > 1 && (
                <span className="tabular-nums text-slate-500">
                  Total receta: {fmtKcal(totalMacros.kcal)} kcal
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="text-[10px] uppercase text-slate-500">Kcal</p>
                <p className="text-base font-bold text-emerald-400 tabular-nums">
                  {fmtKcal(perServingMacros.kcal)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Prot</p>
                <p className="text-base font-bold text-sky-300 tabular-nums">
                  {fmtNum(perServingMacros.p)}g
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Carbos</p>
                <p className="text-base font-bold text-amber-300 tabular-nums">
                  {fmtNum(perServingMacros.c)}g
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Grasas</p>
                <p className="text-base font-bold text-rose-300 tabular-nums">
                  {fmtNum(perServingMacros.f)}g
                </p>
              </div>
            </div>
          </div>

          {/* Added Ingredients List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Ingredientes ({items.length})
              </h3>
            </div>

            {items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-800 px-3 py-4 text-center text-xs text-slate-500">
                Añade al menos un alimento abajo para componer tu comida.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {items.map((it, idx) => (
                  <li
                    key={`${it.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-slate-950/90 px-3 py-2 ring-1 ring-slate-800"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{it.name}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        <span className="text-emerald-400 font-semibold">
                          {fmtKcal(it.kcal)} kcal
                        </span>{' '}
                        · P {fmtNum(it.p)} · C {fmtNum(it.c)} · G {fmtNum(it.f)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        step="any"
                        min="0.1"
                        inputMode="decimal"
                        defaultValue={it.amount}
                        onBlur={(e) => handleUpdateItemAmount(idx, e.target.value)}
                        className="w-16 rounded-lg bg-slate-900 px-2 py-1 text-right text-xs font-semibold text-white ring-1 ring-slate-700 focus:outline-none focus:ring-emerald-500"
                      />
                      <span className="w-5 text-[11px] text-slate-400">{it.unit}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        aria-label="Quitar ingrediente"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Add Ingredient Section */}
          <div className="rounded-2xl bg-slate-950/70 p-3 ring-1 ring-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">Añadir ingrediente</span>
              <div className="flex rounded-lg bg-slate-900 p-0.5 ring-1 ring-slate-800">
                <button
                  type="button"
                  onClick={() => setPickerTab('favorites')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    pickerTab === 'favorites' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  Favoritos ({foods.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('manual')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    pickerTab === 'manual' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  Manual
                </button>
              </div>
            </div>

            {pickerTab === 'favorites' ? (
              !pickedFood ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Buscar alimento guardado..."
                      value={foodQuery}
                      onChange={(e) => setFoodQuery(e.target.value)}
                      className="w-full rounded-xl bg-slate-900 py-2 pl-8 pr-3 text-xs text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                    />
                  </div>
                  {filteredFoods.length === 0 ? (
                    <p className="py-2 text-center text-xs text-slate-500">
                      No hay alimentos favoritos. Cambia a "Manual" para añadir cualquiera.
                    </p>
                  ) : (
                    <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
                      {filteredFoods.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setPickedFood(f);
                            setPickedAmount(String(f.ref));
                          }}
                          className="flex w-full items-center justify-between rounded-xl bg-slate-900 px-3 py-2 text-left text-xs ring-1 ring-slate-800 hover:ring-emerald-500/50"
                        >
                          <span className="truncate font-medium text-white pr-2">{f.name}</span>
                          <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                            {fmtKcal(f.kcal)} kcal / {fmtNum(f.ref)}
                            {f.unit}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 rounded-xl bg-slate-900 p-3 ring-1 ring-emerald-500/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{pickedFood.name}</span>
                    <button
                      type="button"
                      onClick={() => setPickedFood(null)}
                      className="text-[11px] text-slate-400 hover:text-white"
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
                      value={pickedAmount}
                      onChange={(e) => setPickedAmount(e.target.value)}
                      className="flex-1 rounded-xl bg-slate-950 px-3 py-2 text-sm font-bold text-white ring-1 ring-slate-800"
                    />
                    <span className="text-xs font-semibold text-slate-400">{pickedFood.unit}</span>
                    <button
                      type="button"
                      onClick={handleAddPickedFood}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Añadir
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(pickedFood.unit === 'u' ? [0.5, 1, 2, 3] : [20, 50, 100, 150, 200]).map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setPickedAmount(String(preset))}
                          className="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          {preset}
                          {pickedFood.unit}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Nombre ingrediente"
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    className="col-span-2 rounded-xl bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 ring-1 ring-slate-800"
                  />
                  <div className="flex gap-1">
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      inputMode="decimal"
                      value={mAmount}
                      onChange={(e) => setMAmount(e.target.value)}
                      className="w-full rounded-xl bg-slate-900 px-2 py-2 text-xs text-white ring-1 ring-slate-800"
                    />
                    <select
                      value={mUnit}
                      onChange={(e) => setMUnit(e.target.value as FoodUnit)}
                      className="rounded-xl bg-slate-900 px-1.5 py-2 text-xs text-slate-200 ring-1 ring-slate-800"
                    >
                      <option value="g">g</option>
                      <option value="ml">ml</option>
                      <option value="u">u</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="Prot (g)"
                    value={mP}
                    onChange={(e) => setMP(e.target.value)}
                    className="rounded-xl bg-slate-900 px-2.5 py-2 text-xs text-white placeholder-sky-400/60 ring-1 ring-slate-800"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="Carb (g)"
                    value={mC}
                    onChange={(e) => setMC(e.target.value)}
                    className="rounded-xl bg-slate-900 px-2.5 py-2 text-xs text-white placeholder-amber-400/60 ring-1 ring-slate-800"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    placeholder="Gras (g)"
                    value={mF}
                    onChange={(e) => setMF(e.target.value)}
                    className="rounded-xl bg-slate-900 px-2.5 py-2 text-xs text-white placeholder-rose-400/60 ring-1 ring-slate-800"
                  />
                  <input
                    type="number"
                    step="1"
                    min="0"
                    inputMode="numeric"
                    placeholder="Kcal"
                    value={mKcal}
                    onChange={(e) => setMKcal(e.target.value)}
                    className="rounded-xl bg-slate-900 px-2.5 py-2 text-xs text-white placeholder-emerald-400/60 ring-1 ring-slate-800"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveManualToFoods}
                      onChange={(e) => setSaveManualToFoods(e.target.checked)}
                      className="rounded accent-emerald-500"
                    />
                    Guardar en favoritos
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setMKcal(
                          String(
                            Math.round(parseNum(mP) * 4 + parseNum(mC) * 4 + parseNum(mF) * 9)
                          )
                        )
                      }
                      className="rounded-lg bg-slate-800 px-2 py-1.5 text-[11px] text-emerald-400"
                      title="Calcular kcal"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleAddManualIngredient}
                      disabled={!mName.trim()}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Añadir
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Save Recipe Button */}
          <button
            type="submit"
            disabled={!name.trim() || items.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
            {editingRecipe ? 'Guardar cambios' : 'Guardar comida compuesta'}
          </button>
        </form>
      </div>
    </div>
  );
};
