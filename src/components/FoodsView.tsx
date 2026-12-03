import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X, ScanBarcode, Calculator } from 'lucide-react';
import { FoodItem, FoodUnit } from '../types';
import { useApp } from '../context/AppContext';
import { fmtKcal, fmtNum, round1 } from '../lib/csv';
import { getDefaultMealSlotForTime, getNowTimeHHMM } from '../lib/date';

interface FoodsViewProps {
  onToast: (msg: string) => void;
}

export const FoodsView: React.FC<FoodsViewProps> = ({ onToast }) => {
  const { foods, selectedDate, addFood, updateFood, deleteFood, addMeal } = useApp();

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FoodItem | null>(null);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState<FoodUnit>('g');
  const [ref, setRef] = useState('100');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [barcode, setBarcode] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter(
      (item) => item.name.toLowerCase().includes(q) || item.barcode.includes(q)
    );
  }, [foods, query]);

  const openNew = () => {
    setEditing(null);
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

  const openEdit = (item: FoodItem) => {
    setEditing(item);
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

  const handleSubmit = (e: React.FormEvent) => {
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
      onToast('Alimento guardado en foods.csv');
    }
    setModalOpen(false);
  };

  const handleQuickAdd = (item: FoodItem) => {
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
    onToast(`Añadido ${item.name} (${fmtNum(item.ref)}${item.unit})`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Alimentos favoritos</h2>
          <p className="text-xs text-slate-400">
            Catálogo reutilizable guardado en <code className="text-emerald-400">foods.csv</code>
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 active:scale-95 transition"
        >
          <Plus className="h-4 w-4" />
          Nuevo
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          placeholder="Buscar por nombre o código de barras..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-2xl bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-slate-900/70 p-8 text-center ring-1 ring-slate-800">
          <p className="text-sm font-semibold text-slate-300">
            {foods.length === 0 ? 'Tu biblioteca está vacía' : 'Sin coincidencias'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Guarda tus alimentos frecuentes para registrar comidas en 2 toques.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/80 px-4 py-3 ring-1 ring-slate-800"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-white">{item.name}</p>
                  {item.barcode && <ScanBarcode className="h-3.5 w-3.5 shrink-0 text-slate-500" />}
                </div>
                <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                  {fmtNum(item.ref)}
                  {item.unit} ·{' '}
                  <span className="font-semibold text-emerald-400">{fmtKcal(item.kcal)} kcal</span>{' '}
                  · <span className="text-sky-300">P {fmtNum(item.p)}</span> ·{' '}
                  <span className="text-amber-300">C {fmtNum(item.c)}</span> ·{' '}
                  <span className="text-rose-300">G {fmtNum(item.f)}</span>
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleQuickAdd(item)}
                  className="rounded-xl bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-400 ring-1 ring-emerald-500/25 active:scale-95"
                  title="Añadir ración base al día seleccionado"
                >
                  + Añadir
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Editar"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteFood(item.id);
                    onToast('Alimento eliminado');
                  }}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                  aria-label="Eliminar"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-slate-900 ring-1 ring-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
              <h3 className="text-base font-bold text-white">
                {editing ? 'Editar alimento' : 'Nuevo alimento favorito'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 p-4 safe-bottom">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">Nombre *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej. Pechuga de pollo"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 px-3.5 py-2.5 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">Unidad</label>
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
                        className={`rounded-xl py-2 text-xs font-bold ${
                          unit === u
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-950 text-slate-300 ring-1 ring-slate-800'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Porción ref. ({unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    inputMode="decimal"
                    value={ref}
                    onChange={(e) => setRef(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-sky-300">Prot (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    value={p}
                    onChange={(e) => setP(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-amber-300">Carbos (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    value={c}
                    onChange={(e) => setC(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-rose-300">Grasas (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    value={f}
                    onChange={(e) => setF(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium text-emerald-300">Kcal</label>
                    <button
                      type="button"
                      onClick={() =>
                        setKcal(String(Math.round(num(p) * 4 + num(c) * 4 + num(f) * 9)))
                      }
                      className="inline-flex items-center gap-0.5 text-[10px] text-emerald-400"
                    >
                      <Calculator className="h-3 w-3" /> Auto
                    </button>
                  </div>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    inputMode="numeric"
                    placeholder="Auto"
                    value={kcal}
                    onChange={(e) => setKcal(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Código barras (opc.)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="EAN-13"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 px-3 py-2.5 text-sm text-white ring-1 ring-slate-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-2xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 active:scale-[0.98]"
              >
                {editing ? 'Guardar cambios' : 'Guardar alimento'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
