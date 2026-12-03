import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { fmtKcal, fmtNum } from '../lib/csv';
import { addDays, formatShortDayMonth, getLastNDays, getTodayISO } from '../lib/date';

interface ProgressViewProps {
  onSelectDate: (dateISO: string) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ onSelectDate }) => {
  const { daily, getGoalFor } = useApp();
  const [range, setRange] = useState<7 | 14 | 30>(7);
  const [focusedDate, setFocusedDate] = useState<string | null>(null);

  const todayISO = getTodayISO();

  const dailyMap = useMemo(() => new Map(daily.map((d) => [d.date, d])), [daily]);

  const series = useMemo(() => {
    const dates = getLastNDays(todayISO, range);
    return dates.map((date) => {
      const entry = dailyMap.get(date);
      const goal = getGoalFor(date);
      return {
        date,
        kcal: entry?.kcal || 0,
        p: entry?.p || 0,
        c: entry?.c || 0,
        f: entry?.f || 0,
        n: entry?.n || 0,
        goalKcal: goal.kcal,
      };
    });
  }, [dailyMap, getGoalFor, range, todayISO]);

  const stats = useMemo(() => {
    const logged = series.filter((d) => d.n > 0);
    const count = logged.length;
    const avgKcal = count > 0 ? logged.reduce((acc, d) => acc + d.kcal, 0) / count : 0;
    const avgP = count > 0 ? logged.reduce((acc, d) => acc + d.p, 0) / count : 0;
    const avgC = count > 0 ? logged.reduce((acc, d) => acc + d.c, 0) / count : 0;
    const avgF = count > 0 ? logged.reduce((acc, d) => acc + d.f, 0) / count : 0;

    let streak = 0;
    let cursor = dailyMap.has(todayISO) ? todayISO : addDays(todayISO, -1);
    while (dailyMap.has(cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    }

    const macroKcalTotal = avgP * 4 + avgC * 4 + avgF * 9;
    const pPct = macroKcalTotal > 0 ? Math.round(((avgP * 4) / macroKcalTotal) * 100) : 0;
    const cPct = macroKcalTotal > 0 ? Math.round(((avgC * 4) / macroKcalTotal) * 100) : 0;
    const fPct = macroKcalTotal > 0 ? Math.max(0, 100 - pPct - cPct) : 0;

    return { count, avgKcal, avgP, avgC, avgF, streak, pPct, cPct, fPct };
  }, [series, dailyMap, todayISO]);

  const maxKcal = useMemo(() => {
    const highest = Math.max(...series.map((s) => Math.max(s.kcal, s.goalKcal)), 2000);
    return Math.ceil(highest / 250) * 250;
  }, [series]);

  const latestGoal = getGoalFor(todayISO);
  const targetLineY = maxKcal > 0 ? 100 - (latestGoal.kcal / maxKcal) * 100 : 50;
  const focusedItem = focusedDate ? series.find((s) => s.date === focusedDate) : null;

  const recentHistory = useMemo(
    () => [...daily].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15),
    [daily]
  );

  return (
    <div className="space-y-6">
      {/* Range Pills + Top Numbers */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-zinc-500">Media diaria</p>
          <p className="text-2xl font-semibold text-white tabular-nums">
            {fmtKcal(stats.avgKcal)}{' '}
            <span className="text-xs font-normal text-zinc-500">kcal</span>
          </p>
        </div>

        <div className="flex gap-1">
          {([7, 14, 30] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRange(r);
                setFocusedDate(null);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                range === r ? 'bg-white text-zinc-950' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {r}d
            </button>
          ))}
        </div>
      </div>

      {/* Minimal Bar Chart */}
      <div className="rounded-2xl bg-zinc-900/60 p-4 space-y-2">
        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>Objetivo {fmtKcal(latestGoal.kcal)} kcal</span>
          {focusedItem ? (
            <button
              type="button"
              onClick={() => onSelectDate(focusedItem.date)}
              className="text-emerald-400 hover:underline"
            >
              {formatShortDayMonth(focusedItem.date)}: {fmtKcal(focusedItem.kcal)} kcal
            </button>
          ) : (
            <span>Racha: {stats.streak}d</span>
          )}
        </div>

        <div className="relative h-36 w-full pt-2">
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-zinc-700"
            style={{ top: `${Math.max(4, Math.min(96, targetLineY))}%` }}
          />
          <div className="flex h-full items-end gap-1">
            {series.map((d) => {
              const heightPct = maxKcal > 0 ? Math.max(3, (d.kcal / maxKcal) * 100) : 3;
              const isOver = d.kcal > d.goalKcal * 1.1;
              const isFocused = focusedDate === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setFocusedDate(isFocused ? null : d.date)}
                  className="flex h-full flex-1 items-end focus:outline-none"
                  title={`${d.date}: ${d.kcal} kcal`}
                >
                  <div
                    className={`w-full rounded-t transition-all ${
                      d.n === 0
                        ? 'bg-zinc-800/60'
                        : isOver
                        ? 'bg-rose-400/80'
                        : 'bg-emerald-400/85'
                    } ${isFocused ? 'opacity-100 ring-1 ring-white' : 'opacity-90'}`}
                    style={{ height: `${d.n === 0 ? 4 : heightPct}%` }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-between text-[10px] text-zinc-600">
          <span>{formatShortDayMonth(series[0]?.date || todayISO)}</span>
          <span>Hoy</span>
        </div>
      </div>

      {/* Macro Split */}
      <div className="space-y-2.5">
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div className="bg-sky-400" style={{ width: `${stats.pPct}%` }} />
          <div className="bg-amber-400" style={{ width: `${stats.cPct}%` }} />
          <div className="bg-rose-400" style={{ width: `${stats.fPct}%` }} />
        </div>
        <div className="grid grid-cols-3 text-xs tabular-nums">
          <div>
            <span className="text-sky-400">Prot</span>{' '}
            <span className="text-zinc-200">{fmtNum(stats.avgP)}g</span>{' '}
            <span className="text-zinc-500">{stats.pPct}%</span>
          </div>
          <div className="text-center">
            <span className="text-amber-400">Carb</span>{' '}
            <span className="text-zinc-200">{fmtNum(stats.avgC)}g</span>{' '}
            <span className="text-zinc-500">{stats.cPct}%</span>
          </div>
          <div className="text-right">
            <span className="text-rose-400">Gras</span>{' '}
            <span className="text-zinc-200">{fmtNum(stats.avgF)}g</span>{' '}
            <span className="text-zinc-500">{stats.fPct}%</span>
          </div>
        </div>
      </div>

      {/* Clean Daily History */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-zinc-500">Historial</p>
        {recentHistory.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-600">Aún no hay días registrados.</p>
        ) : (
          <ul className="divide-y divide-zinc-900">
            {recentHistory.map((d) => (
              <li key={d.date}>
                <button
                  type="button"
                  onClick={() => onSelectDate(d.date)}
                  className="flex w-full items-center justify-between py-3 text-left hover:opacity-80 transition"
                >
                  <div>
                    <p className="text-sm text-zinc-100">{formatShortDayMonth(d.date)}</p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      P {fmtNum(d.p)} · C {fmtNum(d.c)} · G {fmtNum(d.f)}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-zinc-200 tabular-nums">
                    {fmtKcal(d.kcal)} kcal
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
