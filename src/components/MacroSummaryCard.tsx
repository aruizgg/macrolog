import React from 'react';
import { GoalEntry, MacroTotals } from '../types';
import { fmtKcal, fmtNum } from '../lib/csv';

interface MacroSummaryCardProps {
  totals: MacroTotals;
  goal: GoalEntry;
}

export const MacroSummaryCard: React.FC<MacroSummaryCardProps> = ({ totals, goal }) => {
  const kcalPct = goal.kcal > 0 ? Math.min(100, (totals.kcal / goal.kcal) * 100) : 0;
  const remaining = Math.round(goal.kcal - totals.kcal);
  const isOver = remaining < 0;

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (kcalPct / 100) * circumference;

  const macros = [
    {
      key: 'p',
      label: 'Proteína',
      value: totals.p,
      target: goal.p,
      barColor: 'bg-sky-400',
      textColor: 'text-sky-300',
    },
    {
      key: 'c',
      label: 'Carbos',
      value: totals.c,
      target: goal.c,
      barColor: 'bg-amber-400',
      textColor: 'text-amber-300',
    },
    {
      key: 'f',
      label: 'Grasas',
      value: totals.f,
      target: goal.f,
      barColor: 'bg-rose-400',
      textColor: 'text-rose-300',
    },
  ];

  return (
    <div className="rounded-3xl bg-slate-900/90 p-4 ring-1 ring-slate-800 shadow-lg">
      <div className="flex items-center gap-4">
        {/* Calorie Ring */}
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="9"
              className="text-slate-800"
            />
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`transition-all duration-500 ${
                isOver ? 'text-rose-400' : 'text-emerald-400'
              }`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold tracking-tight text-white tabular-nums">
              {fmtKcal(totals.kcal)}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              de {fmtKcal(goal.kcal)}
            </span>
            <span
              className={`mt-0.5 text-[11px] font-semibold tabular-nums ${
                isOver ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {isOver ? `+${Math.abs(remaining)}` : `${remaining} rest.`}
            </span>
          </div>
        </div>

        {/* Macro Bars */}
        <div className="flex flex-1 flex-col gap-3">
          {macros.map((m) => {
            const pct = m.target > 0 ? Math.min(100, (m.value / m.target) * 100) : 0;
            const diff = Math.round((m.target - m.value) * 10) / 10;
            return (
              <div key={m.key} className="space-y-1">
                <div className="flex items-baseline justify-between text-xs">
                  <span className={`font-semibold ${m.textColor}`}>{m.label}</span>
                  <span className="tabular-nums text-slate-300">
                    <strong className="font-semibold text-white">{fmtNum(m.value)}g</strong>
                    <span className="text-slate-500"> / {fmtNum(m.target)}g</span>
                    <span className="ml-1.5 text-[10px] text-slate-500">
                      ({diff >= 0 ? `-${fmtNum(diff)}` : `+${fmtNum(Math.abs(diff))}`})
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${m.barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
