import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, ScanBarcode, Search, X } from 'lucide-react';
import { FoodItem, FoodUnit, RecipeItem } from '../types';
import { fmtKcal, fmtNum } from '../lib/csv';
import { normalizeSearchText, searchGenericFoods } from '../lib/genericFoods';
import { searchProductsByName } from '../lib/openFoodFacts';

export interface UnifiedFoodMatch {
  source: 'favorite' | 'generic' | 'off';
  foodId?: string;
  name: string;
  unit: FoodUnit;
  ref: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  barcode: string;
  servingQty?: number;
  imageUrl?: string;
}

interface FoodSearchPanelProps {
  foods: FoodItem[];
  recipes?: RecipeItem[];
  onSelect: (match: UnifiedFoodMatch) => void;
  onSelectRecipe?: (recipe: RecipeItem) => void;
  onOpenScanner?: () => void;
  onOpenManual?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  includeFavorites?: boolean;
  compact?: boolean;
}

export const FoodSearchPanel: React.FC<FoodSearchPanelProps> = ({
  foods,
  recipes,
  onSelect,
  onSelectRecipe,
  onOpenScanner,
  onOpenManual,
  placeholder = 'Buscar alimento o comida...',
  autoFocus = false,
  includeFavorites = true,
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [offLoading, setOffLoading] = useState(false);
  const [offError, setOffError] = useState<string | null>(null);
  const [offMatches, setOffMatches] = useState<UnifiedFoodMatch[]>([]);
  const [offSearchedQuery, setOffSearchedQuery] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const normQuery = useMemo(() => normalizeSearchText(query), [query]);

  // 0. Saved composite meals
  const recipeMatches = useMemo<RecipeItem[]>(() => {
    if (!recipes || !onSelectRecipe) return [];
    const tokens = normQuery ? normQuery.split(' ').filter(Boolean) : [];
    if (tokens.length === 0) return recipes;
    return recipes.filter((r) => {
      const hay = `${normalizeSearchText(r.name)} ${r.items.map((i) => normalizeSearchText(i.name)).join(' ')}`;
      return tokens.every((t) => hay.includes(t));
    });
  }, [recipes, onSelectRecipe, normQuery]);

  // 1. Instant favorites search (accent-insensitive)
  const favoriteMatches = useMemo<UnifiedFoodMatch[]>(() => {
    if (!includeFavorites) return [];
    const tokens = normQuery ? normQuery.split(' ').filter(Boolean) : [];
    const list =
      tokens.length === 0
        ? foods
        : foods.filter((f) => {
            const hay = `${normalizeSearchText(f.name)} ${f.barcode}`;
            return tokens.every((t) => hay.includes(t));
          });
    return list.map((f) => ({
      source: 'favorite',
      foodId: f.id,
      name: f.name,
      unit: f.unit,
      ref: f.ref,
      kcal: f.kcal,
      p: f.p,
      c: f.c,
      f: f.f,
      barcode: f.barcode,
    }));
  }, [foods, includeFavorites, normQuery]);

  // 2. Instant offline Spanish basic foods search
  const genericMatches = useMemo<UnifiedFoodMatch[]>(() => {
    if (!normQuery) return [];
    const favNames = new Set(favoriteMatches.map((f) => normalizeSearchText(f.name)));
    return searchGenericFoods(query, compact ? 8 : 12)
      .filter((g) => !favNames.has(normalizeSearchText(g.name)))
      .map((g) => ({
        source: 'generic',
        name: g.name,
        unit: g.unit,
        ref: g.ref,
        kcal: g.kcal,
        p: g.p,
        c: g.c,
        f: g.f,
        barcode: '',
      }));
  }, [query, normQuery, favoriteMatches, compact]);

  // 3. Debounced Open Food Facts search
  const runOffSearch = async (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setOffLoading(true);
    setOffError(null);

    try {
      const results = await searchProductsByName(clean, controller.signal);
      if (controller.signal.aborted) return;
      setOffSearchedQuery(clean);
      setOffMatches(
        results.map((prod) => ({
          source: 'off',
          name: prod.name,
          unit: 'g',
          ref: 100,
          kcal: prod.kcal100,
          p: prod.p100,
          c: prod.c100,
          f: prod.f100,
          barcode: prod.barcode,
          servingQty: prod.servingQty,
          imageUrl: prod.imageUrl,
        }))
      );
    } catch (err) {
      if (controller.signal.aborted) return;
      setOffError(err instanceof Error ? err.message : 'Error consultando Open Food Facts');
    } finally {
      if (!controller.signal.aborted) {
        setOffLoading(false);
      }
    }
  };

  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 3) {
      if (abortRef.current) abortRef.current.abort();
      setOffMatches([]);
      setOffError(null);
      setOffLoading(false);
      setOffSearchedQuery('');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const timer = window.setTimeout(() => {
      void runOffSearch(clean);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const renderMatchRow = (m: UnifiedFoodMatch, idx: number) => (
    <button
      key={`${m.source}-${m.foodId || m.barcode || m.name}-${idx}`}
      type="button"
      onClick={() => onSelect(m)}
      className={`flex w-full items-center justify-between gap-3 rounded-xl text-left hover:bg-zinc-800/70 active:bg-zinc-800 transition ${
        compact ? 'px-2.5 py-2' : 'px-2.5 py-2.5'
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className={`truncate text-zinc-100 ${compact ? 'text-xs font-medium' : 'text-sm'}`}>
          {m.name}
        </p>
        <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
          {fmtNum(m.ref)}
          {m.unit} · P {fmtNum(m.p)} · C {fmtNum(m.c)} · G {fmtNum(m.f)}
        </p>
      </div>
      <span className="shrink-0 text-xs font-medium text-zinc-300 tabular-nums">
        {fmtKcal(m.kcal)}
      </span>
    </button>
  );

  const listMaxHeight = compact ? 'max-h-56' : '';

  return (
    <div className="space-y-3">
      {/* Unified Search Input with Inline Barcode Button */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            autoFocus={autoFocus}
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim().length >= 2) {
                e.preventDefault();
                void runOffSearch(query);
              }
            }}
            className={`w-full rounded-xl bg-zinc-950 pl-9 text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-700 ${
              query ? 'pr-8' : 'pr-3'
            } ${compact ? 'py-2 text-xs' : 'py-2.5 text-sm'}`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {onOpenScanner && (
          <button
            type="button"
            onClick={onOpenScanner}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-zinc-300 hover:text-white active:scale-95 transition ${
              compact ? 'h-8 w-8' : 'h-10 w-10'
            }`}
            title="Escanear código de barras"
            aria-label="Escanear código de barras"
          >
            <ScanBarcode className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Results */}
      <div className={`space-y-4 overflow-y-auto ${listMaxHeight}`}>
        {/* 1. Favorites first */}
        {favoriteMatches.length > 0 && (
          <div className="space-y-1">
            <p className="px-2.5 text-[11px] font-medium text-zinc-500">Favoritos</p>
            <div>{favoriteMatches.map(renderMatchRow)}</div>
          </div>
        )}

        {/* 2. Saved Composite Meals */}
        {recipeMatches.length > 0 && onSelectRecipe && (
          <div className="space-y-1">
            <p className="px-2.5 text-[11px] font-medium text-zinc-500">Comidas guardadas</p>
            <div>
              {recipeMatches.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectRecipe(r)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-zinc-800/70 active:bg-zinc-800 transition"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-zinc-100">{r.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                      {r.items.map((it) => it.name).join(', ')}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-emerald-400 tabular-nums">
                    {fmtKcal(r.kcal)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 2. Offline Spanish Basic Foods */}
        {genericMatches.length > 0 && (
          <div className="space-y-1">
            <p className="px-2.5 text-[11px] font-medium text-zinc-500">Básicos</p>
            <div>{genericMatches.map(renderMatchRow)}</div>
          </div>
        )}

        {/* 3. Open Food Facts */}
        {query.trim().length >= 2 && (
          <div className="space-y-1">
            <div className="flex items-center justify-between px-2.5">
              <p className="text-[11px] font-medium text-zinc-500">Supermercado</p>
              {!offLoading && offSearchedQuery !== query.trim() && (
                <button
                  type="button"
                  onClick={() => void runOffSearch(query)}
                  className="text-[11px] text-emerald-400 hover:underline"
                >
                  Buscar
                </button>
              )}
            </div>

            {offLoading && (
              <div className="flex items-center gap-2 px-2.5 py-3 text-xs text-zinc-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Buscando...</span>
              </div>
            )}

            {offError && <p className="px-2.5 text-xs text-rose-400">{offError}</p>}

            {!offLoading && offMatches.length > 0 && <div>{offMatches.map(renderMatchRow)}</div>}

            {!offLoading &&
              !offError &&
              offSearchedQuery === query.trim() &&
              offMatches.length === 0 && (
                <p className="px-2.5 py-2 text-xs text-zinc-500">Sin resultados de marca.</p>
              )}
          </div>
        )}

        {/* Quiet hint when empty */}
        {!query && favoriteMatches.length === 0 && recipeMatches.length === 0 && (
          <p className="px-2.5 py-6 text-center text-xs text-zinc-500">
            Escribe el nombre de cualquier alimento o escanea un código de barras.
          </p>
        )}

        {/* Discrete Manual Entry Footer Link */}
        {onOpenManual && (
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={onOpenManual}
              className="text-xs text-zinc-400 hover:text-white transition"
            >
              ¿No está? Añadir manualmente
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
