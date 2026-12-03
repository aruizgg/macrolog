import React, { useMemo, useState } from 'react';
import { Flame, Target, TrendingUp, CalendarDays, ChevronRight } from 'lucide-react';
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

  const dailyMap = useMemo(() => {
    const map = new Map(daily.map((d) => [d.date, d]));
    return map;
  }, [daily]);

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

    const withinTarget = logged.filter(
      (d) => d.goalKcal > 0 && Math.abs(d.kcal - d.goalKcal) <= d.goalKcal * 0.1
    ).length;
    const adherence = count > 0 ? Math.round((withinTarget / count) * 100) : 0;

    // Streak from today or yesterday backwards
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

    return { count, avgKcal, avgP, avgC, avgF, adherence, streak, pPct, cPct, fPct };
  }, [series, dailyMap, todayISO]);

  const maxKcal = useMemo(() => {
    const highest = Math.max(
      ...series.map((s) => Math.max(s.kcal, s.goalKcal)),
      2000
    );
    return Math.ceil(highest / 250) * 250;
  }, [series]);

  const latestGoal = getGoalFor(todayISO);
  const targetLineY = maxKcal > 0 ? 100 - (latestGoal.kcal / maxKcal) * 100 : 50;

  const focusedItem = focusedDate ? series.find((s) => s.date === focusedDate) : null;
  const recentHistory = useMemo(
    () => [...daily].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20),
    [daily]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Progreso y tendencias</h2>
          <p className="text-xs text-slate-400">
            Calculado desde <code className="text-emerald-400">daily.csv</code>
          </p>
        </div>
        <div className="flex rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
          {([7, 14, 30] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRange(r);
                setFocusedDate(null);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                range === r ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              {r}D
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-slate-900/80 p-3.5 ring-1 ring-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            <span>Media diaria</span>
          </div>
          <p className="mt-1 text-xl font-bold text-white tabular-nums">
            {fmtKcal(stats.avgKcal)}{' '}
            <span className="text-xs font-normal text-slate-400">kcal</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.count} de {range} días registrados
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900/80 p-3.5 ring-1 ring-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span>Racha actual</span>
          </div>
          <p className="mt-1 text-xl font-bold text-white tabular-nums">
            {stats.streak}{' '}
            <span className="text-xs font-normal text-slate-400">
              {stats.streak === 1 ? 'día' : 'días'}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Adherencia (±10%): <strong className="text-emerald-400">{stats.adherence}%</strong>
          </p>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="rounded-3xl bg-slate-900/85 p-4 ring-1 ring-slate-800">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            Calorías diarias vs objetivo ({fmtKcal(latestGoal.kcal)})
          </span>
          {focusedItem && (
            <button
              type="button"
              onClick={() => onSelectDate(focusedItem.date)}
              className="text-xs font-semibold text-emerald-400"
            >
              {formatShortDayMonth(focusedItem.date)}: {fmtKcal(focusedItem.kcal)} kcal →
            </button>
          )}
        </div>

        <div className="relative h-44 w-full pt-2">
          {/* Dashed Target Line */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-emerald-400/50"
            style={{ top: `${Math.max(4, Math.min(96, targetLineY))}%` }}
          >
            <span className="absolute -top-4 right-0 rounded bg-slate-950/90 px-1 text-[10px] font-mono text-emerald-400">
              {fmtKcal(latestGoal.kcal)}
            </span>
          </div>

          <div className="flex h-full items-end gap-1">
            {series.map((d) => {
              const heightPct = maxKcal > 0 ? Math.max(2, (d.kcal / maxKcal) * 100) : 2;
              const isOver = d.kcal > d.goalKcal * 1.1;
              const isFocused = focusedDate === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setFocusedDate(isFocused ? null : d.date)}
                  className="group flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                  title={`${d.date}: ${d.kcal} kcal`}
                >
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      d.n === 0
                        ? 'bg-slate-800/60'
                        : isOver
                        ? 'bg-rose-400/85'
                        : 'bg-emerald-400/85'
                    } ${isFocused ? 'ring-2 ring-white' : ''}`}
                    style={{ height: `${d.n === 0 ? 4 : heightPct}%` }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-2 flex justify-between text-[10px] text-slate-500">
          <span>{formatShortDayMonth(series[0]?.date || todayISO)}</span>
          <span>{formatShortDayMonth(series[Math.floor(series.length / 2)]?.date || todayISO)}</span>
          <span>Hoy</span>
        </div>
      </div>

      {/* Macro Average Distribution */}
      <div className="rounded-3xl bg-slate-900/85 p-4 ring-1 ring-slate-800 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
          <Target className="h-3.5 w-3.5 text-sky-400" />
          <span>Distribución media de macros ({range} días)</span>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
          <div className="bg-sky-400 transition-all" style={{ width: `${stats.pPct}%` }} />
          <div className="bg-amber-400 transition-all" style={{ width: `${stats.cPct}%` }} />
          <div className="bg-rose-400 transition-all" style={{ width: `${stats.fPct}%` }} />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-950/70 p-2">
            <p className="text-[11px] font-medium text-sky-300">Proteína</p>
            <p className="text-sm font-bold text-white tabular-nums">{fmtNum(stats.avgP)}g</p>
            <p className="text-[10px] text-slate-500">{stats.pPct}% kcal</p>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-2">
            <p className="text-[11px] font-medium text-amber-300">Carbos</p>
            <p className="text-sm font-bold text-white tabular-nums">{fmtNum(stats.avgC)}g</p>
            <p className="text-[10px] text-slate-500">{stats.cPct}% kcal</p>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-2">
            <p className="text-[11px] font-medium text-rose-300">Grasas</p>
            <p className="text-sm font-bold text-white tabular-nums">{fmtNum(stats.avgF)}g</p>
            <p className="text-[10px] text-slate-500">{stats.fPct}% kcal</p>
          </div>
        </div>
      </div>

      {/* Recent Days List */}
      <div className="rounded-3xl bg-slate-900/80 ring-1 ring-slate-800 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
          <CalendarDays className="h-4 w-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Historial diario
          </h3>
        </div>
        {recentHistory.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            Aún no hay días registrados en el historial.
          </p>
        ) : (
          <ul className="divide-y divide-slate-800/70">
            {recentHistory.map((d) => {
              const goal = getGoalFor(d.date);
              const pct = goal.kcal > 0 ? Math.round((d.kcal / goal.kcal) * 100) : 0;
              return (
                <li key={d.date}>
                  <button
                    type="button"
                    onClick={() => onSelectDate(d.date)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40 transition"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {formatShortDayMonth(d.date)}{' '}
                        <span className="text-xs font-normal text-slate-500">({d.date})</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        P {fmtNum(d.p)}g · C {fmtNum(d.c)}g · G {fmtNum(d.f)}g · {d.n} reg.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-400 tabular-nums">
                          {fmtKcal(d.kcal)} kcal
                        </p>
                        <p className="text-[10px] text-slate-500">{pct}% objetivo</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-600" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
