import React, { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { FoodItem, FoodUnit, RecipeItem } from '../types';
import { useApp } from '../context/AppContext';
import { fmtKcal, fmtNum, round1 } from '../lib/csv';
import { getDefaultMealSlotForTime, getNowTimeHHMM } from '../lib/date';
import { FoodSearchPanel, UnifiedFoodMatch } from './FoodSearchPanel';
import { RecipeBuilderModal } from './RecipeBuilderModal';

interface FoodsViewProps {
  onLogRecipe: (recipe: RecipeItem) => void;
  onToast: (msg: string) => void;
}

export const FoodsView: React.FC<FoodsViewProps> = ({ onLogRecipe, onToast }) => {
  const {
    foods,
    recipes,
    selectedDate,
    addFood,
    updateFood,
    deleteFood,
    deleteRecipe,
    addMeal,
  } = useApp();

  const [section, setSection] = useState<'recipes' | 'foods'>('recipes');
  const [query, setQuery] = useState('');

  // Single food modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FoodItem | null>(null);
  const [showAutofill, setShowAutofill] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<FoodUnit>('g');
  const [ref, setRef] = useState('100');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [barcode, setBarcode] = useState('');

  // Composite meal builder state
  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeItem | null>(null);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter(
      (item) => item.name.toLowerCase().includes(q) || item.barcode.includes(q)
    );
  }, [foods, query]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [recipes, query]);

  const openNewFood = () => {
    setEditing(null);
    setShowAutofill(false);
    setName('');
    setUnit('g');
    setRef('100');
    setKcal('');
    setP('');
    setC('');
    setF('');
    setBarcode('');
    setModalOpen(true);
  };

  const openEditFood = (item: FoodItem) => {
    setEditing(item);
    setShowAutofill(false);
    setName(item.name);
    setUnit(item.unit);
    setRef(String(item.ref));
    setKcal(String(item.kcal));
    setP(String(item.p));
    setC(String(item.c));
    setF(String(item.f));
    setBarcode(item.barcode);
    setModalOpen(true);
  };

  const num = (v: string) => {
    const parsed = Number(v.replace(',', '.'));
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  };

  const handleSubmitFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const pVal = round1(num(p));
    const cVal = round1(num(c));
    const fVal = round1(num(f));
    const kcalRaw = num(kcal);
    const kcalVal = kcalRaw > 0 ? Math.round(kcalRaw) : Math.round(pVal * 4 + cVal * 4 + fVal * 9);
    const refVal = Math.max(0.1, num(ref) || (unit === 'u' ? 1 : 100));

    if (editing) {
      updateFood({
        ...editing,
        name: name.trim(),
        unit,
        ref: refVal,
        kcal: kcalVal,
        p: pVal,
        c: cVal,
        f: fVal,
        barcode: barcode.trim(),
      });
      onToast('Alimento actualizado');
    } else {
      addFood({
        name: name.trim(),
        unit,
        ref: refVal,
        kcal: kcalVal,
        p: pVal,
        c: cVal,
        f: fVal,
        barcode: barcode.trim(),
      });
      onToast('Alimento guardado');
    }
    setModalOpen(false);
  };

  const handleQuickAddFood = (item: FoodItem) => {
    addMeal({
      date: selectedDate,
      time: getNowTimeHHMM(),
      meal: getDefaultMealSlotForTime(),
      name: item.name,
      qty: `${fmtNum(item.ref)}${item.unit}`,
      kcal: item.kcal,
      p: item.p,
      c: item.c,
      f: item.f,
    });
    onToast(`Añadido: ${item.name}`);
  };

  return (
    <div className="space-y-4">
      {/* Clean Underline Tabs + Single Add Button */}
      <div className="flex items-center justify-between border-b border-zinc-900">
        <div className="flex gap-5">
          <button
            type="button"
            onClick={() => setSection('recipes')}
            className={`pb-2.5 text-sm font-medium transition border-b-2 ${
              section === 'recipes'
                ? 'border-white text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Comidas <span className="text-xs text-zinc-500">{recipes.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('foods')}
            className={`pb-2.5 text-sm font-medium transition border-b-2 ${
              section === 'foods'
                ? 'border-white text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Alimentos <span className="text-xs text-zinc-500">{foods.length}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (section === 'recipes') {
              setEditingRecipe(null);
              setRecipeModalOpen(true);
            } else {
              openNewFood();
            }
          }}
          className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 active:scale-95 transition"
        >
          <Plus className="h-3.5 w-3.5" />
          Crear
        </button>
      </div>

      {/* Minimal Search */}
      {(section === 'recipes' ? recipes.length > 0 : foods.length > 0) && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            placeholder={section === 'recipes' ? 'Filtrar comidas...' : 'Filtrar alimentos...'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl bg-zinc-900/70 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-700"
          />
        </div>
      )}

      {/* COMPOSITE MEALS LIST */}
      {section === 'recipes' &&
        (filteredRecipes.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-zinc-400">
              {recipes.length === 0 ? 'Sin comidas guardadas' : 'Sin resultados'}
            </p>
            {recipes.length === 0 && (
              <p className="mx-auto max-w-xs text-xs text-zinc-500">
                Agrupa varios alimentos con tu propio nombre para añadirlos rápido y ajustar sus
                cantidades cuando quieras.
              </p>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-zinc-900">
            {filteredRecipes.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingRecipe(r);
                    setRecipeModalOpen(true);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm text-zinc-100">{r.name}</p>
                  <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                    {fmtKcal(r.kcal)} kcal · P {fmtNum(r.p)} · C {fmtNum(r.c)} · G {fmtNum(r.f)}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-600">
                    {r.items.map((it) => it.name).join(', ')}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onLogRecipe(r)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white active:scale-95 transition"
                  aria-label={`Añadir ${r.name}`}
                  title="Añadir al diario"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ))}

      {/* INDIVIDUAL FOODS LIST */}
      {section === 'foods' &&
        (filteredFoods.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm text-zinc-400">
              {foods.length === 0 ? 'Sin alimentos favoritos' : 'Sin resultados'}
            </p>
            {foods.length === 0 && (
              <p className="mx-auto max-w-xs text-xs text-zinc-500">
                Los alimentos que guardes como favoritos aparecerán primero al buscar.
              </p>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-zinc-900">
            {filteredFoods.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => openEditFood(item)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm text-zinc-100">{item.name}</p>
                  <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                    {fmtNum(item.ref)}
                    {item.unit} · {fmtKcal(item.kcal)} kcal · P {fmtNum(item.p)} · C{' '}
                    {fmtNum(item.c)} · G {fmtNum(item.f)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickAddFood(item)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white active:scale-95 transition"
                  aria-label={`Añadir ${item.name}`}
                  title="Añadir al diario"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ))}

      {/* Minimal Create / Edit Single Food Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-zinc-900 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                {editing ? 'Editar alimento' : 'Nuevo alimento'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitFood}
              className="max-h-[82dvh] overflow-y-auto space-y-3.5 px-4 pb-5 safe-bottom"
            >
              {!editing && (
                <div>
                  {!showAutofill ? (
                    <button
                      type="button"
                      onClick={() => setShowAutofill(true)}
                      className="text-xs text-emerald-400 hover:underline"
                    >
                      Buscar por nombre para autocompletar
                    </button>
                  ) : (
                    <div className="rounded-2xl bg-zinc-950/70 p-3 space-y-2">
                      <FoodSearchPanel
                        foods={foods}
                        includeFavorites={false}
                        compact
                        autoFocus
                        placeholder="Buscar alimento para autocompletar..."
                        onSelect={(match: UnifiedFoodMatch) => {
                          setName(match.name);
                          setUnit(match.unit);
                          setRef(String(match.ref));
                          setKcal(String(match.kcal));
                          setP(String(match.p));
                          setC(String(match.c));
                          setF(String(match.f));
                          setBarcode(match.barcode);
                          setShowAutofill(false);
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              <input
                type="text"
                required
                placeholder="Nombre *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />

              <div className="grid grid-cols-2 gap-2">
                <div className="grid grid-cols-3 gap-1">
                  {(['g', 'ml', 'u'] as FoodUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => {
                        setUnit(u);
                        if (u === 'u' && ref === '100') setRef('1');
                        if (u !== 'u' && ref === '1') setRef('100');
                      }}
                      className={`rounded-xl py-2 text-xs font-medium ${
                        unit === u ? 'bg-white text-zinc-950' : 'bg-zinc-950 text-zinc-400'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  inputMode="decimal"
                  placeholder="Porción ref."
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  className="rounded-xl bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-sky-400">Prot (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    value={p}
                    onChange={(e) => setP(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-amber-400">Carbos (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    value={c}
                    onChange={(e) => setC(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-rose-400">Grasas (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    value={f}
                    onChange={(e) => setF(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="1"
                  min="0"
                  inputMode="numeric"
                  placeholder="Kcal (auto)"
                  value={kcal}
                  onChange={(e) => setKcal(e.target.value)}
                  className="rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Código EAN (opc.)"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="rounded-xl bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-2xl bg-white py-3 text-sm font-semibold text-zinc-950 active:scale-[0.98]"
              >
                {editing ? 'Guardar cambios' : 'Guardar alimento'}
              </button>

              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    deleteFood(editing.id);
                    setModalOpen(false);
                    onToast('Alimento eliminado');
                  }}
                  className="w-full py-1 text-center text-xs text-rose-400 hover:text-rose-300"
                >
                  Eliminar alimento
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Composite Meal Builder Modal */}
      <RecipeBuilderModal
        open={recipeModalOpen}
        onClose={() => setRecipeModalOpen(false)}
        editingRecipe={editingRecipe}
        onDelete={(id) => {
          deleteRecipe(id);
          onToast('Comida eliminada');
        }}
        onToast={onToast}
      />
    </div>
  );
};
