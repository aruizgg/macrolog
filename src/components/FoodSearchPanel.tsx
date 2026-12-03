import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Loader2, Search, Sparkles, Star, X } from 'lucide-react';
import { FoodItem, FoodUnit } from '../types';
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
  onSelect: (match: UnifiedFoodMatch) => void;
  placeholder?: string;
  autoFocus?: boolean;
  includeFavorites?: boolean;
  compact?: boolean;
}

export const FoodSearchPanel: React.FC<FoodSearchPanelProps> = ({
  foods,
  onSelect,
  placeholder = 'Buscar alimento (ej. pollo, yogur, avena...)',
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
    return searchGenericFoods(query, compact ? 8 : 14)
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

  // 3. Debounced Open Food Facts search (only when query >= 3 chars and online)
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
      setOffError(err instanceof Error ? err.message : 'No se pudo consultar Open Food Facts');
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
      className={`flex w-full items-center justify-between gap-2.5 rounded-2xl bg-slate-950/90 text-left ring-1 ring-slate-800 hover:ring-emerald-500/50 active:scale-[0.99] transition ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {m.imageUrl && (
          <img
            src={m.imageUrl}
            alt=""
            className="h-9 w-9 shrink-0 rounded-lg object-cover bg-slate-800"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className={`truncate font-semibold text-white ${compact ? 'text-xs' : 'text-sm'}`}>
              {m.name}
            </p>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
            {fmtNum(m.ref)}
            {m.unit} · P {fmtNum(m.p)}g · C {fmtNum(m.c)}g · G {fmtNum(m.f)}g
          </p>
        </div>
      </div>

      <span className="shrink-0 rounded-lg bg-slate-800 px-2 py-1 text-xs font-bold text-emerald-400 tabular-nums">
        {fmtKcal(m.kcal)} kcal
      </span>
    </button>
  );

  const listMaxHeight = compact ? 'max-h-56' : '';

  return (
    <div className="space-y-3">
      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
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
          className={`w-full rounded-xl bg-slate-950 pl-9 pr-9 text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500 ${
            compact ? 'py-2 text-xs' : 'py-2.5 text-sm'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-white"
            aria-label="Limpiar búsqueda"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Results Container */}
      <div className={`space-y-3 overflow-y-auto ${listMaxHeight}`}>
        {/* 1. Favorites */}
        {favoriteMatches.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
              <Star className="h-3 w-3" />
              <span>Tus favoritos ({favoriteMatches.length})</span>
            </div>
            <div className="space-y-1.5">{favoriteMatches.map(renderMatchRow)}</div>
          </div>
        )}

        {/* 2. Offline Spanish Basic Foods */}
        {genericMatches.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400/90">
              <Sparkles className="h-3 w-3" />
              <span>Alimentos básicos ({genericMatches.length})</span>
            </div>
            <div className="space-y-1.5">{genericMatches.map(renderMatchRow)}</div>
          </div>
        )}

        {/* 3. Open Food Facts Supermarket Results */}
        {query.trim().length >= 2 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-400/90">
                <Globe className="h-3 w-3" />
                <span>Supermercado · Open Food Facts</span>
              </div>
              {!offLoading && offSearchedQuery !== query.trim() && (
                <button
                  type="button"
                  onClick={() => void runOffSearch(query)}
                  className="text-[11px] font-semibold text-sky-400 hover:underline"
                >
                  Buscar ahora
                </button>
              )}
            </div>

            {offLoading && (
              <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-950/60 py-3.5 text-xs text-slate-400 ring-1 ring-slate-800/80">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                <span>Buscando marcas en Open Food Facts...</span>
              </div>
            )}

            {offError && (
              <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/20">
                {offError}
              </p>
            )}

            {!offLoading && offMatches.length > 0 && (
              <div className="space-y-1.5">{offMatches.map(renderMatchRow)}</div>
            )}

            {!offLoading &&
              !offError &&
              offSearchedQuery === query.trim() &&
              offMatches.length === 0 && (
                <p className="rounded-xl bg-slate-950/50 px-3 py-2.5 text-center text-xs text-slate-500">
                  Sin productos de marca en Open Food Facts para «{query.trim()}».
                </p>
              )}
          </div>
        )}

        {/* Empty state when nothing typed and no favorites */}
        {!query && favoriteMatches.length === 0 && (
          <div className="rounded-2xl bg-slate-950/60 p-5 text-center ring-1 ring-slate-800/80">
            <p className="text-xs font-medium text-slate-300">
              Escribe el nombre de cualquier alimento
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Busca al instante entre más de 160 alimentos básicos (pollo, arroz, huevo, plátano...)
              y productos de supermercado en Open Food Facts.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
